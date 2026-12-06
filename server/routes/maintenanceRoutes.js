
const express = require("express");
const router = express.Router();

const {
  getAllMaintenanceTickets,
  getMaintenanceTicketById,
  assignTechnician,
  closeMaintenanceTicket,
  getMyMaintenanceTickets,
  startMaintenanceWork,
  resolveMaintenanceTicket,
  reportMaintenanceTicket
} = require("../controllers/maintenanceController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

// All maintenance routes require authentication
router.use(isLoggedIn);

// Admin: View all maintenance tickets
router.get(
  "/",
  authorizeRoles("ADMIN"),
  getAllMaintenanceTickets
);

// Technician: View assigned tickets
router.get(
  "/my-tickets",
  authorizeRoles("MAINTENANCE_TECHNICIAN"),
  getMyMaintenanceTickets
);

// Admin: View a single maintenance ticket
router.get(
  "/:id",
  authorizeRoles("ADMIN"),
  getMaintenanceTicketById
);

// Admin: Assign technician
router.patch(
  "/:id/assign",
  authorizeRoles("ADMIN"),
  assignTechnician
);

// Admin: Verify repair and close ticket
router.patch(
  "/:id/close",
  authorizeRoles("ADMIN"),
  closeMaintenanceTicket
);

// Admin / Station Operator: Report charger fault
router.post(
  "/report",
  authorizeRoles("ADMIN", "STATION_OPERATOR"),
  reportMaintenanceTicket
);


// Technician: Start repair
router.patch(
  "/:id/start",
  authorizeRoles("MAINTENANCE_TECHNICIAN"),
  startMaintenanceWork
);

// Technician: Submit repair notes
router.patch(
  "/:id/resolve",
  authorizeRoles("MAINTENANCE_TECHNICIAN"),
  resolveMaintenanceTicket
);


module.exports = router;
