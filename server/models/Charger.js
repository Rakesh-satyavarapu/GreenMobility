const mongoose = require("mongoose");

const chargerSchema = new mongoose.Schema(
  {
    chargerCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },

    stationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Station",
      required: true,
    },

    connectorType: {
      type: String,
      required: true,
      enum: ["CCS2", "TYPE2", "CHADEMO", "GB_T"],
    },

    powerKW: {
      type: Number,
      required: true,
      min: 0,
    },

    status: {
      type: String,
      enum: [
        "AVAILABLE",
        "RESERVED",
        "CHARGING",
        "FAULTY",
        "UNDER_MAINTENANCE",
        "INACTIVE",
      ],
      default: "AVAILABLE",
    },

    lastStatusChangedAt: {
      type: Date,
      default: Date.now,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
    bookingVersion: {
      type: Number,
      default: 0
    },
  },
  { timestamps: true }
);

chargerSchema.index({ stationId: 1, status: 1 });
chargerSchema.index({ connectorType: 1, status: 1, isActive: 1 });

module.exports = mongoose.model("Charger", chargerSchema);
