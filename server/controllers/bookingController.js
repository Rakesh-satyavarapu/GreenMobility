const mongoose = require("mongoose");

const {processBookingDepositRefund} = require("../services/refundService");
const Payment = require("../models/Payment");
const Booking = require("../models/Booking");
const User = require("../models/User");
const Vehicle = require("../models/Vehicle");
const Station = require("../models/Station");
const Charger = require("../models/Charger");
const Tariff = require("../models/Tariff");
const ChargingSession = require("../models/ChargingSession");
const emitEvent = require("../sockets/socketEvents");


const SECURITY_DEPOSIT_PAISE = 20000; // ₹200
const PAYMENT_HOLD_MINUTES = 10;

const isValidId = (id) => /^[0-9a-fA-F]{24}$/.test(id);

const isValidDate = (value) =>
  value && !Number.isNaN(new Date(value).getTime());

const activeBookingStatuses = ["CONFIRMED", "CHECKED_IN"];

const validateBookingPeriod = (startAt, endAt) => {
  if (!isValidDate(startAt) || !isValidDate(endAt)) {
    return "Please provide valid start and end dates";
  }

  if (new Date(startAt) <= new Date()) {
    return "Booking start time must be in the future";
  }

  if (new Date(endAt) <= new Date(startAt)) {
    return "End time must be later than start time";
  }

  return null;
};

// Check whether a charger already has an overlapping booking
const findChargerConflict = async (chargerId,startAt,endAt,session,excludeBookingId = null) => {
  const query = {
    chargerId,
    status: {
      $in: [
        "PENDING_PAYMENT",
        "CONFIRMED",
        "CHECKED_IN",
      ],
    },
    startAt: { $lt: new Date(endAt) },
    endAt: { $gt: new Date(startAt) },

    // Pending bookings block the slot only during payment hold.
    $or: [
      { status: { $ne: "PENDING_PAYMENT" } },
      { paymentExpiresAt: { $gt: new Date() } },
    ],
  };

  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }

  return Booking.findOne(query).session(session);
};

