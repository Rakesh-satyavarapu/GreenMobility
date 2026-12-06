
const mongoose = require("mongoose");

const chargingSessionSchema = new mongoose.Schema(
  {
    sessionReference: {
      type: String,
      required: true,
      unique: true,
    },

    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      default: null,
    },

    guestCustomerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GuestCustomer",
      default: null,
    },

    chargerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Charger",
      required: true,
    },

    stationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Station",
      required: true,
    },

    tariffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tariff",
      required: true,
    },

    // Generated invoice for this session
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      default: null,
    },

    startedAt: {
      type: Date,
      default: Date.now,
    },

    // Charging completion and physical disconnection are separate
    chargingCompletedAt: {
      type: Date,
      default: null,
    },

    disconnectedAt: {
      type: Date,
      default: null,
    },

    energyConsumedWh: {
      type: Number,
      default: 0,
      min: 0,
    },

    normalEnergyWh: {
      type: Number,
      default: 0,
      min: 0,
    },

    peakEnergyWh: {
      type: Number,
      default: 0,
      min: 0,
    },

    idleFeePaise: {
      type: Number,
      default: 0,
      min: 0,
    },

    durationSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },

    status: {
      type: String,
      enum: ["ACTIVE", "COMPLETED", "INTERRUPTED"],
      default: "ACTIVE",
    },
  },
  { timestamps: true }
);

// Indexes
chargingSessionSchema.index({ userId: 1, startedAt: -1 });
chargingSessionSchema.index({ chargerId: 1, status: 1 });
// One active session per charger
chargingSessionSchema.index(
  { chargerId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: "ACTIVE",
    },
  }
);

// One active session per vehicle
chargingSessionSchema.index(
  { vehicleId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: "ACTIVE",
      vehicleId: { $type: "objectId" },
    },
  }
);

chargingSessionSchema.index({ stationId: 1, status: 1, startedAt: -1 });
chargingSessionSchema.index({ bookingId: 1 });
chargingSessionSchema.index({ invoiceId: 1 });

module.exports = mongoose.model(
  "ChargingSession",
  chargingSessionSchema
);
