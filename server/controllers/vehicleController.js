const Vehicle = require("../models/Vehicle");
const Booking = require("../models/Booking");
const ChargingSession = require("../models/ChargingSession");

// Add a new vehicle
const addVehicle = async (req, res) => {
  try {
    const {vehicleName,registrationNumber,manufacturer,model,batteryCapacityKWh,connectorType} = req.body;

    // Required fields validation
    if (!vehicleName || !registrationNumber || !manufacturer || !model || batteryCapacityKWh === undefined || !connectorType) {
      return res.status(400).json({
        success: false,
        message: "All vehicle fields are required"
      });
    }

    // Validate text fields
    if (typeof vehicleName !== "string" || typeof registrationNumber !== "string" || typeof manufacturer !== "string" || typeof model !== "string" ) {
      return res.status(400).json({
        success: false,
        message: "Vehicle details must be valid text"
      });
    }

    if ( vehicleName.trim().length < 2 || manufacturer.trim().length < 2 || model.trim().length < 1 ) {
      return res.status(400).json({
        success: false,
        message: "Invalid vehicle name, manufacturer or model"
      });
    }

    // Validate battery capacity
    if (typeof batteryCapacityKWh !== "number" || !Number.isFinite(batteryCapacityKWh) || batteryCapacityKWh <= 0 || batteryCapacityKWh > 500 ) {
      return res.status(400).json({
        success: false,
        message: "Battery capacity must be between 0 and 500 kWh"
      });
    }

    // Validate connector type
    const allowedConnectors = ["CCS2","TYPE2","CHADEMO","GB_T" ];

    if (!allowedConnectors.includes(connectorType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid connector type"
      });
    }

    const normalizedRegistration = registrationNumber
      .trim()
      .toUpperCase();

    // Check duplicate registration number
    const existingVehicle = await Vehicle.findOne({
      registrationNumber: normalizedRegistration
    });

    if (existingVehicle) {
      return res.status(409).json({
        success: false,
        message: "Vehicle registration number already exists"
      });
    }

    // Create vehicle
    const vehicle = await Vehicle.create({
      ownerId: req.user.userId,
      vehicleName: vehicleName.trim(),
      registrationNumber: normalizedRegistration,
      manufacturer: manufacturer.trim(),
      model: model.trim(),
      batteryCapacityKWh,
      connectorType
    });

    return res.status(201).json({
      success: true,
      message: "Vehicle registered successfully",
      vehicle
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Vehicle registration number already exists"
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
      message: "Failed to register vehicle",
      error: error.message
    });
  }
};


// Get all vehicles of logged-in user
const getMyVehicles = async (req, res) => {
  try {
    const vehicles = await Vehicle.find({
      ownerId: req.user.userId
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: vehicles.length,
      vehicles
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch vehicles",
      error: error.message
    });
  }
};


// Get a particular vehicle
const getVehicleById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vehicle ID"
      });
    }

    let vehicle;

    // Admin can access any vehicle
    if (req.user.role === "ADMIN") {
      vehicle = await Vehicle.findById(id);
    } 
    // EV Owner can access only their own vehicle
    else {
      vehicle = await Vehicle.findOne({
        _id: id,
        ownerId: req.user.userId
      });
    }

    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found"
      });
    }

    return res.status(200).json({
      success: true,
      vehicle
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch vehicle",
      error: error.message
    });
  }
};

