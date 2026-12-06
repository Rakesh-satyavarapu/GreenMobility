const Station = require("../models/Station");
const Tariff = require("../models/Tariff");
const Charger = require("../models/Charger");
const Booking = require("../models/Booking");
const ChargingSession = require("../models/ChargingSession");
const emitEvent = require("../sockets/socketEvents");

// Create station (Admin only)
const createStation = async (req, res) => {
  let createdStationId = null;

  try {
    const {
      stationCode,
      name,
      address,
      location,
      operatingHours
    } = req.body;

    const { latitude, longitude } = location || {};

    // Validate required fields
    if (
      !stationCode ||
      !name ||
      !address ||
      latitude === undefined ||
      longitude === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Station code, name, address and coordinates are required"
      });
    }

    if (
      typeof stationCode !== "string" ||
      typeof name !== "string" ||
      typeof address !== "object" ||
      address === null ||
      Array.isArray(address)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid station details"
      });
    }

    const { street, city, state, postalCode, country } = address;

    if (
      !street?.trim() ||
      !city?.trim() ||
      !state?.trim() ||
      !postalCode?.trim() ||
      !country?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Complete station address is required"
      });
    }

    if (name.trim().length < 3 || name.trim().length > 100) {
      return res.status(400).json({
        success: false,
        message: "Station name must be between 3 and 100 characters"
      });
    }

    if (
      typeof latitude !== "number" ||
      typeof longitude !== "number" ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid latitude or longitude"
      });
    }

    const normalizedCode = stationCode.trim().toUpperCase();

    // Check duplicate station code
    const existingStation = await Station.findOne({
      stationCode: normalizedCode
    });

    if (existingStation) {
      return res.status(409).json({
        success: false,
        message: "Station code already exists"
      });
    }

    // 1. Create station
    const station = await Station.create({
      stationCode: normalizedCode,
      name: name.trim(),
      address: {
        street: street.trim(),
        city: city.trim(),
        state: state.trim(),
        postalCode: postalCode.trim(),
        country: country.trim()
      },
      location: {
        type: "Point",
        coordinates: [longitude, latitude]
      },
      operatingHours,
      isActive: true
    });

    createdStationId = station._id;

    // 2. Automatically create default tariff
    const tariff = await Tariff.create({
      stationId: station._id,
      name: "Default Tariff",

      // Default rates (provisional)
      normalRatePaisePerKWh: 800, // ₹8 per kWh
      peakRatePaisePerKWh: 1000,  // ₹10 per kWh

      peakHours: [],

      idleFeePaisePerMinute: 0,
      idleGracePeriodMinutes: 10,

      platformFeePaise: 2000, // ₹20

      effectiveFrom: new Date(),
      effectiveUntil: null,
      isActive: true
    });

    emitEvent(req, "station:created", {
      stationId: station._id,
    });

    return res.status(201).json({
      success: true,
      message: "Station and default tariff created successfully",
      station,
      tariff
    });

  } catch (error) {

    // If tariff creation fails, remove the newly created station
    if (createdStationId) {
      try {
        await Station.deleteOne({ _id: createdStationId });
      } catch (rollbackError) {
        console.error("Station rollback failed:", rollbackError);
      }
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Station code already exists"
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    console.error("Create station error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create station and default tariff"
    });
  }
};

// Get all active stations (Public)
const getAllStations = async (req, res) => {
  try {
    const stations = await Station.find({
      isActive: true
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: stations.length,
      stations
    });

  } catch (error) {
    console.error("Get stations error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch stations"
    });
  }
};

// Get stations assigned to the logged-in operator or technician
const getMyAssignedStations = async (req, res) => {
  try {
    const userId = req.user.userId;
    const role = req.user.role;

    let staffField;
    let populatePath;

    if (role === "STATION_OPERATOR") {
      staffField = "staff.operators";
      populatePath = "staff.operators";
    } else if (role === "MAINTENANCE_TECHNICIAN") {
      staffField = "staff.technicians";
      populatePath = "staff.technicians";
    } else if (role === "OPERATIONS_MANAGER") {
      staffField = "staff.operationsManager";
      populatePath = "staff.operationsManager";
    } else {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view assigned stations"
      });
    }

    const stations = await Station.find({
      isActive: true,
      [staffField]: userId
    })
      .select(
        "stationCode name image address location operatingHours staff isActive"
      )
      .populate("staff.operators", "name email")
      .populate("staff.technicians", "name email")
      .sort({ createdAt: -1 })
      .lean();

    const stationIds = stations.map((station) => station._id);

    const chargers = await Charger.find({
      stationId: { $in: stationIds },
      isActive: true
    })
      .select("chargerCode connectorType powerKW status stationId")
      .lean();

    const result = stations.map((station) => ({
      ...station,
      chargers: chargers.filter(
        (charger) =>
          charger.stationId.toString() === station._id.toString()
      )
    }));

    return res.status(200).json({
      success: true,
      count: result.length,
      stations: result
    });

  } catch (error) {
    console.error("Get assigned stations error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch assigned stations"
    });
  }
};
// Get station by ID (Public)
const getStationById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid station ID"
      });
    }

    const station = await Station.findOne({
      _id: id,
      isActive: true
    });

    if (!station) {
      return res.status(404).json({
        success: false,
        message: "Station not found"
      });
    }

    return res.status(200).json({
      success: true,
      station
    });

  } catch (error) {
    console.error("Get station error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch station"
    });
  }
};

