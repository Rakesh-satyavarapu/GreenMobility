const Charger = require("../models/Charger");
const Station = require("../models/Station");
const Booking = require("../models/Booking");
const ChargingSession = require("../models/ChargingSession");
const ChargerStatusHistory = require("../models/ChargerStatusHistory");
const emitEvent = require("../sockets/socketEvents");

const allowedConnectors = ["CCS2","TYPE2","CHADEMO","GB_T"];
const allowedManualStatuses = ["AVAILABLE","FAULTY","UNDER_MAINTENANCE"];

// Create charger (Admin only)
const createCharger = async (req, res) => {
  try {
    const {chargerCode,stationId,connectorType,powerKW} = req.body;

    if (!chargerCode ||!stationId ||!connectorType ||powerKW === undefined) {
      return res.status(400).json({
        success: false,
        message: "All charger fields are required"
      });
    }

    if (
      typeof chargerCode !== "string" ||
      typeof stationId !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid charger code or station ID"
      });
    }

    if (!/^[0-9a-fA-F]{24}$/.test(stationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid station ID"
      });
    }

    if (!allowedConnectors.includes(connectorType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid connector type"
      });
    }

    if (
      typeof powerKW !== "number" ||
      !Number.isFinite(powerKW) ||
      powerKW <= 0 ||
      powerKW > 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "Power rating must be between 0 and 1000 kW"
      });
    }

    const station = await Station.findOne({
      _id: stationId,
      isActive: true
    });

    if (!station) {
      return res.status(404).json({
        success: false,
        message: "Active station not found"
      });
    }

    const normalizedCode = chargerCode.trim().toUpperCase();

    const existingCharger = await Charger.findOne({
      chargerCode: normalizedCode
    });

    if (existingCharger) {
      return res.status(409).json({
        success: false,
        message: "Charger code already exists"
      });
    }

    const charger = await Charger.create({
      chargerCode: normalizedCode,
      stationId,
      connectorType,
      powerKW,
      status: "AVAILABLE",
      isActive: true,
      lastStatusChangedAt: new Date()
    });

    // Record initial status
    await ChargerStatusHistory.create({
      chargerId: charger._id,
      previousStatus: null,
      newStatus: "AVAILABLE",
      changedBy: req.user.userId,
      reason: "Charger created"
    });

    emitEvent(req, "charger:created", {
      chargerId: charger._id,
      stationId: charger.stationId,
      status: charger.status,
    });

    return res.status(201).json({
      success: true,
      message: "Charger created successfully",
      charger
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Charger code already exists"
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create charger",
      error: error.message
    });
  }
};

// Get all active chargers (Public)
const getAllChargers = async (req, res) => {
  try {
    const chargers = await Charger.find({
      isActive: true
    })
      // .populate("stationId", "stationCode name address")
    .populate({
      path: "stationId",
      select: "stationCode name address isActive",
      match: { isActive: true }
    })
      .sort({ createdAt: -1 });
    const activeStationChargers = chargers.filter(
      charger => charger.stationId !== null
    );
    return res.status(200).json({
      success: true,
      count: activeStationChargers.length,
      chargers: activeStationChargers
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch chargers",
      error: error.message
    });
  }
};

// Get charger by ID (Public)
const getChargerById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid charger ID"
      });
    }

    const charger = await Charger.findOne({
      _id: id,
      isActive: true
    }).populate("stationId", "stationCode name address");

    if (!charger) {
      return res.status(404).json({
        success: false,
        message: "Charger not found"
      });
    }

    return res.status(200).json({
      success: true,
      charger
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch charger",
      error: error.message
    });
  }
};

// Get all chargers of a station (Public)
const getStationChargers = async (req, res) => {
  try {
    const { stationId } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(stationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid station ID"
      });
    }

    const station = await Station.findOne({
      _id: stationId,
      isActive: true
    });

    if (!station) {
      return res.status(404).json({
        success: false,
        message: "Station not found"
      });
    }

    const chargers = await Charger.find({
      stationId,
      isActive: true
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: chargers.length,
      chargers
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch station chargers",
      error: error.message
    });
  }
};

// Update charger details (Admin only)
const updateCharger = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      chargerCode,
      connectorType,
      powerKW
    } = req.body;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid charger ID"
      });
    }

    const charger = await Charger.findOne({
      _id: id,
      isActive: true
    });

    if (!charger) {
      return res.status(404).json({
        success: false,
        message: "Active charger not found"
      });
    }

    // Check whether technical specifications are being changed
    const technicalDetailsChanged =
      (connectorType !== undefined &&
        connectorType !== charger.connectorType) ||
      (powerKW !== undefined &&
        powerKW !== charger.powerKW);

    if (technicalDetailsChanged) {
      // Check for an active charging session
      const activeSession = await ChargingSession.findOne({
        chargerId: id,
        status: "ACTIVE"
      });

      if (activeSession) {
        return res.status(409).json({
          success: false,
          message: "Cannot change charger specifications during an active session"
        });
      }

      // Check for upcoming or ongoing bookings
      const upcomingBooking = await Booking.findOne({
        chargerId: id,
        status: { $in: ["CONFIRMED", "CHECKED_IN"] },
        endAt: { $gt: new Date() }
      });

      if (upcomingBooking) {
        return res.status(409).json({
          success: false,
          message: "Cannot change charger specifications while bookings exist"
        });
      }
    }

    if (chargerCode !== undefined) {
      if (
        typeof chargerCode !== "string" ||
        chargerCode.trim().length < 2 ||
        chargerCode.trim().length > 30
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid charger code"
        });
      }

      const normalizedCode = chargerCode.trim().toUpperCase();

      const duplicate = await Charger.findOne({
        chargerCode: normalizedCode,
        _id: { $ne: id }
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Charger code already exists"
        });
      }

      charger.chargerCode = normalizedCode;
    }

    if (connectorType !== undefined) {
      if (!allowedConnectors.includes(connectorType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid connector type"
        });
      }

      charger.connectorType = connectorType;
    }

    if (powerKW !== undefined) {
      if (
        typeof powerKW !== "number" ||
        !Number.isFinite(powerKW) ||
        powerKW <= 0 ||
        powerKW > 1000
      ) {
        return res.status(400).json({
          success: false,
          message: "Power rating must be between 0 and 1000 kW"
        });
      }

      charger.powerKW = powerKW;
    }

    await charger.save();

    emitEvent(req, "charger:updated", {
      chargerId: charger._id,
      stationId: charger.stationId,
    });

    return res.status(200).json({
      success: true,
      message: "Charger updated successfully",
      charger
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Charger code already exists"
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to update charger",
      error: error.message
    });
  }
};

