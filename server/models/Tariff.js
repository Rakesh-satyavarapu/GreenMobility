const mongoose = require("mongoose");

const tariffSchema = new mongoose.Schema(
  {
    stationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Station",
      required: true,
    },

    name: {
      type: String,
      required: true,
    },

    normalRatePaisePerKWh: {
      type: Number,
      required: true,
      min: 0,
    },

    peakRatePaisePerKWh: {
      type: Number,
      required: true,
      min: 0,
    },

    peakHours: [
      {
        startTime: { type: String, required: true },
        endTime: { type: String, required: true },
      },
    ],

    idleFeePaisePerMinute: {
      type: Number,
      default: 0,
      min: 0,
    },

    idleGracePeriodMinutes: {
      type: Number,
      default: 10,
      min: 0,
    },

    platformFeePaise: {
      type: Number,
      default: 2000, // ₹20 (provisional)
      min: 0,
    },

    effectiveFrom: {
      type: Date,
      required: true,
    },

    effectiveUntil: Date,

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

tariffSchema.index({ stationId: 1, isActive: 1 });

module.exports = mongoose.model("Tariff", tariffSchema);