// Update station details (Admin only)
const updateStation = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      stationCode,
      name,
      address,
      latitude,
      longitude,
      operatingHours,staff
    } = req.body;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid station ID"
      });
    }

    const station = await Station.findById(id);

    if (!station) {
      return res.status(404).json({
        success: false,
        message: "Station not found"
      });
    }

    // Update station code
    if (stationCode !== undefined) {
      if (
        typeof stationCode !== "string" ||
        stationCode.trim().length < 2 ||
        stationCode.trim().length > 20
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid station code"
        });
      }

      const normalizedCode = stationCode.trim().toUpperCase();

      const duplicate = await Station.findOne({
        stationCode: normalizedCode,
        _id: { $ne: id }
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Station code already exists"
        });
      }

      station.stationCode = normalizedCode;
    }

    // Update station name
    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 3 ||
        name.trim().length > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Station name must be between 3 and 100 characters"
        });
      }

      station.name = name.trim();
    }

    // Update address
    if (address !== undefined) {
      if (
        typeof address !== "object" ||
        address === null ||
        Array.isArray(address)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid address"
        });
      }

      const fields = ["street", "city", "state", "postalCode", "country"];

      for (const field of fields) {
        if (
          typeof address[field] !== "string" ||
          !address[field].trim()
        ) {
          return res.status(400).json({
            success: false,
            message: `Valid ${field} is required`
          });
        }
      }

      station.address = {
        street: address.street.trim(),
        city: address.city.trim(),
        state: address.state.trim(),
        postalCode: address.postalCode.trim(),
        country: address.country.trim()
      };
    }

    // Update coordinates
    if (latitude !== undefined || longitude !== undefined) {
      if (
        latitude === undefined ||
        longitude === undefined ||
        typeof latitude !== "number" ||
        typeof longitude !== "number" ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
      ) {
        return res.status(400).json({
          success: false,
          message: "Provide valid latitude and longitude"
        });
      }

      station.location = {
        type: "Point",
        coordinates: [longitude, latitude]
      };
    }

    // Update operating hours
    if (operatingHours !== undefined) {
      station.operatingHours = operatingHours;
    }

    // Update station staff assignments
    if (staff !== undefined) {
      if (
        typeof staff !== "object" ||
        staff === null ||
        Array.isArray(staff)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid staff details"
        });
      }

      const { operators, technicians, operationsManager } = staff;

      // Validate arrays
      if (
        (operators !== undefined && !Array.isArray(operators)) ||
        (technicians !== undefined && !Array.isArray(technicians))
      ) {
        return res.status(400).json({
          success: false,
          message: "Operators and technicians must be arrays"
        });
      }

      const User = require("../models/User");

      // Validate operator assignments
      // Validate operator assignments
