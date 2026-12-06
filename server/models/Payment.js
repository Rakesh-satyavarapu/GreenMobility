
const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    // Related invoice, booking and original payment
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      default: null,
    },

    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },

    parentPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      default: null,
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

    stationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Station",
      default: null,
    },

    amountPaise: {
      type: Number,
      required: true,
      min: 1,
    },

    paymentType: {
      type: String,
      enum: [
        "SECURITY_DEPOSIT",
        "CHARGING_BILL",
        "REFUND",
      ],
      required: true,
    },

    // RAZORPAY means processed through Razorpay.
    // UPI means an externally collected UPI transaction.
    paymentMethod: {
      type: String,
      enum: [
        "RAZORPAY",
        "CASH",
        "UPI",
        "CARD",
        "NET_BANKING",
        "WALLET",
        "MOCK",
      ],
      default: "MOCK",
    },

    // Actual method used inside Razorpay, if available.
    gatewayMethod: {
      type: String,
      enum: [
        "UPI",
        "CARD",
        "NETBANKING",
        "WALLET",
        "EMI",
        null,
      ],
      default: null,
    },

    // Razorpay references
    razorpayOrderId: {
      type: String,
      default: null,
    },

    razorpayPaymentId: {
      type: String,
      default: null,
    },

    razorpayRefundId: {
      type: String,
      default: null,
    },

    // Internal or external transaction reference
    transactionReference: {
      type: String,
      unique: true,
      sparse: true,
    },

    externalReference: {
      type: String,
      default: null,
    },

    // Operator who recorded an offline transaction
    collectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Transaction state
    status: {
      type: String,
      enum: [
        "PENDING",
        "SUCCESS",
        "FAILED",
        "REFUNDED",
      ],
      default: "PENDING",
    },

    // Separate refund settlement tracking
    settlementStatus: {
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

    refundReason: {
      type: String,
      default: null,
    },

    refundReference: {
      type: String,
      default: null,
    },

    paidAt: {
      type: Date,
      default: null,
    },

    settledAt: {
      type: Date,
      default: null,
    },

    failureReason: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

// Query indexes
paymentSchema.index({ invoiceId: 1, createdAt: -1 });
paymentSchema.index({ bookingId: 1, createdAt: -1 });
paymentSchema.index({ userId: 1, createdAt: -1 });
paymentSchema.index({ stationId: 1, createdAt: -1 });
paymentSchema.index({ collectedBy: 1, createdAt: -1 });
paymentSchema.index({ parentPaymentId: 1 });
paymentSchema.index({ razorpayOrderId: 1 });
paymentSchema.index({ razorpayPaymentId: 1 });
paymentSchema.index({ razorpayRefundId: 1 });
paymentSchema.index({ guestCustomerId: 1, createdAt: -1 });

module.exports = mongoose.model("Payment", paymentSchema);


// const mongoose = require("mongoose");

// const paymentSchema = new mongoose.Schema(
//   {
//     // Invoice is optional for booking deposits
//     invoiceId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Invoice",
//       default: null,
//     },

//     // Booking is used for security deposit transactions
//     bookingId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Booking",
//       default: null,
//     },

//     // For linking a refund to its original payment
//     parentPaymentId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Payment",
//       default: null,
//     },

//     userId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "User",
//       required: true,
//     },

//     amountPaise: {
//       type: Number,
//       required: true,
//       min: 1,
//     },

//     // Transaction purpose
//     paymentType: {
//       type: String,
//       enum: [
//         "SECURITY_DEPOSIT",
//         "CHARGING_BILL",
//         "REFUND",
//       ],
//       required: true,
//     },

//     paymentMethod: {
//       type: String,
//       enum: [
//         "UPI",
//         "CARD",
//         "NET_BANKING",
//         "WALLET",
//         "MOCK",
//       ],
//       default: "MOCK",
//     },

//     transactionReference: {
//       type: String,
//       unique: true,
//       sparse: true,
//     },
//     razorpayOrderId: {
//       type: String,
//       default: null
//     },

//     status: {
//       type: String,
//       enum: [
//         "PENDING",
//         "SUCCESS",
//         "FAILED",
//         "REFUNDED",
//       ],
//       default: "PENDING",
//     },

//     paidAt: Date,
//   },
//   { timestamps: true }
// );

// // Indexes
// paymentSchema.index({ invoiceId: 1, createdAt: -1 });
// paymentSchema.index({ bookingId: 1, createdAt: -1 });
// paymentSchema.index({ userId: 1, createdAt: -1 });

// module.exports = mongoose.model("Payment", paymentSchema);



// const mongoose = require("mongoose");

// const paymentSchema = new mongoose.Schema(
//   {
//     invoiceId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Invoice",
//       required: true,
//     },

//     userId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "User",
//       required: true,
//     },

//     amountPaise: {
//       type: Number,
//       required: true,
//       min: 0,
//     },

//     paymentMethod: {
//       type: String,
//       enum: ["UPI", "CARD", "NET_BANKING", "WALLET", "MOCK"],
//       default: "MOCK",
//     },

//     transactionReference: {
//       type: String,
//       unique: true,
//       sparse: true,
//     },

//     status: {
//       type: String,
//       enum: ["PENDING", "SUCCESS", "FAILED", "REFUNDED"],
//       default: "PENDING",
//     },

//     paidAt: Date,
//   },
//   { timestamps: true }
// );

// paymentSchema.index({ invoiceId: 1, createdAt: -1 });

// module.exports = mongoose.model("Payment", paymentSchema);
