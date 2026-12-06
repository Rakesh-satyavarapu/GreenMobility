const mongoose = require("mongoose");
const crypto = require("crypto");
const User = require("../models/User");
const GuestCustomer = require("../models/GuestCustomer");
const ChargingSession = require("../models/ChargingSession");
const Booking = require("../models/Booking");
const Charger = require("../models/Charger");
const Vehicle = require("../models/Vehicle");
const Station = require("../models/Station");
const Tariff = require("../models/Tariff");
const MaintenanceTicket = require("../models/MaintenanceTicket");
const ChargerStatusHistory = require("../models/ChargerStatusHistory");

const isValidId = (id) => /^[0-9a-fA-F]{24}$/.test(id);

const generateSessionReference = () =>
  "EVS-" + crypto.randomBytes(5).toString("hex").toUpperCase();


// 1. Start Charging Session
// const startChargingSession = async (req, res) => {
//   const session = await mongoose.startSession();

//   try {
//     const { bookingReference, vehicleId, chargerId } = req.body;

//     if (!chargerId || !isValidId(chargerId)) {
//       return res.status(400).json({
//         success: false,
//         message: "A valid charger ID is required"
//       });
//     }

//     const isWalkIn = !bookingReference;

//     if (isWalkIn && (!vehicleId || !isValidId(vehicleId))) {
//       return res.status(400).json({
//         success: false,
//         message: "A valid vehicle ID is required for walk-in charging"
//       });
//     }

//     let createdSession;

//     await session.withTransaction(async () => {
//       const charger = await Charger.findOneAndUpdate(
//         {
//           _id: chargerId,
//           isActive: true,
//           status: isWalkIn
//             ? "AVAILABLE"
//             : { $in: ["AVAILABLE", "RESERVED"] }
//         },
//         { $inc: { bookingVersion: 1 } },
//         { new: true, session }
//       );

//       if (!charger) {
//         throw new Error("CHARGER_NOT_AVAILABLE");
//       }

//       const station = await Station.findOne({
//         _id: charger.stationId,
//         isActive: true
//       }).session(session);

//       if (!station) {
//         throw new Error("STATION_NOT_AVAILABLE");
//       }

//       let booking = null;
//       let vehicle;

//       if (isWalkIn) {
//         vehicle = await Vehicle.findOne({
//           _id: vehicleId,
//           ownerId: req.user.userId
//         }).session(session);

//         if (!vehicle) {
//           throw new Error("VEHICLE_NOT_FOUND");
//         }
//       } else {
//         booking = await Booking.findOne({
//           bookingReference: bookingReference.trim(),
//           userId: req.user.userId,
//           chargerId,
//           status: "CONFIRMED"
//         }).session(session);

//         if (!booking) {
//           throw new Error("BOOKING_NOT_FOUND");
//         }

//         // Verify security deposit payment
//         if (booking.depositStatus !== "PAID") {
//           throw new Error("DEPOSIT_NOT_PAID");
//         }

//         const now = new Date();

//         // Booking must not have ended
//         if (now >= booking.endAt) {
//           throw new Error("BOOKING_EXPIRED");
//         }
//         const latestStart = new Date(
//           booking.startAt.getTime() + 15 * 60 * 1000
//         );

//         if (now < booking.startAt || now > latestStart) {
//           throw new Error("BOOKING_OUTSIDE_START_WINDOW");
//         }

//         vehicle = await Vehicle.findOne({
//           _id: booking.vehicleId,
//           ownerId: req.user.userId
//         }).session(session);

//         if (!vehicle) {
//           throw new Error("VEHICLE_NOT_FOUND");
//         }
//       }

//       if (vehicle.connectorType !== charger.connectorType) {
//         throw new Error("CONNECTOR_MISMATCH");
//       }

//       const activeSession = await ChargingSession.findOne({
//         chargerId,
//         status: "ACTIVE"
//       }).session(session);

//       if (activeSession) {
//         throw new Error("SESSION_ALREADY_ACTIVE");
//       }

//       const now = new Date();

//       const tariff = await Tariff.findOne({
//         stationId: charger.stationId,
//         isActive: true,
//         effectiveFrom: { $lte: now },
//         $or: [
//           { effectiveUntil: null },
//           { effectiveUntil: { $gt: now } }
//         ]
//       }).sort({ effectiveFrom: -1 }).session(session);