if (operators !== undefined) {
  // Validate ObjectId format
  const invalidIds = operators.some(
    (operatorId) =>
      !/^[0-9a-fA-F]{24}$/.test(String(operatorId))
  );

  if (invalidIds) {
    return res.status(400).json({
      success: false,
      message: "One or more operator IDs are invalid"
    });
  }

  // Prevent duplicate operators in the same station
  const uniqueOperators = [...new Set(operators.map(String))];

  if (uniqueOperators.length !== operators.length) {
    return res.status(400).json({
      success: false,
      message: "Duplicate operator IDs are not allowed"
    });
  }

  // Verify operators are approved and active
  const validOperators = await User.countDocuments({
    _id: { $in: operators },
    role: "STATION_OPERATOR",
    accountStatus: "APPROVED",
    isActive: true
  });

  if (validOperators !== operators.length) {
    return res.status(400).json({
      success: false,
      message: "One or more operators are invalid or not approved"
    });
  }

  // IMPORTANT: Check whether an operator belongs to another station
  const alreadyAssignedStation = await Station.findOne({
    _id: { $ne: id },
    isActive: true,
    "staff.operators": { $in: operators }
  }).select("name stationCode");

  if (alreadyAssignedStation) {
    return res.status(409).json({
      success: false,
      message: `One or more selected operators are already assigned to another station (${alreadyAssignedStation.stationCode} - ${alreadyAssignedStation.name})`
    });
  }

  // Assign operators to this station
  station.staff.operators = operators;
}

      // Validate technician assignments
      if (technicians !== undefined) {
        const uniqueTechnicians = [...new Set(technicians.map(String))];

        if (uniqueTechnicians.length !== technicians.length) {
          return res.status(400).json({
            success: false,
            message: "Duplicate technician IDs are not allowed"
          });
        }

        const validTechnicians = await User.countDocuments({
          _id: { $in: technicians },
          role: "MAINTENANCE_TECHNICIAN",
          accountStatus: "APPROVED",
          isActive: true
        });

        if (validTechnicians !== technicians.length) {
          return res.status(400).json({
            success: false,
            message: "One or more technicians are invalid or not approved"
          });
        }

        station.staff.technicians = technicians;
      }

      // Validate operations manager
      if (operationsManager !== undefined) {
        if (operationsManager === null) {
          station.staff.operationsManager = null;
        } else {
          const manager = await User.findOne({
            _id: operationsManager,
            role: "OPERATIONS_MANAGER",
            accountStatus: "APPROVED",
            isActive: true
          });

          if (!manager) {
            return res.status(400).json({
              success: false,
              message: "Invalid or unapproved operations manager"
            });
          }

          station.staff.operationsManager = manager._id;
        }
      }
    }

    await station.save();

    emitEvent(req, "station:updated", {
      stationId: station._id,
      staffUpdated: staff !== undefined,
    });

    return res.status(200).json({
      success: true,
      message: "Station updated successfully",
      station
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Station code already exists"
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    console.error("Update station error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update station"
    });
  }
};

// Deactivate station (Admin only)
const deleteStation = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid station ID"
      });
    }

    const station = await Station.findById(id);

    if (!station) {
      return res.status(404).json({
        success: false,
        message: "Station not found"
      });
    }

    if (!station.isActive) {
      return res.status(400).json({
        success: false,
        message: "Station is already inactive"
      });
    }

    // Check active charging sessions
    const activeSession = await ChargingSession.findOne({
      stationId: id,
      status: "ACTIVE"
    });

    if (activeSession) {
      return res.status(409).json({
        success: false,
        message: "Cannot deactivate station while charging sessions are active"
      });
    }

    // Check upcoming bookings
    const upcomingBooking = await Booking.findOne({
      stationId: id,
      status: { $in: ["CONFIRMED", "CHECKED_IN"] },
      endAt: { $gt: new Date() }
    });

    if (upcomingBooking) {
      return res.status(409).json({
        success: false,
        message: "Station has upcoming or ongoing bookings"
      });
    }

    // Deactivate station
    station.isActive = false;
    await station.save();

    // Deactivate all chargers in this station
    await Charger.updateMany(
      { stationId: id },
      { $set: { isActive: false } }
    );

    emitEvent(req, "station:deactivated", {
      stationId: station._id,
    });

    return res.status(200).json({
      success: true,
      message: "Station deactivated successfully"
    });

  } catch (error) {
    console.error("Deactivate station error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate station"
    });
  }
};

// Get available states and cities for station search
const getStationLocations = async (req, res) => {
  try {
    const { state } = req.query;

    let locations;

    if (state) {
      locations = await Station.distinct("address.city", {
        isActive: true,
        "address.state": state.trim()
      });

      return res.status(200).json({
        success: true,
        cities: locations.sort()
      });
    }

    locations = await Station.distinct("address.state", {
      isActive: true
    });

    return res.status(200).json({
      success: true,
      states: locations.sort()
    });

  } catch (error) {
    console.error("Get station locations error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch locations"
    });
  }
};

