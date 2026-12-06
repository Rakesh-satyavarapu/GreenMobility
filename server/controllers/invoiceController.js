const crypto = require("crypto");
const mongoose = require("mongoose");
const {  processUnusedDepositRefund} = require("../services/refundService");
const Invoice = require("../models/Invoice");
const Station = require("../models/Station");
const ChargingSession = require("../models/ChargingSession");
const Tariff = require("../models/Tariff");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");

const isValidId = (id) => /^[0-9a-fA-F]{24}$/.test(id);

const generateInvoiceNumber = () =>
  "INV-" +
  Date.now() +
  "-" +
  crypto.randomBytes(3).toString("hex").toUpperCase();

// Convert energy and rate into paise
const calculateEnergyCharge = (energyWh, ratePaisePerKWh) => {
  return Math.ceil((energyWh * ratePaisePerKWh) / 1000);
};


// 1. Generate Invoice
const generateInvoice = async (req, res) => {
  const { sessionId } = req.params;

  if (!isValidId(sessionId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid charging session ID",
    });
  }

  const mongoSession = await mongoose.startSession();

  try {
    let invoice;

    await mongoSession.withTransaction(async () => {
      const query = {
        _id: sessionId,
        status: "COMPLETED",
      };

      if (req.user.role === "EV_OWNER") {
        query.userId = req.user.userId;
      }

      if (req.user.role === "STATION_OPERATOR") {
      const assignedStations = await Station.find({
        isActive: true,
        "staff.operators": req.user.userId,
      })
        .select("_id")
        .session(mongoSession);

      query.stationId = {
        $in: assignedStations.map((station) => station._id),
      };
    }

      const chargingSession = await ChargingSession.findOne(query)
        .session(mongoSession);

      if (!chargingSession) {
        throw new Error("SESSION_NOT_FOUND");
      }

      // Prevent duplicate invoices
      const existingInvoice = await Invoice.findOne({
        sessionId: chargingSession._id,
      }).session(mongoSession);

      if (existingInvoice) {
        invoice = existingInvoice;
        return;
      }

      const tariff = await Tariff.findById(
        chargingSession.tariffId
      ).session(mongoSession);

      if (!tariff) {
        throw new Error("TARIFF_NOT_FOUND");
      }

      // Validate energy breakdown
      const normalEnergyWh = chargingSession.normalEnergyWh || 0;
      const peakEnergyWh = chargingSession.peakEnergyWh || 0;

      if (
        !Number.isInteger(normalEnergyWh) ||
        !Number.isInteger(peakEnergyWh) ||
        normalEnergyWh < 0 ||
        peakEnergyWh < 0
      ) {
        throw new Error("INVALID_ENERGY");
      }

      const totalEnergyWh = normalEnergyWh + peakEnergyWh;

      if (totalEnergyWh !== chargingSession.energyConsumedWh) {
        throw new Error("ENERGY_MISMATCH");
      }

      // Calculate energy charges
      const normalChargePaise = calculateEnergyCharge(
        normalEnergyWh,
        tariff.normalRatePaisePerKWh
      );

      const peakChargePaise = calculateEnergyCharge(
        peakEnergyWh,
        tariff.peakRatePaisePerKWh
      );

      const energyChargePaise =
        normalChargePaise + peakChargePaise;

      // Calculate idle fee
      let idleFeePaise = 0;

      if (
        chargingSession.chargingCompletedAt &&
        chargingSession.disconnectedAt
      ) {
        const disconnectedAt = new Date(chargingSession.disconnectedAt);
        const chargingCompletedAt = new Date(
        chargingSession.chargingCompletedAt
        );

        if (
        Number.isNaN(disconnectedAt.getTime()) ||
        Number.isNaN(chargingCompletedAt.getTime())
        ) {
        throw new Error("INVALID_IDLE_TIME");
        }

        const idleMilliseconds =
        disconnectedAt - chargingCompletedAt;
        if (idleMilliseconds < 0) {
          throw new Error("INVALID_IDLE_TIME");
        }

        const idleMinutes = Math.ceil(
          idleMilliseconds / (1000 * 60)
        );

        const chargeableMinutes = Math.max(
          0,
          idleMinutes - tariff.idleGracePeriodMinutes
        );

        idleFeePaise =
          chargeableMinutes * tariff.idleFeePaisePerMinute;
      }

      // Platform fee comes from the tariff
      const platformFeePaise = tariff.platformFeePaise || 0;

      // Tax remains zero until tax configuration is implemented
      const taxPaise = 0;

      // Complete bill before deposit adjustment
      const totalAmountPaise =
        energyChargePaise +
        idleFeePaise +
        platformFeePaise +
        taxPaise;

      // Find booking deposit, if this is a booked session
      let paidDepositPaise = 0;
      let booking = null;
      let depositPayment = null;

      if (chargingSession.bookingId) {
        booking = await Booking.findOne({
          _id: chargingSession.bookingId,
          userId: chargingSession.userId,
        }).session(mongoSession);

        if (!booking) {
          throw new Error("BOOKING_NOT_FOUND");
        }

        if (booking.depositStatus === "PAID") {
          depositPayment = await Payment.findOne({
            _id: booking.depositPaymentId,
            bookingId: booking._id,
            userId: booking.userId,
            paymentType: "SECURITY_DEPOSIT",
            status: "SUCCESS",
          }).session(mongoSession);

          if (!depositPayment) {
            throw new Error("DEPOSIT_PAYMENT_NOT_VERIFIED");
          }

          paidDepositPaise = depositPayment.amountPaise;
        }
      }

      // Adjust deposit against the charging bill
      const securityDepositAppliedPaise = Math.min(
        paidDepositPaise,
        totalAmountPaise
      );

      const amountDuePaise =
        totalAmountPaise - securityDepositAppliedPaise;

      const depositRefundPaise =
        paidDepositPaise - securityDepositAppliedPaise;

      // Create invoice
      const createdInvoices = await Invoice.create(
        [
          {
            invoiceNumber: generateInvoiceNumber(),

            sessionId: chargingSession._id,
            bookingId: booking ? booking._id : null,
            stationId: chargingSession.stationId,
            userId: chargingSession.userId || null,
            guestCustomerId: chargingSession.guestCustomerId || null,
            depositPaymentId: depositPayment ? depositPayment._id : null,
            energyConsumedWh: chargingSession.energyConsumedWh,
            energyChargePaise,
            idleFeePaise,
            platformFeePaise,
            taxPaise,
            totalAmountPaise,
            securityDepositAppliedPaise,
            amountDuePaise,
            depositRefundPaise,
            depositRefundStatus:
            depositRefundPaise > 0 ? "PENDING" : "NOT_REQUIRED",
            status: amountDuePaise === 0 ? "PAID" : "UNPAID",
            issuedAt: new Date(),
          },
        ],
        { session: mongoSession }
      );

      invoice = createdInvoices[0];
      // Link the generated invoice to the charging session.
      chargingSession.invoiceId = invoice._id;
      await chargingSession.save({ session: mongoSession });

      // Mark the deposit as adjusted only when no refund is pending
      if (booking && securityDepositAppliedPaise > 0) {
        if (depositRefundPaise === 0) {
          booking.depositStatus = "ADJUSTED";
          await booking.save({ session: mongoSession });
        }
      }
    });

    // Automatically refund the unused security deposit.
    // This runs only after the MongoDB transaction has committed.
    if (invoice && invoice.depositRefundPaise > 0) {
      try {
        await processUnusedDepositRefund({
          invoiceId: invoice._id,
        });

        // Reload invoice to return its latest refund status.
        invoice = await Invoice.findById(invoice._id);
      } catch (refundError) {
        // Invoice generation must not fail because of a refund issue.
        console.error(
          `Automatic unused deposit refund failed for invoice ${invoice._id}:`,
          refundError
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: "Invoice generated successfully",
      invoice,
    });
    
  } catch (error) {
    if (error.code === 11000) {
      const existingInvoice = await Invoice.findOne({ sessionId });

      if (existingInvoice) {
        return res.status(200).json({
          success: true,
          message: "Invoice already exists",
          invoice: existingInvoice,
        });
      }
    }

    const errors = {
      SESSION_NOT_FOUND: [404, "Completed charging session not found"],
      TARIFF_NOT_FOUND: [404, "Tariff associated with this session was not found"],
      BOOKING_NOT_FOUND: [404, "Associated booking was not found"],
      DEPOSIT_PAYMENT_NOT_VERIFIED: [409, "Security deposit payment could not be verified"],
      INVALID_ENERGY: [400, "Invalid energy breakdown"],
      ENERGY_MISMATCH: [400, "Normal and peak energy totals do not match session energy"],
      INVALID_IDLE_TIME: [400, "Invalid charging idle time"],
    };

    const [status, message] = errors[error.message] || [
      500,
      "Unable to generate invoice",
    ];

    console.error("Generate invoice error:", error);

    return res.status(status).json({
      success: false,
      message,
    });

  } finally {
    await mongoSession.endSession();
  }
};