//       if (!tariff) {
//         throw new Error("TARIFF_NOT_AVAILABLE");
//       }

//       const sessions = await ChargingSession.create(
//         [
//           {
//             sessionReference: generateSessionReference(),
//             bookingId: booking ? booking._id : null,
//             userId: req.user.userId,
//             vehicleId: vehicle._id,
//             chargerId: charger._id,
//             stationId: charger.stationId,
//             tariffId: tariff._id,
//             startedAt: now,
//             energyConsumedWh: 0,
//             idleFeePaise: 0,
//             status: "ACTIVE"
//           }
//         ],
//         { session }
//       );

//       createdSession = sessions[0];

//       const previousStatus = charger.status;
//       charger.status = "CHARGING";
//       charger.lastStatusChangedAt = now;
//       await charger.save({ session });

//       await ChargerStatusHistory.create(
//         [
//           {
//             chargerId: charger._id,
//             previousStatus,
//             newStatus: "CHARGING",
//             changedBy: req.user.userId,
//             reason: "Charging session started",
//             changedAt: now
//           }
//         ],
//         { session }
//       );

//       if (booking) {
//         booking.status = "CHECKED_IN";
//         booking.checkedInAt = now;
//         await booking.save({ session });
//       }
//     });

//     return res.status(201).json({
//       success: true,
//       message: "Charging session started successfully",
//       chargingSession: createdSession
//     });

//   } catch (error) {
//     const messages = {
//       CHARGER_NOT_AVAILABLE: [409, "Charger is not available"],
//       STATION_NOT_AVAILABLE: [409, "Station is inactive"],
//       VEHICLE_NOT_FOUND: [404, "Vehicle not found or does not belong to you"],
//       BOOKING_NOT_FOUND: [404, "Valid confirmed booking not found"],
//       BOOKING_OUTSIDE_START_WINDOW: [409, "Charging must start between the booking start time and 15-minute grace period"],
//       CONNECTOR_MISMATCH: [400, "Vehicle connector is incompatible with this charger"],
//       SESSION_ALREADY_ACTIVE: [409, "This charger already has an active session"],
//       TARIFF_NOT_AVAILABLE: [409, "No active tariff is available at this time"]
//     };

//     const knownError = messages[error.message];

//     if (knownError) {
//       return res.status(knownError[0]).json({
//         success: false,
//         message: knownError[1]
//       });
//     }

//     console.error("Start charging session error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Unable to start charging session"
//     });
//   } finally {
//     await session.endSession();
//   }
// };