// Search active stations by city or state (Public)
// Search active stations by current location or city/state
const searchStations = async (req, res) => {
  try {
    const {
      latitude,
      longitude,
      radius = 10,
      city,
      state,
      connectorType,
      availableOnly = "true"
    } = req.query;

    const hasCoordinates =
      latitude !== undefined || longitude !== undefined;

    // Validate search method
    if (
      hasCoordinates &&
      (latitude === undefined || longitude === undefined)
    ) {
      return res.status(400).json({
        success: false,
        message: "Both latitude and longitude are required"
      });
    }

    if (!hasCoordinates && !state) {
      return res.status(400).json({
        success: false,
        message: "Please select a state or provide your current location"
      });
    }

    // Validate nearby coordinates
    let lat;
    let lng;
    let searchRadius;

    if (hasCoordinates) {
      lat = Number(latitude);
      lng = Number(longitude);
      searchRadius = Number(radius);

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid coordinates"
        });
      }

      if (
        !Number.isFinite(searchRadius) ||
        searchRadius <= 0 ||
        searchRadius > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Radius must be between 1 and 100 km"
        });
      }
    }

    // Normalize and validate connector
    const normalizedConnector = connectorType
      ? connectorType.trim().toUpperCase()
      : null;

    const allowedConnectors = [
      "CCS2",
      "TYPE2",
      "CHADEMO",
      "GB_T"
    ];

    if (
      normalizedConnector &&
      !allowedConnectors.includes(normalizedConnector)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid connector type"
      });
    }

    if (!["true", "false"].includes(availableOnly)) {
      return res.status(400).json({
        success: false,
        message: "availableOnly must be true or false"
      });
    }

    // Build station filters
    const stationFilters = {
      isActive: true
    };

    if (!hasCoordinates) {
      const escapeRegex = (value) =>
        value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      stationFilters["address.state"] = {
        $regex: `^${escapeRegex(state.trim())}$`,
        $options: "i"
      };

      if (city?.trim()) {
        stationFilters["address.city"] = {
          $regex: `^${escapeRegex(city.trim())}$`,
          $options: "i"
        };
      }
    }

    // Build aggregation
    const pipeline = [];

    if (hasCoordinates) {
      pipeline.push({
        $geoNear: {
          near: {
            type: "Point",
            coordinates: [lng, lat]
          },
          distanceField: "distanceMeters",
          maxDistance: searchRadius * 1000,
          spherical: true,
          query: stationFilters
        }
      });
    } else {
      pipeline.push({
        $match: stationFilters
      });
    }

    // Find compatible chargers for each station
    pipeline.push({
      $lookup: {
        from: Charger.collection.name,
        let: {
          stationId: "$_id"
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  {
                    $eq: ["$stationId", "$$stationId"]
                  },
                  {
                    $eq: ["$isActive", true]
                  },
                  ...(normalizedConnector
                    ? [
                        {
                          $eq: [
                            "$connectorType",
                            normalizedConnector
                          ]
                        }
                      ]
                    : []),
                  ...(availableOnly === "true"
                    ? [
                        {
                          $eq: ["$status", "AVAILABLE"]
                        }
                      ]
                    : [])
                ]
              }
            }
          }
        ],
        as: "chargers"
      }
    });

    // Only stations with matching chargers
    pipeline.push({
      $match: {
        "chargers.0": {
          $exists: true
        }
      }
    });

    // Calculate distance for nearby search
    if (hasCoordinates) {
      pipeline.push({
        $addFields: {
          distanceKm: {
            $round: [
              {
                $divide: ["$distanceMeters", 1000]
              },
              2
            ]
          }
        }
      });
    }

    // Return required station and charger details
    const projection = {
      stationCode: 1,
      name: 1,
      address: 1,
      location: 1,
      operatingHours: 1,
      chargers: {
        _id: 1,
        chargerCode: 1,
        connectorType: 1,
        powerKW: 1,
        status: 1
      }
    };

    if (hasCoordinates) {
      projection.distanceKm = 1;
    }

    pipeline.push({
      $project: projection
    });

    const stations = await Station.aggregate(pipeline);

    console.log("Station search:", {
      searchType: hasCoordinates ? "NEARBY" : "CITY_STATE",
      latitude: lat,
      longitude: lng,
      radius: searchRadius,
      city,
      state,
      connectorType: normalizedConnector,
      availableOnly,
      resultCount: stations.length
    });

    return res.status(200).json({
      success: true,
      count: stations.length,
      searchType: hasCoordinates ? "NEARBY" : "CITY_STATE",
      stations
    });

  } catch (error) {
    console.error("Search stations error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to search charging stations"
    });
  }
};


module.exports = {createStation,getAllStations,getMyAssignedStations,getStationById,updateStation,deleteStation,searchStations,getStationLocations};
