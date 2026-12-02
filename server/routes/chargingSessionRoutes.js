const express = require("express");
const router = express.Router();

const {
  startChargingSession,
  getMyChargingSessions,
  getActiveChargingSessions,
  getChargingSessionById,
  updateEnergyConsumption,
  stopChargingSession
} = require("../controllers/chargingSessionController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

router.use(isLoggedIn);

// EV Owner: start a booked or walk-in charging session
router.post("/start",authorizeRoles("EV_OWNER","STATION_OPERATOR"),startChargingSession);
// EV Owner: view own sessions
router.get("/my-sessions",authorizeRoles("EV_OWNER"),getMyChargingSessions);

// Admin and EV Owner: view active sessions (owners see their own)
router.get("/active",authorizeRoles("EV_OWNER", "STATION_OPERATOR","ADMIN"),getActiveChargingSessions);
// Demo energy update endpoint
router.patch("/:id/energy",authorizeRoles("ADMIN"),updateEnergyConsumption);
// Stop an active session
router.patch("/:id/stop",authorizeRoles("EV_OWNER", "STATION_OPERATOR", "ADMIN"),stopChargingSession);
// Get session details
router.get("/:id",authorizeRoles("EV_OWNER","STATION_OPERATOR", "ADMIN"),getChargingSessionById);

module.exports = router;