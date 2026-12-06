const Booking = require("../models/Booking");
const ChargingSession = require("../models/ChargingSession");

const {
  processBookingDepositRefund,
} = require("./refundService");

const NO_SHOW_GRACE_MINUTES = 15;

// Find bookings that missed their check-in deadline.
const processNoShowBookings = async () => {
  const cutoffTime = new Date(
    Date.now() - NO_SHOW_GRACE_MINUTES * 60 * 1000
  );

  // 1. Find confirmed bookings that missed check-in.
  const bookings = await Booking.find({
    status: "CONFIRMED",
    startAt: { $lte: cutoffTime },
    checkedInAt: null,
  }).limit(100);

  for (const booking of bookings) {
    try {
      // Never mark a booking as no-show if a session exists.
      const existingSession = await ChargingSession.findOne({
        bookingId: booking._id,
      });

      if (existingSession) continue;

      // Atomically transition CONFIRMED to NO_SHOW.
      const noShowBooking = await Booking.findOneAndUpdate(
        {
          _id: booking._id,
          status: "CONFIRMED",
          startAt: { $lte: cutoffTime },
          checkedInAt: null,
        },
        {
          $set: {
            status: "NO_SHOW",
            cancelledAt: new Date(),
            cancellationReason: "NO_SHOW",
          },
        },
        { new: true }
      );

      if (!noShowBooking) continue;

      console.log(
        `Booking ${noShowBooking.bookingReference} marked as NO_SHOW`
      );
    } catch (error) {
      console.error(
        `No-show status update failed for ${booking._id}:`,
        error
      );
    }
  }

  // 2. Process all NO_SHOW bookings.
  // This also recovers bookings if the server stopped after
  // changing the status but before starting the refund.
  const noShowBookings = await Booking.find({
    status: "NO_SHOW",
    depositPaymentId: { $ne: null },
  }).limit(100);

  for (const booking of noShowBookings) {
    try {
      const result = await processBookingDepositRefund({
        bookingId: booking._id,
        reason: "NO_SHOW",
      });

      if (result?.refund) {
        console.log(
          `No-show refund ${result.refund._id}: ${result.refund.status}`
        );
      }
    } catch (error) {
      console.error(
        `No-show refund processing failed for booking ${booking._id}:`,
        error
      );
    }
  }
};

module.exports = { processNoShowBookings };

// const Payment = require("../models/Payment");
// const Booking = require("../models/Booking");
// const ChargingSession = require("../models/ChargingSession");
// const Razorpay = require("razorpay");

// const razorpay = new Razorpay({
//   key_id: process.env.RAZORPAY_KEY_ID,
//   key_secret: process.env.RAZORPAY_KEY_SECRET,
// });

// const NO_SHOW_GRACE_MINUTES = 15;

// // Process one no-show booking and initiate its deposit refund.
// const processNoShowRefund = async (booking) => {
//   try {
//     // Find the original successful security deposit.
//     const originalDeposit = await Payment.findOne({
//       _id: booking.depositPaymentId,
//       bookingId: booking._id,
//       userId: booking.userId,
//       paymentType: "SECURITY_DEPOSIT",
//       status: "SUCCESS",
//     });

//     if (!originalDeposit) {
//       console.error(
//         `No successful deposit found for booking ${booking._id}`
//       );
//       return;
//     }

//     // Do not create another refund if one already exists.
//     const existingRefund = await Payment.findOne({
//       parentPaymentId: originalDeposit._id,
//       paymentType: "REFUND",
//     });

//     if (existingRefund) {
//       console.log(
//         `Refund already exists for booking ${booking._id}: ${existingRefund._id}`
//       );
//       return;
//     }

//     // This automatic Razorpay refund requires a real Razorpay payment.
//     if (
//       originalDeposit.paymentMethod !== "RAZORPAY" ||
//       !originalDeposit.razorpayPaymentId
//     ) {
//       console.error(
//         `Booking ${booking._id} does not have a Razorpay payment to refund`
//       );
//       return;
//     }

//     // Full deposit refund for a no-show.
//     const refundAmount = originalDeposit.amountPaise;

//     if (refundAmount <= 0) return;

//     // Create the refund record before calling Razorpay.
//     const refund = await Payment.create({
//       bookingId: booking._id,
//       parentPaymentId: originalDeposit._id,
//       userId: booking.userId,
//       stationId: booking.stationId,
//       amountPaise: refundAmount,
//       paymentType: "REFUND",
//       paymentMethod: "RAZORPAY",
//       status: "PENDING",
//       settlementStatus: "PROCESSING",
//       refundReason: "Full security deposit refund for no-show",
//     });

//     try {
//       const gatewayRefund = await razorpay.payments.refund(
//         originalDeposit.razorpayPaymentId,
//         {
//           amount: refundAmount,
//           notes: {
//             refundPaymentId: refund._id.toString(),
//             bookingId: booking._id.toString(),
//             reason: "No-show booking deposit refund",
//           },
//         }
//       );

//       refund.razorpayRefundId = gatewayRefund.id;
//       refund.refundReference = gatewayRefund.id;

//       if (gatewayRefund.status === "processed") {
//         refund.status = "REFUNDED";
//         refund.settlementStatus = "COMPLETED";
//         refund.settledAt = new Date();

//         await Booking.updateOne(
//           { _id: booking._id },
//           {
//             $set: {
//               depositRefundPaise: refundAmount,
//               depositStatus: "REFUNDED",
//             },
//           }
//         );
//       } else if (gatewayRefund.status === "failed") {
//         refund.status = "FAILED";
//         refund.settlementStatus = "FAILED";
//       }

//       await refund.save();

//       console.log(
//         `No-show refund ${refund._id}: ${gatewayRefund.status}`
//       );
//     } catch (gatewayError) {
//       // A timeout does not prove that Razorpay rejected the refund.
//       // Keep it PROCESSING and reconcile it before retrying.
//       refund.failureReason = gatewayError.message;
//       await refund.save();

//       console.error(
//         `Razorpay refund requires reconciliation for booking ${booking._id}:`,
//         gatewayError.message
//       );
//     }
//   } catch (error) {
//     console.error(
//       `No-show refund processing failed for booking ${booking._id}:`,
//       error
//     );
//   }
// };

// // Find bookings that missed their check-in deadline.
// const processNoShowBookings = async () => {
//   const cutoffTime = new Date(
//     Date.now() - NO_SHOW_GRACE_MINUTES * 60 * 1000
//   );

//   const bookings = await Booking.find({
//     status: "CONFIRMED",
//     startAt: { $lte: cutoffTime },
//     checkedInAt: null,
//   }).limit(100);

//   for (const booking of bookings) {
//     // Never mark a booking as no-show if a session exists.
//     const existingSession = await ChargingSession.findOne({
//       bookingId: booking._id,
//     });

//     if (existingSession) continue;

//     // Atomic status transition prevents normal duplicate processing
//     // and avoids racing with a successful check-in.
//     const noShowBooking = await Booking.findOneAndUpdate(
//       {
//         _id: booking._id,
//         status: "CONFIRMED",
//         startAt: { $lte: cutoffTime },
//         checkedInAt: null,
//       },
//       {
//         $set: {
//           status: "NO_SHOW",
//           cancelledAt: new Date(),
//           cancellationReason: "NO_SHOW",
//         },
//       },
//       { new: true }
//     );

//     if (!noShowBooking) continue;

//     console.log(
//       `Booking ${noShowBooking.bookingReference} marked as NO_SHOW`
//     );

//     await processNoShowRefund(noShowBooking);
//   }
// };

// module.exports = { processNoShowBookings };
