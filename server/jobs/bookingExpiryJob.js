const cron = require("node-cron");
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Payment = require("../models/Payment");

let isRunning = false;

const expirePendingBookings = async () => {
  if (isRunning) return;

  isRunning = true;

  try {
    const now = new Date();

    // Find bookings whose payment window has expired
    const expiredBookings = await Booking.find({
      status: "PENDING_PAYMENT",
      paymentExpiresAt: { $lte: now },
    })
      .select("_id")
      .sort({ paymentExpiresAt: 1 })
      .limit(100)
      .lean();

    for (const item of expiredBookings) {
      const session = await mongoose.startSession();

      try {
        await session.withTransaction(async () => {
          // Conditional update prevents cancelling a booking
          // that was successfully paid just before this job ran.
          const booking = await Booking.findOneAndUpdate(
            {
              _id: item._id,
              status: "PENDING_PAYMENT",
              paymentExpiresAt: { $lte: now },
            },
            {
              $set: {
                status: "CANCELLED",
                cancelledAt: now,
                cancellationReason: "Security deposit payment expired",
                releasedAt: now,
              },
            },
            {
              new: true,
              session,
            }
          );

          // Another request may already have confirmed/cancelled it.
          if (!booking) return;

          // Mark any still-pending deposit payment as failed.
          await Payment.updateMany(
            {
              bookingId: booking._id,
              paymentType: "SECURITY_DEPOSIT",
              status: "PENDING",
            },
            {
              $set: { status: "FAILED" },
            },
            { session }
          );

          console.log(
            `Expired booking: ${booking.bookingReference}`
          );
        });
      } catch (error) {
        console.error(
          `Failed to expire booking ${item._id}:`,
          error.message
        );
      } finally {
        await session.endSession();
      }
    }

    if (expiredBookings.length > 0) {
      console.log(
        `Booking expiry job processed ${expiredBookings.length} expired booking(s).`
      );
    }
  } catch (error) {
    console.error("Booking expiry job error:", error);
  } finally {
    isRunning = false;
  }
};

// Run once every minute
const startBookingExpiryJob = () => {
  cron.schedule(
    "* * * * *",
    expirePendingBookings,
    {
      timezone: "Asia/Kolkata",
    }
  );

  console.log("Booking expiry job started.");
};

module.exports = { startBookingExpiryJob };