// 2. Get My Invoices
const getMyInvoices = async (req, res) => {
  try {
    const invoices = await Invoice.find({
      userId: req.user.userId,
    })
      .populate({
        path: "sessionId",
        select: "sessionReference startedAt chargingCompletedAt energyConsumedWh",
      })
      .populate({
        path: "stationId",
        select: "name address",
      })
      .sort({ issuedAt: -1 });

    return res.status(200).json({
      success: true,
      count: invoices.length,
      invoices,
    });

  } catch (error) {
    console.error("Get my invoices error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch invoices",
    });
  }
};

// 3. Get Invoice By ID
const getInvoiceById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID",
      });
    }

    const query = { _id: id };

    if (req.user.role === "EV_OWNER") {
      query.userId = req.user.userId;
    }

    const invoice = await Invoice.findOne(query)
      .populate({
        path: "sessionId",
        select: "sessionReference startedAt chargingCompletedAt disconnectedAt energyConsumedWh durationSeconds",
      })
      .populate({
        path: "stationId",
        select: "name address",
      });

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found",
      });
    }

    return res.status(200).json({
      success: true,
      invoice,
    });

  } catch (error) {
    console.error("Get invoice by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch invoice",
    });
  }
};

// 4. Get All Invoices (ADMIN)
const getAllInvoices = async (req, res) => {
  try {
    const invoices = await Invoice.find()
      .populate("userId", "name email phone")
      .populate({
        path: "sessionId",
        select: "sessionReference energyConsumedWh startedAt",
      })
      .populate({
        path: "stationId",
        select: "name address",
      })
      .sort({ issuedAt: -1 });

    return res.status(200).json({
      success: true,
      count: invoices.length,
      invoices,
    });

  } catch (error) {
    console.error("Get all invoices error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch invoices",
    });
  }
};

