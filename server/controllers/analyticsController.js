
const Booking = require("../models/Booking");
const Charger = require("../models/Charger");
const ChargingSession = require("../models/ChargingSession");
const Payment = require("../models/Payment");
const MaintenanceTicket = require("../models/MaintenanceTicket");

// --------------------------------------------------
// ADMIN ANALYTICS
// GET /api/admin/analytics?range=7d
// --------------------------------------------------

const getAdminAnalytics = async (req, res) => {
  try {
    // 1. Validate date range
    const allowedRanges = ["7d", "30d", "90d"];
    const range = req.query.range || "7d";

    if (!allowedRanges.includes(range)) {
      return res.status(400).json({
        success: false,
        message: "Invalid range. Use 7d, 30d or 90d",
      });
    }

    const days = Number(range.replace("d", ""));

    const endDate = new Date();
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - days);

    // 2. Fetch analytics in parallel
    const [
      energyResult,
      sessionCount,
      activeSessions,
      grossCollections,
      refunds,
      bookingOutcomes,
      chargerStatuses,
      maintenanceSummary,
    ] = await Promise.all([

      // Total energy delivered
      ChargingSession.aggregate([
        {
          $match: {
            status: "COMPLETED",
            chargingCompletedAt: {
              $gte: startDate,
              $lte: endDate,
            },
          },
        },
        {
          $group: {
            _id: null,
            totalEnergyWh: {
              $sum: "$energyConsumedWh",
            },
          },
        },
      ]),

      // Total sessions started during selected period
      ChargingSession.countDocuments({
        startedAt: {
          $gte: startDate,
          $lte: endDate,
        },
      }),

      // Currently active sessions
      ChargingSession.countDocuments({
        status: "ACTIVE",
      }),

      // Successful charging collections
      Payment.aggregate([
        {
          $match: {
            paymentType: "CHARGING_BILL",
            status: "SUCCESS",
            paidAt: {
              $gte: startDate,
              $lte: endDate,
            },
          },
        },
        {
          $group: {
            _id: null,
            totalPaise: {
              $sum: "$amountPaise",
            },
          },
        },
      ]),

      // Successful charging refunds
      Payment.aggregate([
        {
          $match: {
            paymentType: "REFUND",
            status: "SUCCESS",
            paidAt: {
              $gte: startDate,
              $lte: endDate,
            },
          },
        },
        {
          $group: {
            _id: null,
            totalPaise: {
              $sum: "$amountPaise",
            },
          },
        },
      ]),

      // Booking outcomes
      Booking.aggregate([
        {
          $match: {
            createdAt: {
              $gte: startDate,
              $lte: endDate,
            },
          },
        },
        {
          $group: {
            _id: "$status",
            count: {
              $sum: 1,
            },
          },
        },
      ]),

      // Current charger status
      Charger.aggregate([
        {
          $match: {
            isActive: true,
          },
        },
        {
          $group: {
            _id: "$status",
            count: {
              $sum: 1,
            },
          },
        },
      ]),

      // Maintenance overview
      MaintenanceTicket.aggregate([
        {
          $group: {
            _id: null,

            open: {
              $sum: {
                $cond: [{ $eq: ["$status", "OPEN"] }, 1, 0],
              },
            },

            inProgress: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "IN_PROGRESS"] },
                  1,
                  0,
                ],
              },
            },

            resolved: {
              $sum: {
                $cond: [
                  { $in: ["$status", ["RESOLVED", "CLOSED"]] },
                  1,
                  0,
                ],
              },
            },

            critical: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$priority", "CRITICAL"] },
                      { $in: ["$status", ["OPEN", "IN_PROGRESS"]] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },

            totalResolutionHours: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ["$status", ["RESOLVED", "CLOSED"]] },
                      { $ne: ["$resolvedAt", null] },
                    ],
                  },
                  {
                    $divide: [
                      {
                        $subtract: ["$resolvedAt", "$reportedAt"],
                      },
                      3600000,
                    ],
                  },
                  0,
                ],
              },
            },

            resolvedWithTime: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ["$status", ["RESOLVED", "CLOSED"]] },
                      { $ne: ["$resolvedAt", null] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
    ]);

    // 3. Convert paise to rupees
    const grossPaise = grossCollections[0]?.totalPaise || 0;
    const refundPaise = refunds[0]?.totalPaise || 0;

    // 4. Format booking outcomes
    const bookingData = {
      PENDING_PAYMENT: 0,
      CONFIRMED: 0,
      CHECKED_IN: 0,
      COMPLETED: 0,
      CANCELLED: 0,
      NO_SHOW: 0,
    };

    bookingOutcomes.forEach((item) => {
      bookingData[item._id] = item.count;
    });

    // 5. Format charger statuses
    const chargerData = {
      AVAILABLE: 0,
      RESERVED: 0,
      CHARGING: 0,
      FAULTY: 0,
      UNDER_MAINTENANCE: 0,
      INACTIVE: 0,
    };

    chargerStatuses.forEach((item) => {
      chargerData[item._id] = item.count;
    });

    // 6. Maintenance calculations
    const maintenance = maintenanceSummary[0] || {
      open: 0,
      inProgress: 0,
      resolved: 0,
      critical: 0,
      totalResolutionHours: 0,
      resolvedWithTime: 0,
    };

    const averageResolutionHours =
      maintenance.resolvedWithTime > 0
        ? maintenance.totalResolutionHours /
          maintenance.resolvedWithTime
        : 0;

    // 7. Send response
    return res.status(200).json({
      success: true,

      range: {
        label: range,
        startDate,
        endDate,
      },

      analytics: {
        summary: {
          totalEnergyKWh: Number(
            ((energyResult[0]?.totalEnergyWh || 0) / 1000).toFixed(2)
          ),

          grossChargingCollections: Number(
            (grossPaise / 100).toFixed(2)
          ),

          chargingRefunds: Number(
            (refundPaise / 100).toFixed(2)
          ),

          netChargingCollections: Number(
            ((grossPaise - refundPaise) / 100).toFixed(2)
          ),

          totalSessions: sessionCount,
          activeSessions,
        },

        bookingOutcomes: bookingData,
        chargerStatus: chargerData,

        maintenance: {
          open: maintenance.open,
          inProgress: maintenance.inProgress,
          resolved: maintenance.resolved,
          critical: maintenance.critical,
          averageResolutionHours: Number(
            averageResolutionHours.toFixed(2)
          ),
        },
      },
    });

  } catch (error) {
    console.error("Admin analytics error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load network analytics",
    });
  }
};

module.exports = {
  getAdminAnalytics,
};