// Update vehicle details
const updateVehicle = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      vehicleName,
      registrationNumber,
      manufacturer,
      model,
      batteryCapacityKWh,
      connectorType
    } = req.body;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vehicle ID"
      });
    }

    const vehicle = await Vehicle.findOne({
      _id: id,
      ownerId: req.user.userId
    });

    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found"
      });
    }

    // Validate vehicle name
    if (vehicleName !== undefined) {
      if (
        typeof vehicleName !== "string" ||
        vehicleName.trim().length < 2 ||
        vehicleName.trim().length > 50
      ) {
        return res.status(400).json({
          success: false,
          message: "Vehicle name must be between 2 and 50 characters"
        });
      }

      vehicle.vehicleName = vehicleName.trim();
    }

    // Validate registration number
    if (registrationNumber !== undefined) {
      if (
        typeof registrationNumber !== "string" ||
        registrationNumber.trim().length < 3 ||
        registrationNumber.trim().length > 20
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid registration number"
        });
      }

      const normalizedRegistration = registrationNumber
        .trim()
        .toUpperCase();

      const duplicate = await Vehicle.findOne({
        registrationNumber: normalizedRegistration,
        _id: { $ne: id }
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Registration number already exists"
        });
      }

      vehicle.registrationNumber = normalizedRegistration;
    }

    // Validate manufacturer
    if (manufacturer !== undefined) {
      if (
        typeof manufacturer !== "string" ||
        manufacturer.trim().length < 2 ||
        manufacturer.trim().length > 50
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid manufacturer name"
        });
      }

      vehicle.manufacturer = manufacturer.trim();
    }

    // Validate model
    if (model !== undefined) {
      if (
        typeof model !== "string" ||
        model.trim().length < 1 ||
        model.trim().length > 50
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid vehicle model"
        });
      }

      vehicle.model = model.trim();
    }

    // Validate battery capacity
    if (batteryCapacityKWh !== undefined) {
      if (
        typeof batteryCapacityKWh !== "number" ||
        !Number.isFinite(batteryCapacityKWh) ||
        batteryCapacityKWh <= 0 ||
        batteryCapacityKWh > 500
      ) {
        return res.status(400).json({
          success: false,
          message: "Battery capacity must be between 0 and 500 kWh"
        });
      }

      vehicle.batteryCapacityKWh = batteryCapacityKWh;
    }

    // Validate connector type
    if (connectorType !== undefined) {
      const allowedConnectors = [
        "CCS2",
        "TYPE2",
        "CHADEMO",
        "GB_T"
      ];

      if (!allowedConnectors.includes(connectorType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid connector type"
        });
      }

      vehicle.connectorType = connectorType;
    }

    await vehicle.save();

    return res.status(200).json({
      success: true,
      message: "Vehicle updated successfully",
      vehicle
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Registration number already exists"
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
      message: "Failed to update vehicle",
      error: error.message
    });
  }
};


// Delete vehicle
const deleteVehicle = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vehicle ID"
      });
    }

    let vehicle;

    // Admin can access any vehicle
    if (req.user.role === "ADMIN") {
    vehicle = await Vehicle.findById(id);
    } 
    // EV Owner can access only their own vehicle
    else {
    vehicle = await Vehicle.findOne({
        _id: id,
        ownerId: req.user.userId
    });
    }

    if (!vehicle) {
    return res.status(404).json({
        success: false,
        message: "Vehicle not found"
    });
    }

    // Prevent deletion when an active booking exists
    const activeBooking = await Booking.findOne({
      vehicleId: id,
      status: { $in: ["CONFIRMED", "CHECKED_IN"] },
      endAt: { $gt: new Date() }
    });

    if (activeBooking) {
      return res.status(409).json({
        success: false,
        message: "Vehicle cannot be deleted while it has an active booking"
      });
    }

    // Prevent deletion during active charging
    const activeSession = await ChargingSession.findOne({
      vehicleId: id,
      status: "ACTIVE"
    });

    if (activeSession) {
      return res.status(409).json({
        success: false,
        message: "Vehicle cannot be deleted during an active charging session"
      });
    }

    await Vehicle.deleteOne({ _id: id });

    return res.status(200).json({
      success: true,
      message: "Vehicle deleted successfully"
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to delete vehicle",
      error: error.message
    });
  }
};

module.exports = {addVehicle,getMyVehicles,getVehicleById,updateVehicle,deleteVehicle};