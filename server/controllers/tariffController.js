
const Tariff = require("../models/Tariff");
const Station = require("../models/Station");
const Booking = require("../models/Booking");
const ChargingSession = require("../models/ChargingSession");

// Validate MongoDB ObjectId
const isValidId = (id) => /^[0-9a-fA-F]{24}$/.test(id);

// Validate time in HH:mm format
const isValidTime = (time) =>
  typeof time === "string" &&
  /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

// Validate date
const isValidDate = (date) =>
  date && !Number.isNaN(new Date(date).getTime());

// Check whether two tariff periods overlap
const hasOverlappingTariff = async (
  stationId,
  effectiveFrom,
  effectiveUntil,
  excludeId = null
) => {
  const newStart = new Date(effectiveFrom);
  const newEnd = effectiveUntil
    ? new Date(effectiveUntil)
    : new Date("9999-12-31");

  const query = {
    stationId,
    isActive: true,
    effectiveFrom: { $lt: newEnd },
    $or: [
      { effectiveUntil: null },
      { effectiveUntil: { $gt: newStart } }
    ]
  };

  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const existingTariff = await Tariff.findOne(query);
  return Boolean(existingTariff);
};

// 1. Create Tariff (ADMIN)
const createTariff = async (req, res) => {
  try {
    const {
      stationId,
      name,
      normalRatePaisePerKWh,
      peakRatePaisePerKWh,
      peakHours,
      idleFeePaisePerMinute,
      idleGracePeriodMinutes = 10,
      effectiveFrom,
      effectiveUntil
    } = req.body;

    if (
      !stationId ||
      !name ||
      normalRatePaisePerKWh === undefined ||
      peakRatePaisePerKWh === undefined ||
      idleFeePaisePerMinute === undefined ||
      !effectiveFrom
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required tariff details"
      });
    }

    if (!isValidId(stationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid station ID"
      });
    }

    if (
      !Number.isInteger(normalRatePaisePerKWh) ||
      normalRatePaisePerKWh < 0 ||
      !Number.isInteger(peakRatePaisePerKWh) ||
      peakRatePaisePerKWh < 0 ||
      !Number.isInteger(idleFeePaisePerMinute) ||
      idleFeePaisePerMinute < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Rates must be non-negative integer paise values"
      });
    }

    if (
      !Number.isInteger(idleGracePeriodMinutes) ||
      idleGracePeriodMinutes < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Idle grace period must be a non-negative integer"
      });
    }

    if (!isValidDate(effectiveFrom)) {
      return res.status(400).json({
        success: false,
        message: "Invalid effective start date"
      });
    }

    if (
      effectiveUntil &&
      (!isValidDate(effectiveUntil) ||
        new Date(effectiveUntil) <= new Date(effectiveFrom))
    ) {
      return res.status(400).json({
        success: false,
        message: "Effective end date must be later than start date"
      });
    }

    if (!Array.isArray(peakHours)) {
      return res.status(400).json({
        success: false,
        message: "Peak hours must be an array"
      });
    }

    for (const period of peakHours) {
      if (
        !isValidTime(period.startTime) ||
        !isValidTime(period.endTime) ||
        period.startTime === period.endTime
      ) {
        return res.status(400).json({
          success: false,
          message: "Each peak-hour period must have valid start and end times"
        });
      }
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

    const overlap = await hasOverlappingTariff(
      stationId,
      effectiveFrom,
      effectiveUntil
    );

    if (overlap) {
      return res.status(409).json({
        success: false,
        message: "An active tariff already exists for this station during that period"
      });
    }

    const tariff = await Tariff.create({
      stationId,
      name: name.trim(),
      normalRatePaisePerKWh,
      peakRatePaisePerKWh,
      peakHours,
      idleFeePaisePerMinute,
      idleGracePeriodMinutes,
      effectiveFrom,
      effectiveUntil: effectiveUntil || null,
      isActive: true
    });

    return res.status(201).json({
      success: true,
      message: "Tariff created successfully",
      tariff
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// 2. Get All Active Tariffs
const getAllTariffs = async (req, res) => {
  try {
    const tariffs = await Tariff.find({ isActive: true })
      .populate("stationId", "stationCode name address")
      .sort({ effectiveFrom: -1 });

    return res.status(200).json({
      success: true,
      count: tariffs.length,
      tariffs
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// 3. Get Tariff By ID
const getTariffById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid tariff ID"
      });
    }

    const tariff = await Tariff.findById(id)
      .populate("stationId", "stationCode name address");

    if (!tariff) {
      return res.status(404).json({
        success: false,
        message: "Tariff not found"
      });
    }

    return res.status(200).json({
      success: true,
      tariff
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// 4. Get Tariffs By Station
const getStationTariffs = async (req, res) => {
  try {
    const { stationId } = req.params;

    if (!isValidId(stationId)) {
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
        message: "Active station not found"
      });
    }

    const tariffs = await Tariff.find({
      stationId,
      isActive: true
    }).sort({ effectiveFrom: -1 });

    return res.status(200).json({
      success: true,
      count: tariffs.length,
      tariffs
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// 5. Update Tariff (ADMIN)
const updateTariff = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid tariff ID"
      });
    }

    const tariff = await Tariff.findById(id);

    if (!tariff) {
      return res.status(404).json({
        success: false,
        message: "Tariff not found"
      });
    }

    // Do not modify a tariff already used by bookings or sessions.
    const [bookingExists, sessionExists] = await Promise.all([
      Booking.exists({ tariffId: id }),
      ChargingSession.exists({ tariffId: id })
    ]);

    if (bookingExists || sessionExists) {
      return res.status(409).json({
        success: false,
        message: "This tariff is already referenced by a booking or charging session. Deactivate it and create a new tariff instead."
      });
    }

    const allowedFields = [
      "name",
      "normalRatePaisePerKWh",
      "peakRatePaisePerKWh",
      "peakHours",
      "idleFeePaisePerMinute",
      "idleGracePeriodMinutes",
      "effectiveFrom",
      "effectiveUntil"
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        tariff[field] = req.body[field];
      }
    }

    if (
      typeof tariff.name !== "string" ||
      !tariff.name.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Tariff name is required"
      });
    }

    tariff.name = tariff.name.trim();

    if (
      !Number.isInteger(tariff.normalRatePaisePerKWh) ||
      tariff.normalRatePaisePerKWh < 0 ||
      !Number.isInteger(tariff.peakRatePaisePerKWh) ||
      tariff.peakRatePaisePerKWh < 0 ||
      !Number.isInteger(tariff.idleFeePaisePerMinute) ||
      tariff.idleFeePaisePerMinute < 0 ||
      !Number.isInteger(tariff.idleGracePeriodMinutes) ||
      tariff.idleGracePeriodMinutes < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid non-negative integer rates and grace period"
      });
    }

    if (!isValidDate(tariff.effectiveFrom)) {
      return res.status(400).json({
        success: false,
        message: "Invalid effective start date"
      });
    }

    if (
      tariff.effectiveUntil &&
      (!isValidDate(tariff.effectiveUntil) ||
        new Date(tariff.effectiveUntil) <= new Date(tariff.effectiveFrom))
    ) {
      return res.status(400).json({
        success: false,
        message: "Effective end date must be later than start date"
      });
    }

    if (
      !Array.isArray(tariff.peakHours) ||
      tariff.peakHours.some(
        (period) =>
          !isValidTime(period.startTime) ||
          !isValidTime(period.endTime) ||
          period.startTime === period.endTime
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid peak-hour periods"
      });
    }

    const overlap = await hasOverlappingTariff(
      tariff.stationId,
      tariff.effectiveFrom,
      tariff.effectiveUntil,
      id
    );

    if (overlap) {
      return res.status(409).json({
        success: false,
        message: "Another active tariff overlaps this effective period"
      });
    }

    await tariff.save();

    return res.status(200).json({
      success: true,
      message: "Tariff updated successfully",
      tariff
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// 6. Deactivate Tariff (ADMIN)
const deactivateTariff = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid tariff ID"
      });
    }

    const tariff = await Tariff.findById(id);

    if (!tariff) {
      return res.status(404).json({
        success: false,
        message: "Tariff not found"
      });
    }

    tariff.isActive = false;
    await tariff.save();

    return res.status(200).json({
      success: true,
      message: "Tariff deactivated successfully"
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  createTariff,
  getAllTariffs,
  getTariffById,
  getStationTariffs,
  updateTariff,
  deactivateTariff
};
