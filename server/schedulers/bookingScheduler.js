
const { processNoShowBookings } = require("../services/noShowService");

let schedulerStarted = false;
let isRunning = false;

const startBookingScheduler = () => {
  if (schedulerStarted) return;

  schedulerStarted = true;

  const runScheduler = async () => {
    if (isRunning) return;

    isRunning = true;

    try {
      await processNoShowBookings();
    } catch (error) {
      console.error("Booking scheduler error:", error);
    } finally {
      isRunning = false;
    }
  };

  // Run once when the server starts.
  runScheduler();

  // Then run every minute.
  setInterval(runScheduler, 60 * 1000);

  console.log("Booking no-show scheduler started");
};

module.exports = startBookingScheduler;