// 5. Get Operator Invoices

const getOperatorInvoices = async (req, res) => {
  try {
    const { status } = req.query;

    const stations = await Station.find({
      isActive: true,
      "staff.operators": req.user.userId,
    }).select("_id stationCode name");

    const stationIds = stations.map((station) => station._id);

    if (stationIds.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        stations: [],
        invoices: [],
      });
    }

    // Fetch invoices belonging to the operator's assigned stations.
    // Includes both booked and walk-in charging sessions.
    const query = {
      stationId: { $in: stationIds },
    };

    if (status && status !== "ALL") {
      query.status = status;
    }

    const invoices = await Invoice.find(query)
      .populate("userId", "name email phone")
      .populate(
        "guestCustomerId",
        "name phone vehicleName registrationNumber connectorType"
      )
      .populate({
        path: "sessionId",
        select:
          "sessionReference stationId chargerId vehicleId startedAt chargingCompletedAt disconnectedAt energyConsumedWh status bookingId",
        populate: [
          {
            path: "stationId",
            select: "stationCode name address",
          },
          {
            path: "chargerId",
            select: "chargerCode connectorType powerKW",
          },
          {
            path: "vehicleId",
            select: "vehicleName registrationNumber connectorType",
          },
        ],
      })
      .sort({ issuedAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: invoices.length,
      stations,
      invoices,
    });
  } catch (error) {
    console.error("Get operator invoices error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch station invoices",
    });
  }
};

module.exports = {
  generateInvoice,
  getMyInvoices,
  getInvoiceById,
  getAllInvoices,
  getOperatorInvoices
};



// const crypto = require("crypto");

// const Invoice = require("../models/Invoice");
// const ChargingSession = require("../models/ChargingSession");
// const Tariff = require("../models/Tariff");

// const isValidId = (id) => /^[0-9a-fA-F]{24}$/.test(id);

// const generateInvoiceNumber = () =>
//   "INV-" + Date.now() + "-" +
//   crypto.randomBytes(3).toString("hex").toUpperCase();

// // Convert energy and rate into paise
// const calculateEnergyCharge = (energyWh, ratePaisePerKWh) => {
//   return Math.ceil((energyWh * ratePaisePerKWh) / 1000);
// };

// // 1. Generate Invoice
// const generateInvoice = async (req, res) => {
//   try {
//     const { sessionId } = req.params;

//     if (!isValidId(sessionId)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid charging session ID"
//       });
//     }

//     const query = {
//       _id: sessionId,
//       status: "COMPLETED"
//     };

//     // EV owners can generate invoices only for their own sessions.
//     if (req.user.role === "EV_OWNER") {
//       query.userId = req.user.userId;
//     }

//     const chargingSession = await ChargingSession.findOne(query);

//     if (!chargingSession) {
//       return res.status(404).json({
//         success: false,
//         message: "Completed charging session not found"
//       });
//     }

//     // Prevent duplicate invoices.
//     const existingInvoice = await Invoice.findOne({
//       sessionId: chargingSession._id
//     });

//     if (existingInvoice) {
//       return res.status(200).json({
//         success: true,
//         message: "Invoice already exists",
//         invoice: existingInvoice
//       });
//     }

//     const tariff = await Tariff.findById(chargingSession.tariffId);

//     if (!tariff) {
//       return res.status(404).json({
//         success: false,
//         message: "Tariff associated with this session was not found"
//       });
//     }

//     const normalEnergyWh = chargingSession.normalEnergyWh || 0;
//     const peakEnergyWh = chargingSession.peakEnergyWh || 0;

