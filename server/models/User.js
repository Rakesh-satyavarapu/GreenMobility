const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please enter a valid email address",
      ],
    },

    phone: {
      type: String,
      trim: true,
      match: [
        /^[0-9]{10}$/,
        "Phone number must contain 10 digits",
      ],
      unique: [true, "Phone number already exists"],
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 8,
      select: false,
    },

    role: {
      type: String,
      enum: [
        "ADMIN",
        "EV_OWNER",
        "STATION_OPERATOR",
        "MAINTENANCE_TECHNICIAN",
        "OPERATIONS_MANAGER",
      ],
      default: "EV_OWNER",
      required: true,
    },

    accountStatus: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"],
      default: "APPROVED",
      required: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    // Additional details only for technicians and managers
    professionalDetails: {
      qualification: {
        type: String,
        trim: true,
        default: "",
      },

      specialization: {
        type: String,
        trim: true,
        default: "",
      },

      experienceYears: {
        type: Number,
        min: 0,
        default: 0,
      },

      certifications: [{
        type: String,
        trim: true,
      }],

      address: {
        type: String,
        trim: true,
        default: "",
      },
    },

    bookingVersion: {
      type: Number,
      default: 0,
      min: 0,
    },

  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("User", userSchema);