// 1. Create Booking
const createBooking = async (req, res) => {
  let session;
  try {
     session = await mongoose.startSession();
    const {vehicleId,stationId,chargerId,startAt,endAt} = req.body;

    if (!vehicleId || !stationId || !chargerId || !startAt || !endAt) {
      return res.status(400).json({
        success: false,
        message: "Please provide vehicle, station, charger, start and end time"
      });
    }

    if (
      !isValidId(vehicleId) ||
      !isValidId(stationId) ||
      !isValidId(chargerId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid vehicle, station or charger ID"
      });
    }

    const periodError = validateBookingPeriod(startAt, endAt);

    if (periodError) {
      return res.status(400).json({
        success: false,
        message: periodError
      });
    }

    let createdBooking;

    await session.withTransaction(async () => {
      // Lock the user and charger documents inside this transaction.
      const user = await User.findOneAndUpdate(
        {
          _id: req.user.userId,
          isActive: true,
          accountStatus: "APPROVED"
        },
        { $inc: { bookingVersion: 1 } },
        { new: true, session }
      );

      if (!user) {
        throw new Error("USER_NOT_AVAILABLE");
      }

      const charger = await Charger.findOneAndUpdate(
        {
          _id: chargerId,
          stationId,
          isActive: true,
          status: "AVAILABLE"
        },
        { $inc: { bookingVersion: 1 } },
        { new: true, session }
      );

      if (!charger) {
        throw new Error("CHARGER_NOT_AVAILABLE");
      }

      const [vehicle, station] = await Promise.all([
        Vehicle.findOne({
          _id: vehicleId,
          ownerId: req.user.userId
        }).session(session),

        Station.findOne({
          _id: stationId,
          isActive: true
        }).session(session)
      ]);

      if (!vehicle) {
        throw new Error("VEHICLE_NOT_FOUND");
      }

      if (!station) {
        throw new Error("STATION_NOT_FOUND");
      }

      if (vehicle.connectorType !== charger.connectorType) {
        throw new Error("CONNECTOR_MISMATCH");
      }

      // Do not allow booking if the charger has an active charging session.
      const activeSession = await ChargingSession.findOne({
        chargerId,
        status: "ACTIVE"
      }).session(session);

      if (activeSession) {
        throw new Error("CHARGER_HAS_ACTIVE_SESSION");
      }

      // The tariff must cover the entire requested booking period.
      const tariff = await Tariff.findOne({
        stationId,
        isActive: true,
        effectiveFrom: { $lte: new Date(startAt) },
        $or: [
          { effectiveUntil: null },
          { effectiveUntil: { $gte: new Date(endAt) } }
        ]
      }).sort({ effectiveFrom: -1 }).session(session);

      if (!tariff) {
        throw new Error("TARIFF_NOT_AVAILABLE");
      }

      // Maximum two upcoming active bookings per EV owner.
      const upcomingBookings = await Booking.countDocuments({
        userId: req.user.userId,
        status: {
            $in: [
            "PENDING_PAYMENT",
            "CONFIRMED",
            "CHECKED_IN",
            ],
        },
        endAt: { $gt: new Date() },

        $or: [
            { status: { $ne: "PENDING_PAYMENT" } },
            { paymentExpiresAt: { $gt: new Date() } },
        ],
        }).session(session);

      if (upcomingBookings >= 2) {
        throw new Error("BOOKING_LIMIT_REACHED");
      }

      const conflict = await findChargerConflict(chargerId,startAt,endAt,session);

      if (conflict) {
        throw new Error("SLOT_ALREADY_BOOKED");
      }

        // Calculate payment expiry time.
    const paymentExpiresAt = new Date(
    Date.now() + PAYMENT_HOLD_MINUTES * 60 * 1000
    );

    // Create booking in pending payment status.
    const bookings = await Booking.create(
    [
        {
        userId: req.user.userId,
        vehicleId,
        stationId,
        chargerId,
        tariffId: tariff._id,
        startAt: new Date(startAt),
        endAt: new Date(endAt),

        status: "PENDING_PAYMENT",

        securityDepositPaise: SECURITY_DEPOSIT_PAISE,
        depositStatus: "PENDING",

        paymentExpiresAt,
        },
    ],
    { session }
    );

    const booking = bookings[0];

    // Create pending security deposit payment record.
    const payments = await Payment.create(
    [
        {
        bookingId: booking._id,
        userId: req.user.userId,
        amountPaise: SECURITY_DEPOSIT_PAISE,
        paymentType: "SECURITY_DEPOSIT",
        paymentMethod: "MOCK",
        status: "PENDING",
        },
    ],
    { session }
    );

    // Link payment to booking.
    booking.depositPaymentId = payments[0]._id;

    await booking.save({ session });

    createdBooking = booking;
    });

    emitEvent(req, "booking:created", {
        bookingId: createdBooking._id,
        stationId: createdBooking.stationId,
        chargerId: createdBooking.chargerId,
        status: createdBooking.status,
    });

    return res.status(201).json({
        success: true,
        message: "Booking created. Complete security deposit payment within 10 minutes.",
        booking: createdBooking,
        payment: {
            paymentId: createdBooking.depositPaymentId,
            amountPaise: SECURITY_DEPOSIT_PAISE,
            amountRupees: SECURITY_DEPOSIT_PAISE / 100,
            paymentType: "SECURITY_DEPOSIT",
            status: "PENDING",
            expiresAt: createdBooking.paymentExpiresAt,
        },
    });

  } catch (error) {
    const messages = {
      USER_NOT_AVAILABLE: [403, "Your account is not active or approved"],
      CHARGER_NOT_AVAILABLE: [409, "Charger is not available for booking"],
      VEHICLE_NOT_FOUND: [404, "Vehicle not found or does not belong to you"],
      STATION_NOT_FOUND: [404, "Active station not found"],
      CONNECTOR_MISMATCH: [400, "Vehicle connector is not compatible with this charger"],
      CHARGER_HAS_ACTIVE_SESSION: [409, "Charger currently has an active charging session"],
      TARIFF_NOT_AVAILABLE: [409, "No active tariff covers the requested booking period"],
      BOOKING_LIMIT_REACHED: [409, "You can have a maximum of two upcoming bookings"],
      SLOT_ALREADY_BOOKED: [409, "This charger is already booked during that time"]
    };

    const knownError = messages[error.message];

    if (knownError) {
      return res.status(knownError[0]).json({
        success: false,
        message: knownError[1]
      });
    }

    console.error("Create booking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create booking"
    });
  } finally {
    if (session) {
    await session.endSession();
  }
  }
};