//     if (
//       normalEnergyWh < 0 ||
//       peakEnergyWh < 0 ||
//       !Number.isInteger(normalEnergyWh) ||
//       !Number.isInteger(peakEnergyWh)
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid energy breakdown"
//       });
//     }

//     const totalEnergyWh = normalEnergyWh + peakEnergyWh;

//     if (totalEnergyWh !== chargingSession.energyConsumedWh) {
//       return res.status(400).json({
//         success: false,
//         message: "Normal and peak energy totals do not match session energy"
//       });
//     }

//     // Calculate normal and peak energy charges.
//     const normalChargePaise = calculateEnergyCharge(
//       normalEnergyWh,
//       tariff.normalRatePaisePerKWh
//     );

//     const peakChargePaise = calculateEnergyCharge(
//       peakEnergyWh,
//       tariff.peakRatePaisePerKWh
//     );

//     const energyChargePaise =
//       normalChargePaise + peakChargePaise;

//     // Calculate idle fee.
//     let idleFeePaise = 0;

//     if (
//       chargingSession.chargingCompletedAt &&
//       chargingSession.disconnectedAt
//     ) {
//       const idleMilliseconds =
//         new Date(chargingSession.disconnectedAt) -
//         new Date(chargingSession.chargingCompletedAt);

//       const idleMinutes = Math.max(
//         0,
//         Math.ceil(idleMilliseconds / (1000 * 60))
//       );

//       const chargeableMinutes = Math.max(
//         0,
//         idleMinutes - tariff.idleGracePeriodMinutes
//       );

//       idleFeePaise =
//         chargeableMinutes * tariff.idleFeePaisePerMinute;
//     }

//     // Tax is zero until a tax rate is configured.
//     const taxPaise = 0;

//     const totalAmountPaise =
//       energyChargePaise + idleFeePaise + taxPaise;

//     const invoice = await Invoice.create({
//       invoiceNumber: generateInvoiceNumber(),
//       sessionId: chargingSession._id,
//       userId: chargingSession.userId,
//       energyConsumedWh: chargingSession.energyConsumedWh,
//       energyChargePaise,
//       idleFeePaise,
//       taxPaise,
//       totalAmountPaise,
//       status: "GENERATED",
//       issuedAt: new Date()
//     });

//     return res.status(201).json({
//       success: true,
//       message: "Invoice generated successfully",
//       invoice
//     });

//   } catch (error) {
//     // Handles simultaneous attempts to generate an invoice
//     // when the Invoice model has a unique sessionId index.
//     if (error.code === 11000) {
//       const existingInvoice = await Invoice.findOne({
//         sessionId: req.params.sessionId
//       });

//       if (existingInvoice) {
//         return res.status(200).json({
//           success: true,
//           message: "Invoice already exists",
//           invoice: existingInvoice
//         });
//       }
//     }

//     console.error("Generate invoice error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Unable to generate invoice"
//     });
//   }
// };

// // 2. Get My Invoices
// const getMyInvoices = async (req, res) => {
//   try {
//     const invoices = await Invoice.find({
//       userId: req.user.userId
//     })
//       .populate({
//         path: "sessionId",
//         select: "sessionReference startedAt chargingCompletedAt energyConsumedWh"
//       })
//       .sort({ issuedAt: -1 });

//     return res.status(200).json({
//       success: true,
//       count: invoices.length,
//       invoices
//     });

//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: "Unable to fetch invoices"
//     });
//   }
// };

// // 3. Get Invoice By ID
// const getInvoiceById = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!isValidId(id)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid invoice ID"
//       });
//     }

//     const query = { _id: id };

//     // EV owners can access only their own invoices.
//     if (req.user.role === "EV_OWNER") {
//       query.userId = req.user.userId;
//     }

//     const invoice = await Invoice.findOne(query)
//       .populate({
//         path: "sessionId",
//         select: "sessionReference startedAt chargingCompletedAt disconnectedAt energyConsumedWh durationSeconds"
//       });

//     if (!invoice) {
//       return res.status(404).json({
//         success: false,
//         message: "Invoice not found"
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       invoice
//     });

//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: "Unable to fetch invoice"
//     });
//   }
// };

// // 4. Get All Invoices (ADMIN)
// const getAllInvoices = async (req, res) => {
//   try {
//     const invoices = await Invoice.find()
//       .populate("userId", "name email phone")
//       .populate({
//         path: "sessionId",
//         select: "sessionReference energyConsumedWh startedAt"
//       })
//       .sort({ issuedAt: -1 });

//     return res.status(200).json({
//       success: true,
//       count: invoices.length,
//       invoices
//     });

//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: "Unable to fetch invoices"
//     });
//   }
// };

// module.exports = {
//   generateInvoice,
//   getMyInvoices,
//   getInvoiceById,
//   getAllInvoices
// };
