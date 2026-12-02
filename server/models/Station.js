const mongoose = require("mongoose");

const stationSchema = new mongoose.Schema(
  {
    stationCode: {
      type: String,
      required: [true, "Station code is required"],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 20,
    },

    name: {
      type: String,
      required: [true, "Station name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    image: {
      type: String,
      default: ""
    },
    
    address: {
      street: {
        type: String,
        trim: true,
      },

      city: {
        type: String,
        required: [true, "City is required"],
        trim: true,
      },

      state: {
        type: String,
        required: [true, "State is required"],
        trim: true,
      },

      postalCode: {
        type: String,
        trim: true,
      },

      country: {
        type: String,
        default: "India",
        trim: true,
      },
    },

    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },

      coordinates: {
        type: [Number],
        required: [true, "Station coordinates are required"],
        validate: {
          validator: function (coordinates) {
            return (
              coordinates.length === 2 &&
              coordinates[0] >= -180 &&
              coordinates[0] <= 180 &&
              coordinates[1] >= -90 &&
              coordinates[1] <= 90
            );
          },
          message: "Coordinates must be [longitude, latitude]",
        },
      },
    },

    operatingHours: {
      openTime: {
        type: String,
        default: "00:00",
      },

      closeTime: {
        type: String,
        default: "23:59",
      },

      is24Hours: {
        type: Boolean,
        default: true,
      },
    },

    staff: {
      operators: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      ],

      technicians: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      ],

      operationsManager: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Nearby station search
stationSchema.index({ location: "2dsphere" });

// Search stations by city
stationSchema.index({ "address.city": 1 });

module.exports = mongoose.model("Station", stationSchema);