const startChargingSession = async (req, res) => {
  let session;
  try {
    session = await mongoose.startSession();
    const { bookingReference, vehicleId, chargerId } = req.body;

    if (!chargerId || !isValidId(chargerId)) {
      return res.status(400).json({
        success: false,
        message: "A valid charger ID is required"
      });
    }

    const isWalkIn = !bookingReference;

    // Walk-in charging is initiated by the EV Owner.
    if (isWalkIn && req.user.role !== "EV_OWNER") {
      return res.status(403).json({
        success: false,
        message: "Only EV Owners can initiate walk-in charging"
      });
    }

    if (isWalkIn && (!vehicleId || !isValidId(vehicleId))) {
      return res.status(400).json({
        success: false,
        message: "A valid vehicle ID is required for walk-in charging"
      });
    }

    if (!isWalkIn && typeof bookingReference !== "string") {
      return res.status(400).json({
        success: false,
        message: "A valid booking reference is required"
      });
    }

    if (
      !isWalkIn &&
      (
        typeof bookingReference !== "string" ||
        !bookingReference.trim()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid booking reference is required"
      });
    }

    let createdSession;

    await session.withTransaction(async () => {

      // 1. Find and lock the charger.
      const charger = await Charger.findOneAndUpdate(
        {
          _id: chargerId,
          isActive: true,
          status: isWalkIn
            ? "AVAILABLE"
            : { $in: ["AVAILABLE", "RESERVED"] }
        },
        {
          $inc: { bookingVersion: 1 }
        },
        {
          new: true,
          session
        }
      );

      if (!charger) {
        throw new Error("CHARGER_NOT_AVAILABLE");
      }

      // 2. Verify the station.
      const station = await Station.findOne({
        _id: charger.stationId,
        isActive: true
      }).session(session);

      if (!station) {
        throw new Error("STATION_NOT_AVAILABLE");
      }

      // 3. Operator can only start charging at an assigned station.
      if (req.user.role === "STATION_OPERATOR") {
        const isAssigned = await Station.exists({
          _id: station._id,
          "staff.operators": req.user.userId,
          isActive: true
        }).session(session);

        if (!isAssigned) {
          throw new Error("STATION_NOT_ASSIGNED");
        }
      }

      let booking = null;
      let vehicle;
      let ownerId;

      if (isWalkIn) {

        // 4A. Walk-in: verify the EV Owner's vehicle.
        ownerId = req.user.userId;

        vehicle = await Vehicle.findOne({
          _id: vehicleId,
          ownerId
        }).session(session);

        if (!vehicle) {
          throw new Error("VEHICLE_NOT_FOUND");
        }

      } else {

        // 4B. Booked charging: booking must already be checked in.
        const bookingQuery = {
          bookingReference: bookingReference.trim(),
          chargerId: charger._id,
          stationId: charger.stationId,
          status: "CHECKED_IN",
          depositStatus: "PAID"
        };

        // EV Owners can start only their own bookings.
        if (req.user.role === "EV_OWNER") {
          bookingQuery.userId = req.user.userId;
        }

        booking = await Booking.findOne(bookingQuery).session(session);

        if (!booking) {
          throw new Error("BOOKING_NOT_FOUND");
        }

        ownerId = booking.userId;

        // 5. Booking must not have expired.
        const now = new Date();

        if (now >= booking.endAt) {
          throw new Error("BOOKING_EXPIRED");
        }

        // 6. Verify the vehicle belongs to the booking owner.
        vehicle = await Vehicle.findOne({
          _id: booking.vehicleId,
          ownerId
        }).session(session);

        if (!vehicle) {
          throw new Error("VEHICLE_NOT_FOUND");
        }
      }

      // 7. Verify connector compatibility.
      if (vehicle.connectorType !== charger.connectorType) {
        throw new Error("CONNECTOR_MISMATCH");
      }

      // 8. Prevent another active session on this charger.
      const activeSession = await ChargingSession.findOne({
        chargerId,
        status: "ACTIVE"
      }).session(session);

      if (activeSession) {
        throw new Error("SESSION_ALREADY_ACTIVE");
      }

      // 9. Prevent the same vehicle from having another active session.
      const vehicleSession = await ChargingSession.findOne({
        vehicleId: vehicle._id,
        status: "ACTIVE"
      }).session(session);

      if (vehicleSession) {
        throw new Error("VEHICLE_SESSION_ALREADY_ACTIVE");
      }

      // 10. Find the active station tariff.
      const now = new Date();

      const tariff = await Tariff.findOne({
        stationId: charger.stationId,
        isActive: true,
        effectiveFrom: { $lte: now },
        $or: [
          { effectiveUntil: null },
          { effectiveUntil: { $gt: now } }
        ]
      })
        .sort({ effectiveFrom: -1 })
        .session(session);

      if (!tariff) {
        throw new Error("TARIFF_NOT_AVAILABLE");
      }

      // 11. Create the charging session.
      const sessions = await ChargingSession.create(
        [
          {
            sessionReference: generateSessionReference(),
            bookingId: booking ? booking._id : null,
            userId: ownerId,
            vehicleId: vehicle._id,
            chargerId: charger._id,
            stationId: charger.stationId,
            tariffId: tariff._id,
            startedAt: now,
            energyConsumedWh: 0,
            idleFeePaise: 0,
            status: "ACTIVE"
          }
        ],
        { session }
      );

      createdSession = sessions[0];

      // 12. Change charger status to CHARGING.
      const previousStatus = charger.status;

      charger.status = "CHARGING";
      charger.lastStatusChangedAt = now;

      await charger.save({ session });

      // 13. Record charger status history.
      await ChargerStatusHistory.create(
        [
          {
            chargerId: charger._id,
            previousStatus,
            newStatus: "CHARGING",
            changedBy: req.user.userId,
            reason: "Charging session started",
            changedAt: now
          }
        ],
        { session }
      );

      // IMPORTANT:
      // Booking is already CHECKED_IN.
      // Do not change its status or checkedInAt again.
    });

    return res.status(201).json({
      success: true,
      message: "Charging session started successfully",
      chargingSession: createdSession
    });

  } catch (error) {

    const messages = {
      CHARGER_NOT_AVAILABLE: [
        409,
        "Charger is not available"
      ],
      STATION_NOT_AVAILABLE: [
        409,
        "Station is inactive"
      ],
      STATION_NOT_ASSIGNED: [
        403,
        "You are not assigned to this charging station"
      ],
      VEHICLE_NOT_FOUND: [
        404,
        "Vehicle not found or does not belong to the booking owner"
      ],
      BOOKING_NOT_FOUND: [
        404,
        "Checked-in booking with a paid deposit was not found"
      ],
      BOOKING_EXPIRED: [
        409,
        "Booking has expired"
      ],
      CONNECTOR_MISMATCH: [
        400,
        "Vehicle connector is incompatible with this charger"
      ],
      SESSION_ALREADY_ACTIVE: [
        409,
        "This charger already has an active session"
      ],
      VEHICLE_SESSION_ALREADY_ACTIVE: [
        409,
        "This vehicle already has an active charging session"
      ],
      TARIFF_NOT_AVAILABLE: [
        409,
        "No active tariff is available at this time"
      ]
    };

    const knownError = messages[error.message];

    if (knownError) {
      return res.status(knownError[0]).json({
        success: false,
        message: knownError[1]
      });
    }

    console.error("Start charging session error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to start charging session"
    });

  } finally {
    if(session)
    {
      await session.endSession();
    }
  }
};