// 2. Get My Bookings
const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({
      userId: req.user.userId
    })
      .populate("vehicleId", "vehicleName registrationNumber connectorType")
      .populate("stationId", "stationCode name address")
      .populate("chargerId", "chargerCode connectorType powerKW")
      .populate("tariffId", "name normalRatePaisePerKWh peakRatePaisePerKWh")
      .sort({ startAt: -1 });

    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to fetch bookings"
    });
  }
};

// 3. Get Booking By ID

const getBookingById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID",
      });
    }

    const query = { _id: id };

    if (req.user.role === "EV_OWNER") {
      query.userId = req.user.userId;
    }

    if (req.user.role === "STATION_OPERATOR") {
      const assignedStations = await Station.find({
        isActive: true,
        "staff.operators": req.user.userId,
      }).distinct("_id");

      query.stationId = { $in: assignedStations };
    }

    const booking = await Booking.findOne(query)
      .populate("userId", "name email phone")
      .populate("vehicleId")
      .populate("stationId")
      .populate("chargerId")
      .populate("tariffId");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    return res.status(200).json({
      success: true,
      booking,
    });
  } catch (error) {
    console.error("Get booking by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch booking",
    });
  }
};


// 4. Reschedule Booking
const rescheduleBooking = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { id } = req.params;
    const { startAt, endAt } = req.body;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    const periodError = validateBookingPeriod(startAt, endAt);

    if (periodError) {
      return res.status(400).json({
        success: false,
        message: periodError
      });
    }

    let updatedBooking;

    await session.withTransaction(async () => {
      const booking = await Booking.findOne({
        _id: id,
        userId: req.user.userId,
        status: "CONFIRMED",
        startAt: { $gt: new Date() }
      }).session(session);

      if (!booking) {
        throw new Error("BOOKING_NOT_RESCHEDULABLE");
      }

      const charger = await Charger.findOneAndUpdate(
        {
          _id: booking.chargerId,
          isActive: true,
          status: "AVAILABLE"
        },
        { $inc: { bookingVersion: 1 } },
        { new: true, session }
      );

      if (!charger) {
        throw new Error("CHARGER_NOT_AVAILABLE");
      }

      const conflict = await findChargerConflict(
        booking.chargerId,
        startAt,
        endAt,
        session,
        booking._id
      );

      if (conflict) {
        throw new Error("SLOT_ALREADY_BOOKED");
      }

      const tariff = await Tariff.findOne({
        stationId: booking.stationId,
        isActive: true,
        effectiveFrom: { $lte: new Date(startAt) },
        $or: [
          { effectiveUntil: null },
          { effectiveUntil: { $gte: new Date(endAt) } }
        ]
      }).sort({ effectiveFrom: -1 }).session(session);

      if (!tariff) {
        throw new Error("TARIFF_NOT_AVAILABLE");
      }

      booking.startAt = new Date(startAt);
      booking.endAt = new Date(endAt);
      booking.tariffId = tariff._id;

      await booking.save({ session });

      updatedBooking = booking;
    });

    emitEvent(req, "booking:updated", {
      bookingId: updatedBooking._id,
      stationId: updatedBooking.stationId,
      chargerId: updatedBooking.chargerId,
      status: updatedBooking.status,
      change: "RESCHEDULED",
    });

    return res.status(200).json({
      success: true,
      message: "Booking rescheduled successfully",
      booking: updatedBooking
    });

  } catch (error) {
    const messages = {
      BOOKING_NOT_RESCHEDULABLE: [404, "Booking not found or cannot be rescheduled"],
      CHARGER_NOT_AVAILABLE: [409, "Charger is not currently available"],
      SLOT_ALREADY_BOOKED: [409, "Requested time overlaps another booking"],
      TARIFF_NOT_AVAILABLE: [409, "No active tariff covers the new booking period"]
    };

    const knownError = messages[error.message];

    return res.status(knownError ? knownError[0] : 500).json({
      success: false,
      message: knownError ? knownError[1] : "Unable to reschedule booking"
    });
  } finally {
    await session.endSession();
  }
};

