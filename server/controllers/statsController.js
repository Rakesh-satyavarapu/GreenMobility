const User = require("../models/User");
const Station = require("../models/Station");
const Charger = require("../models/Charger");

const getPublicStats = async (req, res) => {
  try {
    const [activeStations, activeChargers, evOwners] =
      await Promise.all([
        Station.countDocuments({ isActive: true }),

        Charger.countDocuments({ isActive: true }),

        User.countDocuments({
          role: "EV_OWNER",
          accountStatus: "APPROVED",
          isActive: true,
        }),
      ]);

    return res.status(200).json({
      success: true,
      stats: {
        activeStations,
        activeChargers,
        evOwners,
      },
    });
  } catch (error) {
    console.error("Public statistics error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load platform statistics.",
    });
  }
};

module.exports = { getPublicStats };