// 2. Get My Charging Sessions
const getMyChargingSessions = async (req, res) => {
  try {
    const sessions = await ChargingSession.find({
      userId: req.user.userId
    })
      .populate("vehicleId", "vehicleName registrationNumber")
      .populate("stationId", "stationCode name address")
      .populate("chargerId", "chargerCode connectorType powerKW")
      .populate("bookingId", "bookingReference startAt endAt")
      .sort({ startedAt: -1 });

    return res.status(200).json({
      success: true,
      count: sessions.length,
      sessions
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to fetch charging sessions"
    });
  }
};

// 3. Get Active Charging Sessions
const getActiveChargingSessions = async (req, res) => {
  try {
    const query = { status: "ACTIVE" };

    // EV owners see only their own sessions.
    if (req.user.role === "EV_OWNER") {
      query.userId = req.user.userId;
    }

    // Station operators see sessions only at assigned stations.
    if (req.user.role === "STATION_OPERATOR") {
      const assignedStations = await Station.find({
        "staff.operators": req.user.userId,
        isActive: true
      }).select("_id");

      query.stationId = {
        $in: assignedStations.map(station => station._id)
      };
    }

    const sessions = await ChargingSession.find(query)
      .populate("userId", "name email phone")
      .populate(
        "guestCustomerId",
        "name phone vehicleName registrationNumber connectorType"
      )
      .populate(
        "vehicleId",
        "vehicleName registrationNumber connectorType"
      )
      .populate("stationId", "stationCode name")
      .populate("chargerId", "chargerCode powerKW")
      .sort({ startedAt: -1 });
    return res.status(200).json({
      success: true,
      count: sessions.length,
      sessions
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to fetch active sessions"
    });
  }
};

// 4. Get Session By ID
const getChargingSessionById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID"
      });
    }

    const query = { _id: id };

    if (req.user.role === "EV_OWNER") {
      query.userId = req.user.userId;
    }

    if (req.user.role === "STATION_OPERATOR") {
      const assignedStations = await Station.find({
        "staff.operators": req.user.userId,
        isActive: true
      }).select("_id");

      query.stationId = {
        $in: assignedStations.map(station => station._id)
      };
    }

    const chargingSession = await ChargingSession.findOne(query)
      .populate("vehicleId")
      .populate("stationId")
      .populate("chargerId")
      .populate("bookingId")
      .populate("tariffId");

    if (!chargingSession) {
      return res.status(404).json({
        success: false,
        message: "Charging session not found"
      });
    }

    return res.status(200).json({
      success: true,
      chargingSession
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to fetch charging session"
    });
  }
};

