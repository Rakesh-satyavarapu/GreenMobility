
const express = require("express");
const router = express.Router();

const {
    getAdminDashboard,

    // User management
    getAllUsers,
    getUserById,
    updateUserStatus,
    updateUserRole,

    // Staff management
    getPendingStaff,
    getAllStaff,
    approveStaff,
    rejectStaff,
    updateStaff
} = require("../controllers/adminController");

const {
    getAdminAnalytics
} = require("../controllers/analyticsController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

// All routes below require Admin authentication
router.use(isLoggedIn);
router.use(authorizeRoles("ADMIN"));

// Dashboard
router.get("/dashboard", getAdminDashboard);
// Analytics & Reports
router.get("/analytics", getAdminAnalytics);

// User management
router.get("/users", getAllUsers);
router.get("/users/:id", getUserById);
router.patch("/users/:id/status", updateUserStatus);
router.patch("/users/:id/role", updateUserRole);

// Staff management
router.get("/staff/pending", getPendingStaff);
router.get("/staff", getAllStaff);
router.put("/staff/:id", updateStaff);
router.patch("/staff/:id/approve", approveStaff);
router.patch("/staff/:id/reject", rejectStaff);

module.exports = router;