// 5. Cancel Booking
const cancelBooking = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    const booking = await Booking.findOne({
      _id: id,
      userId: req.user.userId,
      status: "CONFIRMED",
      startAt: { $gt: new Date() }
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found or cannot be cancelled"
      });
    }

    booking.status = "CANCELLED";
    booking.cancelledAt = new Date();
    booking.cancellationReason =
      typeof req.body.reason === "string"
        ? req.body.reason.trim().slice(0, 250)
        : "Cancelled by EV owner";

    await booking.save();

    // Automatically process the security deposit refund.
    // Cancellation remains successful even if the gateway has an issue.
    let refundResult = null;

    try {
      refundResult = await processBookingDepositRefund({
        bookingId: booking._id,
        reason: "CANCELLED"
      });
    } catch (refundError) {
      console.error(
        `Automatic cancellation refund failed for booking ${booking._id}:`,
        refundError
      );
    }

    emitEvent(req, "booking:updated", {
      bookingId: booking._id,
      stationId: booking.stationId,
      chargerId: booking.chargerId,
      status: booking.status,
      change: "CANCELLED",
    });

    return res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      booking,
      refund: refundResult
        ? {
            success: refundResult.success,
            skipped: refundResult.skipped || false,
            pendingReconciliation:
              refundResult.pendingReconciliation || false,
            refund: refundResult.refund || null,
            message: refundResult.message || null
          }
        : {
            success: false,
            message: "Booking cancelled. Refund requires further processing."
          }
    });
  } catch (error) {
    console.error("Cancel booking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to cancel booking"
    });
  }
};

// const cancelBooking = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!isValidId(id)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid booking ID"
//       });
//     }

//     const booking = await Booking.findOne({
//       _id: id,
//       userId: req.user.userId,
//       status: "CONFIRMED",
//       startAt: { $gt: new Date() }
//     });

//     if (!booking) {
//       return res.status(404).json({
//         success: false,
//         message: "Booking not found or cannot be cancelled"
//       });
//     }

//     booking.status = "CANCELLED";
//     booking.cancelledAt = new Date();
//     booking.cancellationReason =
//       typeof req.body.reason === "string"
//         ? req.body.reason.trim().slice(0, 250)
//         : "Cancelled by EV owner";

//     await booking.save();

//     return res.status(200).json({
//       success: true,
//       message: "Booking cancelled successfully",
//       booking
//     });
//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: "Unable to cancel booking"
//     });
//   }
// };

// 6. Check Charger Availability
const checkChargerAvailability = async (req, res) => {
  try {
    const { chargerId, startAt, endAt } = req.query;

    if (!isValidId(chargerId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid charger ID"
      });
    }

    const periodError = validateBookingPeriod(startAt, endAt);

    if (periodError) {
      return res.status(400).json({
        success: false,
        message: periodError
      });
    }

    const charger = await Charger.findOne({
      _id: chargerId,
      isActive: true
    });

    if (!charger) {
      return res.status(404).json({
        success: false,
        message: "Charger not found"
      });
    }

    const conflict = await Booking.findOne({
    chargerId,
    status: {
        $in: [
        "PENDING_PAYMENT",
        "CONFIRMED",
        "CHECKED_IN",
        ],
    },
    startAt: { $lt: new Date(endAt) },
    endAt: { $gt: new Date(startAt) },

    $or: [
        { status: { $ne: "PENDING_PAYMENT" } },
        { paymentExpiresAt: { $gt: new Date() } },
    ],
    });

    const activeSession = await ChargingSession.findOne({
      chargerId,
      status: "ACTIVE"
    });

    const available =
      charger.status === "AVAILABLE" &&
      !conflict &&
      !activeSession;

    return res.status(200).json({
      success: true,
      available,
      message: available
        ? "Charger is available for the requested period"
        : "Charger is not available for the requested period"
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to check charger availability"
    });
  }
};

