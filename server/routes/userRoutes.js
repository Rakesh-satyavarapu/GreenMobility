const express = require("express");

const {getMyProfile,updateMyProfile,getAllUsers,getUserById,updateUserStatus,updateUserRole,updateUserApproval} = require("../controllers/userController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

const router = express.Router();

// Logged-in user routes
router.get("/me", isLoggedIn, getMyProfile);
router.put("/me", isLoggedIn, updateMyProfile);

module.exports = router;
