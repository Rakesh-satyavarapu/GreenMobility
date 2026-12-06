const mongoose = require("mongoose");

const maintenanceTicketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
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

    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    assignedTechnician: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    title: {
      type: String,
      required: true,
    },

    description: {
      type: String,
      required: true,
    },

    priority: {
      type: String,
      enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
      default: "MEDIUM",
    },

    status: {
      type: String,
      enum: ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"],
      default: "OPEN",
    },

    reportedAt: {
      type: Date,
      default: Date.now,
    },

    resolvedAt: Date,

    resolutionNotes: String,
  },
  { timestamps: true }
);

maintenanceTicketSchema.index({ chargerId: 1, status: 1 });
maintenanceTicketSchema.index({ assignedTechnician: 1, status: 1 });

maintenanceTicketSchema.index(
  { chargerId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: {
        $in: ["OPEN", "IN_PROGRESS", "RESOLVED"],
      },
    },
  }
);

module.exports = mongoose.model(
  "MaintenanceTicket",
  maintenanceTicketSchema
);