// 5. Update Energy Consumption
const updateEnergyConsumption = async (req, res) => {
  try {
    const { id } = req.params;
    const { energyConsumedWh } = req.body;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID"
      });
    }

    if (
      !Number.isInteger(energyConsumedWh) ||
      energyConsumedWh < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Energy consumption must be a non-negative integer in Wh"
      });
    }

    // Only update active sessions.
    const query = {
      _id: id,
      status: "ACTIVE"
    };

    // EV Owner: only their own session.
    if (req.user.role === "EV_OWNER") {
      query.userId = req.user.userId;
    }

    // Station Operator: only sessions at assigned stations.
    if (req.user.role === "STATION_OPERATOR") {
      const assignedStations = await Station.find({
        staff: { $exists: true },
        "staff.operators": req.user.userId,
        isActive: true
      }).select("_id");

      const stationIds = assignedStations.map(
        (station) => station._id
      );

      if (stationIds.length === 0) {
        return res.status(403).json({
          success: false,
          message: "You are not assigned to any active station"
        });
      }

      query.stationId = { $in: stationIds };
    }

    const chargingSession = await ChargingSession.findOneAndUpdate(
      query,
      {
        $set: {
          energyConsumedWh,
          normalEnergyWh: energyConsumedWh,
          peakEnergyWh: 0
        }
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!chargingSession) {
      return res.status(404).json({
        success: false,
        message: "Active charging session not found at your assigned station"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Energy consumption updated successfully",
      chargingSession
    });

  } catch (error) {
    console.error("Update energy consumption error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update energy consumption"
    });
  }
};

// 6. Stop Charging Session

const stopChargingSession = async (req, res) => {
  let session;
  try {
    session = await mongoose.startSession();
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID"
      });
    }

    let completedSession;

    await session.withTransaction(async () => {
      const query = {
        _id: id,
        status: "ACTIVE"
      };

      if (req.user.role === "EV_OWNER") {
        query.userId = req.user.userId;
      }

      if (req.user.role === "STATION_OPERATOR") {
        const assignedStations = await Station.find({
          "staff.operators": req.user.userId,
          isActive: true
        })
          .select("_id")
          .session(session);

        query.stationId = {
          $in: assignedStations.map(station => station._id)
        };
      }

      const chargingSession = await ChargingSession.findOne(query)
        .session(session);

      if (!chargingSession) {
        throw new Error("ACTIVE_SESSION_NOT_FOUND");
      }

      // Accept FAULTY or UNDER_MAINTENANCE because
      // a fault may be reported during active charging.
      const charger = await Charger.findOneAndUpdate(
        {
          _id: chargingSession.chargerId,
          status: {
            $in: [
              "CHARGING",
              "FAULTY",
              "UNDER_MAINTENANCE",
              "INACTIVE"
            ]
          }
        },
        {
          $inc: { bookingVersion: 1 }
        },
        {
          new: true,
          session
        }
      );

      if (!charger) {
        throw new Error("CHARGER_STATE_INVALID");
      }

      const now = new Date();

      // Complete charging session
      const wasFaulty =
        ["FAULTY", "UNDER_MAINTENANCE", "INACTIVE"].includes(
          charger.status
        ) || !charger.isActive;

      chargingSession.chargingCompletedAt = now;
      chargingSession.disconnectedAt = now;

      chargingSession.durationSeconds = Math.max(
        0,
        Math.floor(
          (now - chargingSession.startedAt) / 1000
        )
      );

      chargingSession.status = wasFaulty
        ? "INTERRUPTED"
        : "COMPLETED";
      await chargingSession.save({ session });

      const previousStatus = charger.status;

      let nextStatus;

      if (!charger.isActive) {
        // Inactive charger must remain inactive.
        nextStatus = "INACTIVE";

      } else if (
        charger.status === "FAULTY" ||
        charger.status === "UNDER_MAINTENANCE" ||
        charger.status === "INACTIVE"
      ) {
        // Never automatically make a faulty or
        // maintenance charger available.
        nextStatus = charger.status;

      } else {
        // Check whether a maintenance ticket exists.
        const unresolvedTicket = await MaintenanceTicket.exists({
          chargerId: charger._id,
          status: {
            $in: ["OPEN", "IN_PROGRESS", "RESOLVED"]
          }
        }).session(session);

        nextStatus = unresolvedTicket
          ? "UNDER_MAINTENANCE"
          : "AVAILABLE";
      }

      charger.status = nextStatus;
      charger.lastStatusChangedAt = now;

      await charger.save({ session });

      // Record charger status history
      await ChargerStatusHistory.create(
        [
          {
            chargerId: charger._id,
            previousStatus,
            newStatus: nextStatus,
            changedBy: req.user.userId,
            reason: "Charging session stopped",
            changedAt: now
          }
        ],
        { session }
      );

      // Complete associated booking
      if (chargingSession.bookingId) {
        await Booking.findOneAndUpdate(
          {
            _id: chargingSession.bookingId,
            status: "CHECKED_IN"
          },
          {
            $set: { status: "COMPLETED" }
          },
          { session }
        );
      }

      completedSession = chargingSession;
    });

    return res.status(200).json({
      success: true,
      message: "Charging session completed successfully",
      chargingSession: completedSession
    });

  } catch (error) {
    if (error.message === "ACTIVE_SESSION_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "Active charging session not found"
      });
    }

    if (error.message === "CHARGER_STATE_INVALID") {
      return res.status(409).json({
        success: false,
        message: "Charger is not in the expected state"
      });
    }

    console.error("Stop charging session error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to stop charging session"
    });

  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