// 7. Check In Booking
const checkInBooking = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    let checkedInBooking;
    let alreadyCheckedIn = false;

    await session.withTransaction(async () => {
      const booking = await Booking.findOne({
        _id: id,
        userId: req.user.userId
      }).session(session);

      if (!booking) {
        throw new Error("BOOKING_NOT_FOUND");
      }

      // Allow a repeated request without checking in twice.
      if (booking.status === "CHECKED_IN") {
        checkedInBooking = booking;
        alreadyCheckedIn = true;
        return;
      }

      if (booking.status !== "CONFIRMED") {
        throw new Error("BOOKING_NOT_CONFIRMED");
      }

      if (booking.depositStatus !== "PAID" || !booking.depositPaymentId) {
        throw new Error("DEPOSIT_NOT_PAID");
      }

      // Verify that the linked deposit payment was successful.
      const depositPayment = await Payment.findOne({
        _id: booking.depositPaymentId,
        bookingId: booking._id,
        userId: req.user.userId,
        paymentType: "SECURITY_DEPOSIT",
        status: "SUCCESS"
      }).session(session);

      if (!depositPayment) {
        throw new Error("DEPOSIT_PAYMENT_NOT_VERIFIED");
      }

      const now = new Date();
      const checkInOpensAt = new Date(
        booking.startAt.getTime() - 15 * 60 * 1000
      );

      if (now < checkInOpensAt) {
        throw new Error("CHECKIN_TOO_EARLY");
      }

      if (now >= booking.endAt) {
        throw new Error("BOOKING_TIME_EXPIRED");
      }

      const [station, charger, vehicle] = await Promise.all([
        Station.findOne({
          _id: booking.stationId,
          isActive: true
        }).session(session),

        Charger.findOne({
          _id: booking.chargerId,
          stationId: booking.stationId,
          isActive: true,
          status: { $in: ["AVAILABLE", "RESERVED"] }
        }).session(session),

        Vehicle.findOne({
          _id: booking.vehicleId,
          ownerId: req.user.userId
        }).session(session)
      ]);

      if (!station) {
        throw new Error("STATION_NOT_AVAILABLE");
      }

      if (!charger) {
        throw new Error("CHARGER_NOT_AVAILABLE");
      }

      if (!vehicle) {
        throw new Error("VEHICLE_NOT_FOUND");
      }

      if (vehicle.connectorType !== charger.connectorType) {
        throw new Error("CONNECTOR_MISMATCH");
      }

      // Update booking status after all checks pass.
      booking.status = "CHECKED_IN";
      booking.checkedInAt = now;

      await booking.save({ session });

      checkedInBooking = booking;
    });


    if (!alreadyCheckedIn) {
      emitEvent(req, "booking:updated", {
        bookingId: checkedInBooking._id,
        stationId: checkedInBooking.stationId,
        chargerId: checkedInBooking.chargerId,
        status: checkedInBooking.status,
        change: "CHECKED_IN",
      });
    }

    return res.status(200).json({
      success: true,
      message: alreadyCheckedIn
        ? "You have already checked in for this booking"
        : "Booking check-in successful",
      booking: checkedInBooking
    });

  } catch (error) {
    const messages = {
      BOOKING_NOT_FOUND: [404, "Booking not found"],
      BOOKING_NOT_CONFIRMED: [409, "Only confirmed bookings can be checked in"],
      DEPOSIT_NOT_PAID: [400, "Security deposit payment is not completed"],
      DEPOSIT_PAYMENT_NOT_VERIFIED: [400, "Security deposit payment could not be verified"],
      CHECKIN_TOO_EARLY: [400, "Check-in is allowed only 15 minutes before the booking start time"],
      BOOKING_TIME_EXPIRED: [400, "The booking time has expired"],
      STATION_NOT_AVAILABLE: [409, "The station is inactive or unavailable"],
      CHARGER_NOT_AVAILABLE: [409, "The charger is unavailable, faulty or under maintenance"],
      VEHICLE_NOT_FOUND: [404, "Booking vehicle not found"],
      CONNECTOR_MISMATCH: [400, "Vehicle connector is not compatible with this charger"]
    };

    const knownError = messages[error.message];

    if (knownError) {
      return res.status(knownError[0]).json({
        success: false,
        message: knownError[1]
      });
    }

    console.error("Check-in booking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to check in for booking"
    });

  } finally {
    await session.endSession();
  }
};

// 8. Get All Bookings (Admin)
const getAllBookings = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 10 } = req.query;

    const allowedStatuses = [
      "PENDING_PAYMENT",
      "CONFIRMED",
      "CHECKED_IN",
      "COMPLETED",
      "CANCELLED",
      "NO_SHOW",
    ];

    // Validate status filter
    if (status && status !== "ALL" && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking status",
      });
    }

    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(
      100,
      Math.max(1, parseInt(limit, 10) || 10)
    );

    const query = {};

    if (status && status !== "ALL") {
      query.status = status;
    }

    // Search by booking reference
    if (search && search.trim()) {
      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      query.bookingReference = {
        $regex: escapedSearch,
        $options: "i",
      };
    }

    const [bookings, totalBookings] = await Promise.all([
      Booking.find(query)
        .populate("userId", "name email phone")
        .populate(
          "vehicleId",
          "vehicleName registrationNumber connectorType"
        )
        .populate("stationId", "stationCode name address")
        .populate(
          "chargerId",
          "chargerCode connectorType powerKW"
        )
        .populate("tariffId", "name")
        .populate(
          "depositPaymentId",
          "amountPaise paymentType paymentMethod status createdAt"
        )
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * pageSize)
        .limit(pageSize)
        .lean(),

      Booking.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      count: bookings.length,
      totalBookings,
      currentPage,
      totalPages: Math.ceil(totalBookings / pageSize),
      bookings,
    });
  } catch (error) {
    console.error("Get all bookings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch bookings",
    });
  }
};

