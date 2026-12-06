
const express = require("express");
const router = express.Router();

const {
  startChargingSession,
  startOperatorWalkInSession,
  searchWalkInCustomers,
  getWalkInCustomerVehicles,
  getMyChargingSessions,
  getActiveChargingSessions,
  getAllChargingSessions,
  getChargingSessionById,
  updateEnergyConsumption,
  stopChargingSession
} = require("../controllers/chargingSessionController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

router.use(isLoggedIn);

// Admin: view all charging sessions
router.get(
  "/",
  authorizeRoles("ADMIN"),
  getAllChargingSessions
);

// --------------------------------------------------
// OPERATOR WALK-IN CUSTOMER ROUTES
// Keep these BEFORE /:id routes
// --------------------------------------------------

// Search registered EV owners by name, phone or email
router.get(
  "/walk-in/customers",
  authorizeRoles("STATION_OPERATOR"),
  searchWalkInCustomers
);

// Get vehicles belonging to a selected registered customer
router.get(
  "/walk-in/customers/:customerId/vehicles",
  authorizeRoles("STATION_OPERATOR"),
  getWalkInCustomerVehicles
);

// Start a walk-in session for an existing customer or guest
router.post(
  "/walk-in/start",
  authorizeRoles("STATION_OPERATOR"),
  startOperatorWalkInSession
);

// --------------------------------------------------
// NORMAL CHARGING SESSION ROUTES
// --------------------------------------------------

// EV Owner: start booked or personal walk-in session
router.post(
  "/start",
  authorizeRoles("EV_OWNER", "STATION_OPERATOR"),
  startChargingSession
);

// EV Owner: view own sessions
router.get(
  "/my-sessions",
  authorizeRoles("EV_OWNER"),
  getMyChargingSessions
);

// Active sessions
router.get(
  "/active",
  authorizeRoles("EV_OWNER", "STATION_OPERATOR", "ADMIN"),
  getActiveChargingSessions
);

// Update energy reading
router.patch(
  "/:id/energy",
  authorizeRoles("ADMIN", "STATION_OPERATOR"),
  updateEnergyConsumption
);

// Stop active session
router.patch(
  "/:id/stop",
  authorizeRoles("EV_OWNER", "STATION_OPERATOR", "ADMIN"),
  stopChargingSession
);

// Get session details
router.get(
  "/:id",
  authorizeRoles("EV_OWNER", "STATION_OPERATOR", "ADMIN"),
  getChargingSessionById
);

module.exports = router;


// const express = require("express");
// const router = express.Router();

// const {
//   startChargingSession,
//   getMyChargingSessions,
//   getActiveChargingSessions,
//   getAllChargingSessions,
//   getChargingSessionById,
//   updateEnergyConsumption,
//   stopChargingSession
// } = require("../controllers/chargingSessionController");

// const { isLoggedIn } = require("../middlewares/authMiddleware");
// const { authorizeRoles } = require("../middlewares/roleMiddleware");

// router.use(isLoggedIn);


// router.get("/",authorizeRoles("ADMIN"), getAllChargingSessions);

// // EV Owner: start a booked or walk-in charging session
// router.post("/start",authorizeRoles("EV_OWNER","STATION_OPERATOR"),startChargingSession);
// // EV Owner: view own sessions
// router.get("/my-sessions",authorizeRoles("EV_OWNER"),getMyChargingSessions);

// // Admin and EV Owner: view active sessions (owners see their own)
// router.get("/active",authorizeRoles("EV_OWNER", "STATION_OPERATOR","ADMIN"),getActiveChargingSessions);
// // Demo energy update endpoint
// router.patch("/:id/energy",authorizeRoles("ADMIN","STATION_OPERATOR"),updateEnergyConsumption);
// // Stop an active session
// router.patch("/:id/stop",authorizeRoles("EV_OWNER", "STATION_OPERATOR", "ADMIN"),stopChargingSession);
// // Get session details
// router.get("/:id",authorizeRoles("EV_OWNER","STATION_OPERATOR", "ADMIN"),getChargingSessionById);

// module.exports = router;

