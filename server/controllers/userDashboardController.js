
const Vehicle = require("../models/Vehicle");
const Booking = require("../models/Booking");
const ChargingSession = require("../models/ChargingSession");

const getUserDashboard = async (req, res) => {
  try {
    const userId = req.user.userId;
    const now = new Date();

    const [
      totalVehicles,
      upcomingBookings,
      activeSessions,
      energyResult,
      recentBookings,
      recentSessions,
    ] = await Promise.all([

      // Vehicle schema uses ownerId, NOT userId
      Vehicle.countDocuments({
        ownerId: userId,
      }),

      // Future bookings which are not cancelled/completed
      Booking.countDocuments({
        userId,
        startAt: { $gte: now },
        status: {
          $in: ["PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN"],
        },
      }),

      // Currently active sessions
      ChargingSession.countDocuments({
        userId,
        status: "IN_PROGRESS",
      }),

      // Total energy consumed from charging sessions
      ChargingSession.aggregate([
        {
          $match: {
            userId: new (require("mongoose").Types.ObjectId)(
              userId
            ),
            status: "COMPLETED",
          },
        },
        {
          $group: {
            _id: null,
            totalEnergy: {
              $sum: "$energyConsumedWh",
            },
          },
        },
      ]),

      // Recent bookings
      Booking.find({ userId })
        .select(
          "bookingReference startAt endAt status stationId vehicleId"
        )
        .populate("vehicleId", "vehicleName registrationNumber")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),

      // Recent charging sessions
      ChargingSession.find({ userId })
        .select(
          "sessionReference startedAt chargingCompletedAt energyConsumedWh durationSeconds status"
        )
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const totalEnergyWh = energyResult[0]?.totalEnergy || 0;

    return res.status(200).json({
      success: true,
      message: "Dashboard data fetched successfully",

      data: {
        statistics: {
          totalVehicles,
          upcomingBookings,
          activeSessions,
          totalChargingKwh: Number(
            (totalEnergyWh / 1000).toFixed(2)
          ),
        },

        recentBookings,
        recentSessions,
      },
    });

  } catch (error) {
    console.error("User Dashboard Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard data",
    });
  }
};

module.exports = { getUserDashboard };
