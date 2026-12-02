const mongoose = require("mongoose");

const vehicleSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    vehicleName: {
      type: String,
      required: true,
      trim: true,
    },

    registrationNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },

    manufacturer: String,
    model: String,

    batteryCapacityKWh: {
      type: Number,
      required: true,
      min: 0,
    },

    connectorType: {
      type: String,
      required: true,
      enum: ["CCS2", "TYPE2", "CHADEMO", "GB_T"],
    },
  },
  { timestamps: true }
);

vehicleSchema.index(
  { registrationNumber: 1 },
  { unique: true }
);

vehicleSchema.index({ ownerId: 1 });

module.exports = mongoose.model("Vehicle", vehicleSchema);
