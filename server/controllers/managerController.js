const Station = require("../models/Station");
const Charger = require("../models/Charger");
const ChargingSession = require("../models/ChargingSession");
const Invoice = require("../models/Invoice");
const MaintenanceTicket = require("../models/MaintenanceTicket");

// Operations Manager Dashboard
const getManagerDashboard = async (req, res) => {
  try {
    const managerId = req.user.userId;

    // 1. Get stations assigned to this manager only.
    const stations = await Station.find({
      "staff.operationsManager": managerId,
      isActive: true,
    })
      .select(
        "stationCode name image address operatingHours"
      )
      .lean();

    const stationIds = stations.map((station) => station._id);

    if (stationIds.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No stations assigned to this manager",
        dashboard: {
          summary: {
            totalStations: 0,
            totalChargers: 0,
            availableChargers: 0,
            chargingChargers: 0,
            faultyChargers: 0,
            maintenanceChargers: 0,
            activeSessions: 0,
            completedSessions: 0,
            totalEnergyKWh: 0,
            totalBilledPaise: 0,
            totalCollectedPaise: 0,
            openMaintenanceTickets: 0,
          },
          chargerStatus: [],
          revenueTrend: [],
          energyTrend: [],
          stationPerformance: [],
          recentSessions: [],
          recentMaintenance: [],
        },
      });
    }

    // 2. Date filter: default is the last 7 calendar days.
    const now = new Date();

    const defaultStartDate = new Date(now);
    defaultStartDate.setDate(defaultStartDate.getDate() - 6);
    defaultStartDate.setHours(0, 0, 0, 0);

    const startDate = req.query.startDate
      ? new Date(req.query.startDate)
      : defaultStartDate;

    const endDate = req.query.endDate
      ? new Date(req.query.endDate)
      : now;

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      startDate > endDate
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid dashboard date range",
      });
    }

    // Include the complete selected end date.
    endDate.setHours(23, 59, 59, 999);

    if (endDate > now) {
      endDate.setTime(now.getTime());
    }

    const dateFilter = {
      $gte: startDate,
      $lte: endDate,
    };

    // 3. Fetch dashboard data in parallel.
    const [
      chargers,
      activeSessions,
      completedSessions,
      sessionSummary,
      invoices,
      revenueTrend,
      energyTrend,
      maintenanceSummary,
      recentSessions,
      recentMaintenance,
      stationSessionStats,
      stationInvoiceStats,
    ] = await Promise.all([
      // Chargers
      Charger.find({
        stationId: { $in: stationIds },
        isActive: true,
      })
        .select("chargerCode stationId connectorType powerKW status")
        .lean(),

      // Currently active sessions
      ChargingSession.countDocuments({
        stationId: { $in: stationIds },
        status: "ACTIVE",
      }),

      // Completed sessions in selected date range
      ChargingSession.countDocuments({
        stationId: { $in: stationIds },
        status: "COMPLETED",
        startedAt: dateFilter,
      }),

      // Energy and session summary
      ChargingSession.aggregate([
        {
          $match: {
            stationId: { $in: stationIds },
            startedAt: dateFilter,
          },
        },
        {
          $group: {
            _id: null,
            totalSessions: { $sum: 1 },
            totalEnergyWh: { $sum: "$energyConsumedWh" },
          },
        },
      ]),

      // Invoice totals in selected date range
      Invoice.aggregate([
        {
          $match: {
            stationId: { $in: stationIds },
            issuedAt: dateFilter,
            status: { $ne: "VOID" },
          },
        },
        {
          $group: {
            _id: null,
            totalBilledPaise: {
              $sum: "$totalAmountPaise",
            },
            totalCollectedPaise: {
              $sum: {
                $add: [
                  { $ifNull: ["$amountPaidPaise", 0] },
                  {
                    $ifNull: [
                      "$securityDepositAppliedPaise",
                      0,
                    ],
                  },
                ],
              },
            },
          },
        },
      ]),

      // Daily collected charging revenue
      Invoice.aggregate([
        {
          $match: {
            stationId: { $in: stationIds },
            issuedAt: dateFilter,
            status: { $ne: "VOID" },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$issuedAt",
                timezone: "Asia/Kolkata",
              },
            },
            revenuePaise: {
              $sum: {
                $add: [
                  { $ifNull: ["$amountPaidPaise", 0] },
                  {
                    $ifNull: [
                      "$securityDepositAppliedPaise",
                      0,
                    ],
                  },
                ],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // Daily energy consumption
      ChargingSession.aggregate([
        {
          $match: {
            stationId: { $in: stationIds },
            startedAt: dateFilter,
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$startedAt",
                timezone: "Asia/Kolkata",
              },
            },
            energyWh: {
              $sum: "$energyConsumedWh",
            },
            sessions: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // Maintenance ticket counts
      MaintenanceTicket.aggregate([
        {
          $match: {
            stationId: { $in: stationIds },
          },
        },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),

      // Latest charging sessions
      ChargingSession.find({
        stationId: { $in: stationIds },
      })
        .sort({ startedAt: -1 })
        .limit(8)
        .populate("stationId", "name stationCode")
        .populate("chargerId", "chargerCode")
        .populate("userId", "name")
        .lean(),

      // Latest maintenance tickets
      MaintenanceTicket.find({
        stationId: { $in: stationIds },
      })
        .sort({ reportedAt: -1 })
        .limit(8)
        .populate("stationId", "name stationCode")
        .populate("chargerId", "chargerCode")
        .populate("assignedTechnician", "name")
        .lean(),

      // Station-wise charging performance
      ChargingSession.aggregate([
        {
          $match: {
            stationId: { $in: stationIds },
            startedAt: dateFilter,
          },
        },
        {
          $group: {
            _id: "$stationId",
            totalSessions: { $sum: 1 },
            energyWh: { $sum: "$energyConsumedWh" },
          },
        },
      ]),

      // Station-wise invoice performance
      Invoice.aggregate([
        {
          $match: {
            stationId: { $in: stationIds },
            issuedAt: dateFilter,
            status: { $ne: "VOID" },
          },
        },
        {
          $group: {
            _id: "$stationId",
            billedPaise: { $sum: "$totalAmountPaise" },
            collectedPaise: {
              $sum: {
                $add: [
                  { $ifNull: ["$amountPaidPaise", 0] },
                  {
                    $ifNull: [
                      "$securityDepositAppliedPaise",
                      0,
                    ],
                  },
                ],
              },
            },
          },
        },
      ]),
    ]);

    // 4. Calculate charger availability.
    const chargerStatusMap = {
      AVAILABLE: 0,
      RESERVED: 0,
      CHARGING: 0,
      FAULTY: 0,
      UNDER_MAINTENANCE: 0,
      INACTIVE: 0,
    };

    chargers.forEach((charger) => {
      if (chargerStatusMap[charger.status] !== undefined) {
        chargerStatusMap[charger.status]++;
      }
    });

    // 5. Maintenance summary.
    const maintenanceStatusMap = {
      OPEN: 0,
      IN_PROGRESS: 0,
      RESOLVED: 0,
      CLOSED: 0,
    };

    maintenanceSummary.forEach((item) => {
      maintenanceStatusMap[item._id] = item.count;
    });

    // 6. Create station-wise dashboard information.
    const sessionMap = new Map(
      stationSessionStats.map((item) => [
        item._id.toString(),
        item,
      ])
    );

    const invoiceMap = new Map(
      stationInvoiceStats.map((item) => [
        item._id.toString(),
        item,
      ])
    );

    const stationPerformance = stations.map((station) => {
      const stationId = station._id.toString();

      const stationChargers = chargers.filter(
        (charger) =>
          charger.stationId.toString() === stationId
      );

      const sessionData = sessionMap.get(stationId) || {};
      const invoiceData = invoiceMap.get(stationId) || {};

      return {
        _id: station._id,
        stationCode: station.stationCode,
        name: station.name,
        city: station.address?.city || "",
        totalChargers: stationChargers.length,
        availableChargers: stationChargers.filter(
          (charger) => charger.status === "AVAILABLE"
        ).length,
        faultyChargers: stationChargers.filter(
          (charger) => charger.status === "FAULTY"
        ).length,
        totalSessions: sessionData.totalSessions || 0,
        energyKWh: Number(
          ((sessionData.energyWh || 0) / 1000).toFixed(2)
        ),
        billedPaise: invoiceData.billedPaise || 0,
        collectedPaise: invoiceData.collectedPaise || 0,
      };
    });

    const sessionData = sessionSummary[0] || {};
    const invoiceData = invoices[0] || {};

    // 7. Dashboard response.
    return res.status(200).json({
      success: true,
      dashboard: {
        dateRange: {
          startDate,
          endDate,
        },

        summary: {
          totalStations: stations.length,
          totalChargers: chargers.length,

          availableChargers: chargerStatusMap.AVAILABLE,
          reservedChargers: chargerStatusMap.RESERVED,
          chargingChargers: chargerStatusMap.CHARGING,
          faultyChargers: chargerStatusMap.FAULTY,
          maintenanceChargers:
            chargerStatusMap.UNDER_MAINTENANCE,

          activeSessions,
          completedSessions,

          totalSessions: sessionData.totalSessions || 0,

          totalEnergyKWh: Number(
            ((sessionData.totalEnergyWh || 0) / 1000).toFixed(2)
          ),

          totalBilledPaise:
            invoiceData.totalBilledPaise || 0,

          totalCollectedPaise:
            invoiceData.totalCollectedPaise || 0,

          openMaintenanceTickets:
            maintenanceStatusMap.OPEN,

          inProgressMaintenanceTickets:
            maintenanceStatusMap.IN_PROGRESS,
        },

        chargerStatus: Object.entries(chargerStatusMap).map(
          ([status, count]) => ({
            status,
            count,
          })
        ),

        revenueTrend,

        energyTrend: energyTrend.map((item) => ({
          date: item._id,
          energyKWh: Number(
            (item.energyWh / 1000).toFixed(2)
          ),
          sessions: item.sessions,
        })),

        stationPerformance,

        recentSessions,

        recentMaintenance,
      },
    });
  } catch (error) {
    console.error("Operations manager dashboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch operations manager dashboard",
    });
  }
};


module.exports = {
  getManagerDashboard,
};