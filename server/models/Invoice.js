
const mongoose = require("mongoose");

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
    },

    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ChargingSession",
      required: true,
      unique: true,
    },

    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },

    stationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Station",
      required: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    guestCustomerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GuestCustomer",
      default: null,
    },

    // Original security deposit payment
    depositPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      default: null,
    },

    // Charging details
    energyConsumedWh: {
      type: Number,
      required: true,
      min: 0,
    },

    energyChargePaise: {
      type: Number,
      required: true,
      min: 0,
    },

    idleFeePaise: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Platform revenue
    platformFeePaise: {
      type: Number,
      default: 0,
      min: 0,
    },

    taxPaise: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Total charging bill before deposit adjustment
    totalAmountPaise: {
      type: Number,
      required: true,
      min: 0,
    },

    // Amount of original deposit applied to invoice
    securityDepositAppliedPaise: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Amount customer still needs to pay
    amountDuePaise: {
      type: Number,
      required: true,
      min: 0,
    },

    // Total amount collected against this invoice
    amountPaidPaise: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Unused deposit to be returned to customer
    depositRefundPaise: {
      type: Number,
      default: 0,
      min: 0,
    },

    depositRefundStatus: {
      type: String,
      enum: [
        "NOT_REQUIRED",
        "PENDING",
        "PROCESSING",
        "COMPLETED",
        "FAILED",
      ],
      default: "NOT_REQUIRED",
    },

    // Deposit refund transaction
    depositRefundPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      default: null,
    },

    // Original single-payment reference (backward compatibility)
    chargingPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      default: null,
    },

    // Supports multiple invoice payment transactions
    chargingPaymentIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Payment",
      },
    ],

    status: {
      type: String,
      enum: [
        "GENERATED",
        "UNPAID",
        "PAID",
        "VOID",
      ],
      default: "GENERATED",
    },

    issuedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Indexes
invoiceSchema.index({ userId: 1, issuedAt: -1 });
invoiceSchema.index({ stationId: 1, issuedAt: -1 });
invoiceSchema.index({ bookingId: 1 });
invoiceSchema.index({ status: 1, issuedAt: -1 });
invoiceSchema.index({ guestCustomerId: 1, issuedAt: -1 });
module.exports = mongoose.model("Invoice", invoiceSchema);


// const mongoose = require("mongoose");

// const invoiceSchema = new mongoose.Schema(
//   {
//     invoiceNumber: {
//       type: String,
//       required: true,
//       unique: true,
//     },

//     sessionId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "ChargingSession",
//       required: true,
//       unique: true,
//     },

//     userId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "User",
//       required: true,
//     },

//     energyConsumedWh: {
//       type: Number,
//       required: true,
//       min: 0,
//     },

//     energyChargePaise: {
//       type: Number,
//       required: true,
//       min: 0,
//     },

//     idleFeePaise: {
//       type: Number,
//       default: 0,
//       min: 0,
//     },

//     // Platform revenue
//     platformFeePaise: {
//       type: Number,
//       default: 0,
//       min: 0,
//     },

//     taxPaise: {
//       type: Number,
//       default: 0,
//       min: 0,
//     },

//     // Complete charging bill before deposit adjustment
//     totalAmountPaise: {
//       type: Number,
//       required: true,
//       min: 0,
//     },

//     // Security deposit adjusted against the bill
//     securityDepositAppliedPaise: {
//       type: Number,
//       default: 0,
//       min: 0,
//     },

//     // Remaining amount customer must pay
//     amountDuePaise: {
//       type: Number,
//       required: true,
//       min: 0,
//     },

//     amountPaidPaise: {
//       type: Number,
//       default: 0,
//       min: 0,
//     },

//     // Unused deposit to be refunded
//     depositRefundPaise: {
//       type: Number,
//       default: 0,
//       min: 0,
//     },
//     // Status of unused deposit refund
//     depositRefundStatus: {
//       type: String,
//       enum: ["NOT_REQUIRED", "PENDING", "COMPLETED", "FAILED"],
//       default: "NOT_REQUIRED",
//     },

//     // Link to the refund transaction
//     depositRefundPaymentId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Payment",
//       default: null,
//     },

//     // Link to the charging bill payment
//     chargingPaymentId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Payment",
//       default: null,
//     },

//     status: {
//       type: String,
//       enum: ["GENERATED", "PAID", "UNPAID", "VOID"],
//       default: "GENERATED",
//     },

//     issuedAt: {
//       type: Date,
//       default: Date.now,
//     },
//   },
//   { timestamps: true }
// );

// // Indexes
// invoiceSchema.index({ userId: 1, issuedAt: -1 });

// module.exports = mongoose.model("Invoice", invoiceSchema);



// const mongoose = require("mongoose");

// const invoiceSchema = new mongoose.Schema(
//   {
//     invoiceNumber: {
//       type: String,
//       required: true,
//       unique: true,
//     },

//     sessionId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "ChargingSession",
//       required: true,
//       unique: true,
//     },

//     userId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "User",
//       required: true,
//     },

//     energyConsumedWh: {
//       type: Number,
//       required: true,
//       min: 0,
//     },

//     energyChargePaise: {
//       type: Number,
//       required: true,
//       min: 0,
//     },

//     idleFeePaise: {
//       type: Number,
//       default: 0,
//       min: 0,
//     },

//     taxPaise: {
//       type: Number,
//       default: 0,
//       min: 0,
//     },

//     totalAmountPaise: {
//       type: Number,
//       required: true,
//       min: 0,
//     },

//     status: {
//       type: String,
//       enum: ["GENERATED", "PAID", "UNPAID", "VOID"],
//       default: "GENERATED",
//     },

//     issuedAt: {
//       type: Date,
//       default: Date.now,
//     },
//   },
//   { timestamps: true }
// );

// invoiceSchema.index({ userId: 1, issuedAt: -1 });

// module.exports = mongoose.model("Invoice", invoiceSchema);
