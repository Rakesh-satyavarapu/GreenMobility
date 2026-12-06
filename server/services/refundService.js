const Payment = require("../models/Payment");
const Booking = require("../models/Booking");
const Invoice = require("../models/Invoice");
const Razorpay = require("razorpay");

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const isDevelopment = () => process.env.NODE_ENV !== "production";

// Update booking and invoice only after the refund is confirmed processed.
const updateRefundCompletion = async (refund) => {
  if (refund.status !== "REFUNDED") return;

  if (refund.bookingId) {
    const originalDeposit = await Payment.findById(
      refund.parentPaymentId
    );

    if (originalDeposit) {
      const booking = await Booking.findById(refund.bookingId);

      if (booking) {
        const totalDeposit = originalDeposit.amountPaise || 0;
        const alreadyApplied = booking.depositRefundPaise || 0;

        // Store the total refunded amount, not an accumulated duplicate.
        const totalRefunded = Math.max(
          alreadyApplied,
          refund.amountPaise
        );

        await Booking.updateOne(
          { _id: booking._id },
          {
            $set: {
              depositRefundPaise: totalRefunded,
              depositStatus:
                totalRefunded >= totalDeposit
                  ? "REFUNDED"
                  : "PARTIALLY_REFUNDED",
            },
          }
        );
      }
    }
  }

  if (refund.invoiceId) {
    await Invoice.updateOne(
      { _id: refund.invoiceId },
      {
        $set: {
          depositRefundPaymentId: refund._id,
          depositRefundStatus: "COMPLETED",
        },
      }
    );
  }
};

// Create exactly one refund transaction for an original deposit.
// transactionReference is unique in the Payment schema.
const createRefundRecord = async ({
  originalDeposit,
  booking,
  invoice,
  amountPaise,
  reason,
}) => {
  const existingRefund = await Payment.findOne({
    parentPaymentId: originalDeposit._id,
    paymentType: "REFUND",
  });

  if (existingRefund) {
    return {
      refund: existingRefund,
      created: false,
    };
  }

  const transactionReference =
    `AUTO-REFUND-${originalDeposit._id}`;

  try {
    const refund = await Payment.create({
      invoiceId: invoice?._id || null,
      bookingId: booking?._id || originalDeposit.bookingId,
      parentPaymentId: originalDeposit._id,
      userId: originalDeposit.userId,
      stationId:
        invoice?.stationId ||
        booking?.stationId ||
        originalDeposit.stationId,
      amountPaise,
      paymentType: "REFUND",
      paymentMethod:
        originalDeposit.paymentMethod ,
      status: "PENDING",
      settlementStatus: "PROCESSING",
      refundReason: reason,
      transactionReference,
    });

    return {
      refund,
      created: true,
    };
  } catch (error) {
    // Another request may have created the refund first.
    if (error.code === 11000) {
      const existingRefund = await Payment.findOne({
        parentPaymentId: originalDeposit._id,
        paymentType: "REFUND",
      });

      if (existingRefund) {
        return {
          refund: existingRefund,
          created: false,
        };
      }
    }

    throw error;
  }
};

// Send a newly created refund to Razorpay or simulate a development MOCK refund.
const executeRefund = async ({
  originalDeposit,
  booking,
  invoice,
  amountPaise,
  reason,
  gatewayReason,
}) => {
  if (amountPaise <= 0) {
    return {
      success: true,
      skipped: true,
      message: "No refund amount is due",
    };
  }

  if (originalDeposit.status !== "SUCCESS") {
    return {
      success: false,
      skipped: true,
      message: "Original deposit was not successfully paid",
    };
  }

  const { refund, created } = await createRefundRecord({
    originalDeposit,
    booking,
    invoice,
    amountPaise,
    reason,
  });

  // Never issue another gateway request for an existing refund record.
  if (!created) {
    await updateRefundCompletion(refund);

    return {
      success: true,
      alreadyExists: true,
      refund,
    };
  }

  // Development MOCK payments are simulated, not sent to Razorpay.
  if (originalDeposit.paymentMethod === "MOCK") {
    if (!isDevelopment()) {
      refund.status = "FAILED";
      refund.settlementStatus = "FAILED";
      refund.failureReason =
        "Mock deposit refunds are disabled in production";

      await refund.save();

      return {
        success: false,
        refund,
        message: refund.failureReason,
      };
    }

    refund.status = "REFUNDED";
    refund.settlementStatus = "COMPLETED";
    refund.paidAt = new Date();
    refund.settledAt = new Date();

    await refund.save();
    await updateRefundCompletion(refund);

    return {
      success: true,
      simulated: true,
      refund,
    };
  }

  // Only real Razorpay deposits can be refunded through Razorpay.
  if (
    originalDeposit.paymentMethod !== "RAZORPAY" ||
    !originalDeposit.razorpayPaymentId
  ) {
    refund.status = "FAILED";
    refund.settlementStatus = "FAILED";
    refund.failureReason =
      "Original payment is not eligible for automatic Razorpay refund";

    await refund.save();

    return {
      success: false,
      refund,
      message: refund.failureReason,
    };
  }

  // The refund record is already persisted before calling the gateway.
  // If this request times out, we do NOT create another refund request.
  try {
    const gatewayRefund = await razorpay.payments.refund(
      originalDeposit.razorpayPaymentId,
      {
        amount: amountPaise,
        notes: {
          refundPaymentId: refund._id.toString(),
          bookingId: booking?._id?.toString() || "",
          invoiceId: invoice?._id?.toString() || "",
          reason: gatewayReason || reason,
        },
      }
    );

    refund.razorpayRefundId = gatewayRefund.id;
    refund.refundReference = gatewayRefund.id;

    if (gatewayRefund.status === "processed") {
      refund.status = "REFUNDED";
      refund.settlementStatus = "COMPLETED";
      refund.settledAt = new Date();
    } else if (gatewayRefund.status === "failed") {
      refund.status = "FAILED";
      refund.settlementStatus = "FAILED";
      refund.failureReason = "Razorpay reported refund failure";
    } else {
      refund.status = "PENDING";
      refund.settlementStatus = "PROCESSING";
    }

    await refund.save();
    await updateRefundCompletion(refund);

    if (invoice) {
      await Invoice.updateOne(
        { _id: invoice._id },
        {
          $set: {
            depositRefundPaymentId: refund._id,
            depositRefundStatus:
              gatewayRefund.status === "processed"
                ? "COMPLETED"
                : gatewayRefund.status === "failed"
                ? "FAILED"
                : "PROCESSING",
          },
        }
      );
    }

    return {
      success: gatewayRefund.status !== "failed",
      refund,
    };
  } catch (error) {
    // A network error does not prove Razorpay rejected the request.
    // Keep the record processing and reconcile it before any retry.
    refund.failureReason = error.message;
    refund.status = "PENDING";
    refund.settlementStatus = "PROCESSING";

    await refund.save();

    if (invoice) {
      await Invoice.updateOne(
        { _id: invoice._id },
        {
          $set: {
            depositRefundPaymentId: refund._id,
            depositRefundStatus: "PROCESSING",
          },
        }
      );
    }

    console.error(
      `Refund ${refund._id} requires Razorpay reconciliation:`,
      error.message
    );

    return {
      success: false,
      pendingReconciliation: true,
      refund,
    };
  }
};