// Get All Charging Sessions (Admin)
const getAllChargingSessions = async (req, res) => {
  try {
    const {
      status,
      search,
      page = 1,
      limit = 10,
    } = req.query;

    const allowedStatuses = ["ACTIVE", "COMPLETED", "INTERRUPTED"];

    if (status && status !== "ALL" && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid charging session status",
      });
    }

    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));

    const query = {};

    if (status && status !== "ALL") {
      query.status = status;
    }

    if (search && search.trim()) {
      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      query.sessionReference = {
        $regex: escapedSearch,
        $options: "i",
      };
    }

    const [sessions, totalSessions] = await Promise.all([
      ChargingSession.find(query)
        .populate("userId", "name email phone")
        .populate("vehicleId", "vehicleName registrationNumber connectorType")
        .populate("stationId", "stationCode name address")
        .populate("chargerId", "chargerCode connectorType powerKW")
        .populate("bookingId", "bookingReference startAt endAt")
        .populate("tariffId", "name")
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * pageSize)
        .limit(pageSize)
        .lean(),

      ChargingSession.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      count: sessions.length,
      totalSessions,
      currentPage,
      totalPages: Math.ceil(totalSessions / pageSize),
      sessions,
    });
  } catch (error) {
    console.error("Get all charging sessions error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch charging sessions",
    });
  }
};



// 1. Search registered EV owners for operator walk-in
const searchWalkInCustomers = async (req, res) => {
  try {
    const search = (req.query.search || "").trim();

    if (search.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Enter at least 2 characters to search",
      });
    }

    const escapedSearch = search.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const customers = await User.find({
      role: "EV_OWNER",
      accountStatus: "APPROVED",
      isActive: true,
      $or: [
        { name: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } },
        { phone: { $regex: escapedSearch, $options: "i" } },
      ],
    })
      .select("_id name email phone")
      .sort({ name: 1 })
      .limit(10)
      .lean();

    return res.status(200).json({
      success: true,
      count: customers.length,
      customers,
    });
  } catch (error) {
    console.error("Search walk-in customers error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to search customers",
    });
  }
};


// 2. Get registered vehicles of selected customer
const getWalkInCustomerVehicles = async (req, res) => {
  try {
    const { customerId } = req.params;

    if (!isValidId(customerId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid customer ID",
      });
    }

    const customer = await User.findOne({
      _id: customerId,
      role: "EV_OWNER",
      accountStatus: "APPROVED",
      isActive: true,
    }).select("_id name");

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Approved customer not found",
      });
    }

    const vehicles = await Vehicle.find({
      ownerId: customer._id,
    })
      .select(
        "_id vehicleName registrationNumber manufacturer model connectorType batteryCapacityKWh"
      )
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      customer,
      count: vehicles.length,
      vehicles,
    });
  } catch (error) {
    console.error("Get customer vehicles error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch customer vehicles",
    });
  }
};