// Update charger status (Admin only)
const updateChargerStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid charger ID"
      });
    }

    if (!allowedManualStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Allowed statuses: AVAILABLE, FAULTY, UNDER_MAINTENANCE"
      });
    }

    if (
      reason !== undefined &&
      (typeof reason !== "string" || reason.trim().length > 300)
    ) {
      return res.status(400).json({
        success: false,
        message: "Reason must be text with a maximum of 300 characters"
      });
    }

    const charger = await Charger.findOne({
      _id: id,
      isActive: true
    });

 
    if (!charger) {
      return res.status(404).json({
        success: false,
        message: "Active charger not found"
      });
    }

       if (req.user.role === "STATION_OPERATOR") {
      const assignedStation = await Station.findOne({
        _id: charger.stationId,
        "staff.operators": req.user.userId,
        isActive: true
      });

      if (!assignedStation) {
        return res.status(403).json({
          success: false,
          message: "You are not assigned to this station"
        });
      }
    }
    
    if (charger.status === status) {
      return res.status(400).json({
        success: false,
        message: "Charger already has this status"
      });
    }

    // Do not change status while a session is active
    const activeSession = await ChargingSession.findOne({
      chargerId: id,
      status: "ACTIVE"
    });

    if (activeSession) {
      return res.status(409).json({
        success: false,
        message: "Cannot manually change status during an active charging session"
      });
    }

// Prevent charger maintenance status when bookings still exist
if (status === "FAULTY" || status === "UNDER_MAINTENANCE") {
  const upcomingBooking = await Booking.findOne({
    chargerId: id,
    status: { $in: ["CONFIRMED", "CHECKED_IN"] },
    endAt: { $gt: new Date() }
  });

  if (upcomingBooking) {
    return res.status(409).json({
      success: false,
      message: "Cancel or reassign existing bookings before changing charger to maintenance"
    });
  }
}

  // Prevent making charger available if a booking is currently active
    if (status === "AVAILABLE") {
      const now = new Date();

      const activeBooking = await Booking.findOne({
        chargerId: id,
        status: { $in: ["CONFIRMED", "CHECKED_IN"] },
        startAt: { $lte: now },
        endAt: { $gt: now }
      });

      if (activeBooking) {
        return res.status(409).json({
          success: false,
          message: "Charger has an active booking at this time"
        });
      }
    }


    const previousStatus = charger.status;

    charger.status = status;
    charger.lastStatusChangedAt = new Date();

    await charger.save();

    await ChargerStatusHistory.create({
      chargerId: charger._id,
      previousStatus,
      newStatus: status,
      changedBy: req.user.userId,
      reason: reason?.trim() || `Status updated by ${req.user.role.toLowerCase()}`
    });

    emitEvent(req, "charger:statusUpdated", {
      chargerId: charger._id,
      stationId: charger.stationId,
      previousStatus,
      newStatus: status,
    });

    return res.status(200).json({
      success: true,
      message: "Charger status updated successfully",
      charger
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update charger status",
      error: error.message
    });
  }
};

// Deactivate charger (Admin only)
const deleteCharger = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid charger ID"
      });
    }

    const charger = await Charger.findOne({
      _id: id,
      isActive: true
    });

    if (!charger) {
      return res.status(404).json({
        success: false,
        message: "Active charger not found"
      });
    }

    const activeSession = await ChargingSession.findOne({
      chargerId: id,
      status: "ACTIVE"
    });

    if (activeSession) {
      return res.status(409).json({
        success: false,
        message: "Cannot deactivate charger during an active charging session"
      });
    }

    const upcomingBooking = await Booking.findOne({
      chargerId: id,
      status: { $in: ["CONFIRMED", "CHECKED_IN"] },
      endAt: { $gt: new Date() }
    });

    if (upcomingBooking) {
      return res.status(409).json({
        success: false,
        message: "Cannot deactivate charger with upcoming or ongoing bookings"
      });
    }

    const previousStatus = charger.status;

    charger.isActive = false;
    charger.status = "INACTIVE";
    charger.lastStatusChangedAt = new Date();

    await charger.save();

    await ChargerStatusHistory.create({
      chargerId: charger._id,
      previousStatus,
      newStatus: "INACTIVE",
      changedBy: req.user.userId,
      reason: "Charger deactivated by admin"
    });

    emitEvent(req, "charger:deactivated", {
      chargerId: charger._id,
      stationId: charger.stationId,
    });

    return res.status(200).json({
      success: true,
      message: "Charger deactivated successfully"
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to deactivate charger",
      error: error.message
    });
  }
};

module.exports = {createCharger,getAllChargers,getChargerById,getStationChargers,updateCharger,updateChargerStatus,deleteCharger};
