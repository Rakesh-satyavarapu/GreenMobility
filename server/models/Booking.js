const mongoose = require("mongoose");
const crypto = require("crypto");

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: {
      type: String,
      unique: true,
      default: () =>
        "EVB-" + crypto.randomBytes(5).toString("hex").toUpperCase(),
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
    },

    stationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Station",
      required: true,
    },

    chargerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Charger",
      required: true,
    },

    tariffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tariff",
      required: true,
    },

    startAt: {
      type: Date,
      required: true,
      validate: {
        validator: function (value) {
          return (
            !this.isNew &&
            !this.isModified("startAt")
          ) || value > new Date();
        },
        message: "Booking start time must be in the future",
      },
    },

    endAt: {
      type: Date,
      required: true,
      validate: {
        validator: function (value) {
          return value > this.startAt;
        },
        message: "Booking end time must be after start time",
      },
    },

    // Booking status
    status: {
      type: String,
      enum: [
        "PENDING_PAYMENT",
        "CONFIRMED",
        "CHECKED_IN",
        "COMPLETED",
        "CANCELLED",
        "NO_SHOW",
      ],
      default: "PENDING_PAYMENT",
    },

    // Security deposit
    securityDepositPaise: {
      type: Number,
      required: true,
      default: 20000, // ₹200
      min: 0,
    },

    depositStatus: {
      type: String,
      enum: [
        "PENDING",
        "PAID",
        "PARTIALLY_REFUNDED",
        "REFUNDED",
        "ADJUSTED",
        "FORFEITED",
      ],
      default: "PENDING",
    },

    depositRefundPaise: {
      type: Number,
      default: 0,
      min: 0,
    },

    cancellationFeePaise: {
      type: Number,
      default: 2000,
      min: 0,
    },

    depositPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      default: null,
    },
    paymentExpiresAt: {
      type: Date,
      default: null,
    },
    // Booking timestamps
    cancelledAt: Date,
    cancellationReason: String,
    checkedInAt: Date,
    releasedAt: Date,
  },
  { timestamps: true }
);

// Indexes
bookingSchema.index({ userId: 1, status: 1, startAt: 1 });
bookingSchema.index({ chargerId: 1, startAt: 1, endAt: 1 });
bookingSchema.index({ status: 1, paymentExpiresAt: 1 });

module.exports = mongoose.model("Booking", bookingSchema);


// const mongoose = require("mongoose");
// const crypto = require("crypto");

// const bookingSchema = new mongoose.Schema(
//   {
//     bookingReference: {
//       type: String,
//       unique: true,
//       default: () => "EVB-" + crypto.randomBytes(5).toString("hex").toUpperCase(),
//     },

//     userId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "User",
//       required: true,
//     },

//     vehicleId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Vehicle",
//       required: true,
//     },

//     stationId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Station",
//       required: true,
//     },

//     chargerId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Charger",
//       required: true,
//     },

//     tariffId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Tariff",
//       required: true,
//     },

//     startAt: {
//       type: Date,
//       required: true,
//     },

//     endAt: {
//       type: Date,
//       required: true,
//       validate: {
//         validator: function (value) {
//           return value > this.startAt;
//         },
//         message: "Booking end time must be after start time",
//       },
//     },

//     status: {
//       type: String,
//       enum: [
//         "CONFIRMED",
//         "CHECKED_IN",
//         "COMPLETED",
//         "CANCELLED",
//         "NO_SHOW",
//       ],
//       default: "CONFIRMED",
//     },

//     cancelledAt: Date,
//     cancellationReason: String,
//     checkedInAt: Date,
//     releasedAt: Date,
//   },
//   { timestamps: true }
// );

// bookingSchema.index({ userId: 1, status: 1, startAt: 1 });
// bookingSchema.index({ chargerId: 1, startAt: 1, endAt: 1 });

// module.exports = mongoose.model("Booking", bookingSchema);
