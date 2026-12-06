const express = require("express");
const router = express.Router();

const {getManagerDashboard} = require("../controllers/managerController");
const{getManagerMaintenanceTickets} = require("../controllers/maintenanceController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

// Operations Manager dashboard
router.get(
  "/dashboard",
  isLoggedIn,
  authorizeRoles("OPERATIONS_MANAGER"),
  getManagerDashboard
);

router.get(
  "/maintenance",
  isLoggedIn,
  authorizeRoles("OPERATIONS_MANAGER"),
  getManagerMaintenanceTickets
);

module.exports = router;