// Cancellation and no-show share the same refund calculation.
const processBookingDepositRefund = async ({
  bookingId,
  reason,
}) => {
  const booking = await Booking.findById(bookingId);

  if (!booking) {
    throw new Error("BOOKING_NOT_FOUND");
  }

  if (!["CANCELLED", "NO_SHOW"].includes(booking.status)) {
    return {
      success: false,
      skipped: true,
      message: "Booking is not cancelled or marked as no-show",
    };
  }

  const originalDeposit = await Payment.findOne({
    _id: booking.depositPaymentId,
    bookingId: booking._id,
    userId: booking.userId,
    paymentType: "SECURITY_DEPOSIT",
    status: "SUCCESS",
  });

  if (!originalDeposit) {
    return {
      success: false,
      skipped: true,
      message: "No successful security deposit exists",
    };
  }

  const cancellationFee = Math.max(
    0,
    booking.cancellationFeePaise || 0
  );

  const refundableAmount = Math.max(
    0,
    originalDeposit.amountPaise - cancellationFee
  );

  if (refundableAmount === 0) {
    await Booking.updateOne(
      { _id: booking._id },
      {
        $set: {
          depositRefundPaise: 0,
          depositStatus: "FORFEITED",
        },
      }
    );

    return {
      success: true,
      skipped: true,
      message: "No refundable balance remains after the fee",
    };
  }

  return executeRefund({
    originalDeposit,
    booking,
    amountPaise: refundableAmount,
    reason:
      reason === "NO_SHOW"
        ? "No-show booking deposit refund after cancellation fee"
        : "Cancelled booking deposit refund after cancellation fee",
    gatewayReason: reason,
  });
};

// Refund the unused deposit after invoice generation.
const processUnusedDepositRefund = async ({ invoiceId }) => {
  const invoice = await Invoice.findById(invoiceId);

  if (!invoice) {
    throw new Error("INVOICE_NOT_FOUND");
  }

  if (invoice.depositRefundPaise <= 0) {
    return {
      success: true,
      skipped: true,
      message: "No unused deposit refund is due",
    };
  }

  if (!invoice.bookingId) {
    return {
      success: false,
      skipped: true,
      message: "Invoice is not associated with a booking",
    };
  }

  const booking = await Booking.findById(invoice.bookingId);

  if (!booking) {
    throw new Error("BOOKING_NOT_FOUND");
  }

  const originalDeposit = await Payment.findOne({
    _id: invoice.depositPaymentId || booking.depositPaymentId,
    bookingId: booking._id,
    userId: invoice.userId,
    paymentType: "SECURITY_DEPOSIT",
    status: "SUCCESS",
  });

  if (!originalDeposit) {
    throw new Error("ORIGINAL_PAYMENT_NOT_FOUND");
  }

  // Ensure the invoice's deposit calculation matches the original payment.
  if (
    invoice.securityDepositAppliedPaise +
      invoice.depositRefundPaise !==
    originalDeposit.amountPaise
  ) {
    throw new Error("AMOUNT_MISMATCH");
  }

  return executeRefund({
    originalDeposit,
    booking,
    invoice,
    amountPaise: invoice.depositRefundPaise,
    reason: "Unused booking security deposit after invoice generation",
    gatewayReason: "Unused security deposit",
  });
};

module.exports = {
  processBookingDepositRefund,
  processUnusedDepositRefund,
};