// 3. Start operator walk-in charging
const startOperatorWalkInSession = async (req, res) => {
  let mongoSession;

  try {
    mongoSession = await mongoose.startSession();

    const {
      stationId,
      chargerId,
      customerType,
      customerId,
      vehicleId,
      guest,
    } = req.body;

    if (!isValidId(stationId) || !isValidId(chargerId)) {
      return res.status(400).json({
        success: false,
        message: "Valid station and charger IDs are required",
      });
    }

    if (!["EXISTING", "GUEST"].includes(customerType)) {
      return res.status(400).json({
        success: false,
        message: "Customer type must be EXISTING or GUEST",
      });
    }

    if (
      customerType === "EXISTING" &&
      (!isValidId(customerId) || !isValidId(vehicleId))
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid customer and vehicle IDs are required",
      });
    }

    if (customerType === "GUEST") {
      if (
        !guest ||
        typeof guest.name !== "string" ||
        guest.name.trim().length < 2 ||
        !/^[0-9]{10}$/.test(String(guest.phone || "").trim()) ||
        typeof guest.vehicleName !== "string" ||
        !guest.vehicleName.trim() ||
        !["CCS2", "TYPE2", "CHADEMO", "GB_T"].includes(
          guest.connectorType
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Provide valid guest name, 10-digit phone, vehicle name and connector type",
        });
      }

      if (
        guest.batteryCapacityKWh !== undefined &&
        guest.batteryCapacityKWh !== null &&
        (
          !Number.isFinite(Number(guest.batteryCapacityKWh)) ||
          Number(guest.batteryCapacityKWh) < 0
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid battery capacity",
        });
      }
    }

    let createdSession;

    await mongoSession.withTransaction(async () => {
      const now = new Date();

      // 1. Verify operator is assigned to this active station.
      const station = await Station.findOne({
        _id: stationId,
        isActive: true,
        "staff.operators": req.user.userId,
      }).session(mongoSession);

      if (!station) {
        throw new Error("STATION_NOT_ASSIGNED");
      }

      // 2. Atomically reserve an available charger.
      const charger = await Charger.findOneAndUpdate(
        {
          _id: chargerId,
          stationId: station._id,
          isActive: true,
          status: "AVAILABLE",
        },
        {
          $inc: { bookingVersion: 1 },
        },
        {
          new: true,
          session: mongoSession,
        }
      );

      if (!charger) {
        throw new Error("CHARGER_NOT_AVAILABLE");
      }

      let userId = null;
      let selectedVehicle = null;
      let guestCustomerId = null;

      // 3. Existing customer workflow.
      if (customerType === "EXISTING") {
        const customer = await User.findOne({
          _id: customerId,
          role: "EV_OWNER",
          accountStatus: "APPROVED",
          isActive: true,
        }).session(mongoSession);

        if (!customer) {
          throw new Error("CUSTOMER_NOT_FOUND");
        }

        selectedVehicle = await Vehicle.findOne({
          _id: vehicleId,
          ownerId: customer._id,
        }).session(mongoSession);

        if (!selectedVehicle) {
          throw new Error("VEHICLE_NOT_FOUND");
        }

        userId = customer._id;
      }

      // 4. Guest customer workflow.
      if (customerType === "GUEST") {
        const guestData = {
          name: guest.name.trim(),
          phone: String(guest.phone).trim(),
          vehicleName: guest.vehicleName.trim(),
          registrationNumber: guest.registrationNumber
            ? String(guest.registrationNumber).trim().toUpperCase()
            : "",
          manufacturer: guest.manufacturer
            ? String(guest.manufacturer).trim()
            : "",
          model: guest.model
            ? String(guest.model).trim()
            : "",
          connectorType: guest.connectorType,
          batteryCapacityKWh:
            guest.batteryCapacityKWh === "" ||
            guest.batteryCapacityKWh === undefined ||
            guest.batteryCapacityKWh === null
              ? null
              : Number(guest.batteryCapacityKWh),
          stationId: station._id,
          createdBy: req.user.userId,
        };

        const guestRecords = await GuestCustomer.create(
          [guestData],
          { session: mongoSession }
        );

        guestCustomerId = guestRecords[0]._id;
      }

      // 5. Check connector compatibility.
      const vehicleConnector =
        customerType === "EXISTING"
          ? selectedVehicle.connectorType
          : guest.connectorType;

      if (vehicleConnector !== charger.connectorType) {
        throw new Error("CONNECTOR_MISMATCH");
      }

      // 6. Prevent another active session on this charger.
      const activeChargerSession = await ChargingSession.findOne({
        chargerId: charger._id,
        status: "ACTIVE",
      }).session(mongoSession);

      if (activeChargerSession) {
        throw new Error("SESSION_ALREADY_ACTIVE");
      }

      // 7. Prevent the registered vehicle from having
      // another active session.
      if (selectedVehicle) {
        const activeVehicleSession = await ChargingSession.findOne({
          vehicleId: selectedVehicle._id,
          status: "ACTIVE",
        }).session(mongoSession);

        if (activeVehicleSession) {
          throw new Error("VEHICLE_SESSION_ALREADY_ACTIVE");
        }
      }

      // 8. Get current active station tariff.
      const tariff = await Tariff.findOne({
        stationId: station._id,
        isActive: true,
        effectiveFrom: { $lte: now },
        $or: [
          { effectiveUntil: null },
          { effectiveUntil: { $gt: now } },
        ],
      })
        .sort({ effectiveFrom: -1 })
        .session(mongoSession);

      if (!tariff) {
        throw new Error("TARIFF_NOT_AVAILABLE");
      }

      // 9. Create walk-in charging session.
      const records = await ChargingSession.create(
        [
          {
            sessionReference: generateSessionReference(),
            bookingId: null,
            userId,
            vehicleId: selectedVehicle
              ? selectedVehicle._id
              : null,
            guestCustomerId,
            chargerId: charger._id,
            stationId: station._id,
            tariffId: tariff._id,
            startedAt: now,
            energyConsumedWh: 0,
            idleFeePaise: 0,
            status: "ACTIVE",
          },
        ],
        { session: mongoSession }
      );

      createdSession = records[0];

      // 10. Mark charger as charging.
      const previousStatus = charger.status;

      charger.status = "CHARGING";
      charger.lastStatusChangedAt = now;

      await charger.save({ session: mongoSession });

      // 11. Record charger status history.
      await ChargerStatusHistory.create(
        [
          {
            chargerId: charger._id,
            previousStatus,
            newStatus: "CHARGING",
            changedBy: req.user.userId,
            reason: "Operator started walk-in charging session",
            changedAt: now,
          },
        ],
        { session: mongoSession }
      );
    });

    const populatedSession = await ChargingSession.findById(
      createdSession._id
    )
      .populate("userId", "name email phone")
      .populate(
        "guestCustomerId",
        "name phone vehicleName registrationNumber connectorType"
      )
      .populate("vehicleId", "vehicleName registrationNumber connectorType")
      .populate("stationId", "name stationCode")
      .populate("chargerId", "chargerCode connectorType powerKW");

    return res.status(201).json({
      success: true,
      message: "Walk-in charging session started successfully",
      chargingSession: populatedSession,
    });
  } catch (error) {
    const messages = {
      STATION_NOT_ASSIGNED: [
        403,
        "You are not assigned to this active station",
      ],
      CHARGER_NOT_AVAILABLE: [
        409,
        "Selected charger is not available at this station",
      ],
      CUSTOMER_NOT_FOUND: [
        404,
        "Approved active EV owner not found",
      ],
      VEHICLE_NOT_FOUND: [
        404,
        "Vehicle does not belong to the selected customer",
      ],
      CONNECTOR_MISMATCH: [
        400,
        "Vehicle connector is incompatible with this charger",
      ],
      SESSION_ALREADY_ACTIVE: [
        409,
        "This charger already has an active session",
      ],
      VEHICLE_SESSION_ALREADY_ACTIVE: [
        409,
        "This vehicle already has an active charging session",
      ],
      TARIFF_NOT_AVAILABLE: [
        409,
        "No active tariff is available at this station",
      ],
    };

    const knownError = messages[error.message];

    if (knownError) {
      return res.status(knownError[0]).json({
        success: false,
        message: knownError[1],
      });
    }

    console.error("Start operator walk-in session error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to start walk-in charging session",
    });
  } finally {
    if (mongoSession) {
      await mongoSession.endSession();
    }
  }
};


module.exports = {
  startChargingSession,
  getMyChargingSessions,
  getActiveChargingSessions,
  getAllChargingSessions,
  getChargingSessionById,
  updateEnergyConsumption,
  stopChargingSession,
  searchWalkInCustomers,
  getWalkInCustomerVehicles,
  startOperatorWalkInSession
};
