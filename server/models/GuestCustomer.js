
const mongoose = require("mongoose");

const guestCustomerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
      match: [/^[0-9]{10}$/, "Phone number must contain 10 digits"],
    },

    // Guest vehicle details
    vehicleName: {
      type: String,
      required: true,
      trim: true,
    },

    registrationNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },

    manufacturer: {
      type: String,
      trim: true,
      default: "",
    },

    model: {
      type: String,
      trim: true,
      default: "",
    },

    connectorType: {
      type: String,
      required: true,
      enum: ["CCS2", "TYPE2", "CHADEMO", "GB_T"],
    },

    batteryCapacityKWh: {
      type: Number,
      min: 0,
      default: null,
    },

    stationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Station",
      required: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

guestCustomerSchema.index({ stationId: 1, phone: 1 });
guestCustomerSchema.index({ createdBy: 1, createdAt: -1 });

module.exports = mongoose.model("GuestCustomer", guestCustomerSchema);
