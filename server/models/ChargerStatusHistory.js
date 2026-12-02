const mongoose = require("mongoose");

const chargerStatusHistorySchema = new mongoose.Schema(
  {
    chargerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Charger",
      required: true,
    },

    previousStatus: {
      type: String,
      enum: [
        "AVAILABLE",
        "RESERVED",
        "CHARGING",
        "FAULTY",
        "UNDER_MAINTENANCE",
        "INACTIVE"
      ],
      default: null
    },

    newStatus: {
      type: String,
      enum: [
        "AVAILABLE",
        "RESERVED",
        "CHARGING",
        "FAULTY",
        "UNDER_MAINTENANCE",
        "INACTIVE"
      ],
      required: true
    },

    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reason: String,

    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

chargerStatusHistorySchema.index({ chargerId: 1, changedAt: -1 });

module.exports = mongoose.model(
  "ChargerStatusHistory",
  chargerStatusHistorySchema
);