// ==========================================
// GET OPERATOR BOOKINGS
// Only bookings from the operator's assigned stations
// ==========================================
const getOperatorBookings = async (req, res) => {
  try {
    const {
      status,
      search,
      stationId,
      page = 1,
      limit = 10,
    } = req.query;

    const allowedStatuses = [
      "PENDING_PAYMENT",
      "CONFIRMED",
      "CHECKED_IN",
      "COMPLETED",
      "CANCELLED",
      "NO_SHOW",
    ];

    // Validate status
    if (
      status &&
      status !== "ALL" &&
      !allowedStatuses.includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking status",
      });
    }

    // Find only this operator's active stations
    const assignedStations = await Station.find({
      isActive: true,
      "staff.operators": req.user.userId,
    }).select("_id stationCode name");

    const assignedStationIds = assignedStations.map(
      (station) => station._id
    );

    if (assignedStationIds.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        totalBookings: 0,
        currentPage: 1,
        totalPages: 0,
        stations: [],
        bookings: [],
      });
    }

    // Validate selected station belongs to this operator
    let stationFilter = assignedStationIds;

    if (stationId) {
      if (!mongoose.Types.ObjectId.isValid(stationId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid station ID",
        });
      }

      const isAssigned = assignedStationIds.some(
        (id) => id.toString() === stationId
      );

      if (!isAssigned) {
        return res.status(403).json({
          success: false,
          message: "You are not assigned to this station",
        });
      }

      stationFilter = [
        new mongoose.Types.ObjectId(stationId),
      ];
    }

    // Pagination
    const currentPage = Math.max(
      1,
      parseInt(page, 10) || 1
    );

    const pageSize = Math.min(
      100,
      Math.max(1, parseInt(limit, 10) || 10)
    );

    // Mandatory station-level restriction
    const query = {
      stationId: { $in: stationFilter },
    };

    if (status && status !== "ALL") {
      query.status = status;
    }

    // Search by booking reference
    if (search && search.trim()) {
      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      query.bookingReference = {
        $regex: escapedSearch,
        $options: "i",
      };
    }

    const [bookings, totalBookings] = await Promise.all([
      Booking.find(query)
        .populate("userId", "name email phone")
        .populate(
          "vehicleId",
          "vehicleName registrationNumber connectorType"
        )
        .populate(
          "stationId",
          "stationCode name address"
        )
        .populate(
          "chargerId",
          "chargerCode connectorType powerKW status"
        )
        .populate("tariffId", "name")
        .populate(
          "depositPaymentId",
          "amountPaise paymentType paymentMethod status createdAt"
        )
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * pageSize)
        .limit(pageSize)
        .lean(),

      Booking.countDocuments(query),
    ]);

    // Fetch active charging sessions for these bookings
    const bookingIds = bookings.map((booking) => booking._id);

    const activeSessions = await ChargingSession.find({
      bookingId: { $in: bookingIds },
      status: "ACTIVE",
    })
      .select(
        "_id sessionReference bookingId chargerId stationId startedAt status"
      )
      .lean();

    // Map active sessions to their respective bookings
    const activeSessionMap = new Map(
      activeSessions.map((session) => [
        session.bookingId.toString(),
        session,
      ])
    );

    // Attach activeSession to every booking
    const bookingsWithSessions = bookings.map((booking) => ({
      ...booking,
      activeSession:
        activeSessionMap.get(booking._id.toString()) || null,
    }));

    return res.status(200).json({
      success: true,
      count: bookingsWithSessions.length,
      totalBookings,
      currentPage,
      totalPages: Math.ceil(totalBookings / pageSize),
      stations: assignedStations,
      bookings: bookingsWithSessions,
    });

  } catch (error) {
    console.error("Get operator bookings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch station bookings",
    });
  }
};

module.exports = {createBooking,getMyBookings,getAllBookings,getOperatorBookings,getBookingById,checkInBooking,rescheduleBooking,cancelBooking,checkChargerAvailability};
