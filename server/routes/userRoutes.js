const express = require("express");

const {getMyProfile,updateMyProfile} = require("../controllers/userController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

const {
  getUserDashboard,
} = require("../controllers/userDashboardController");


const router = express.Router();

// Logged-in user routes
router.get("/me", isLoggedIn, getMyProfile);
router.put("/me", isLoggedIn, updateMyProfile);

// Get logged-in user's dashboard
router.get("/dashboard", isLoggedIn, getUserDashboard);

module.exports = router;
