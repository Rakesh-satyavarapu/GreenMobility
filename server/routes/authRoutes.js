const express = require("express");


const {register,login,logout,getMe} = require("../controllers/authController");
const { isLoggedIn } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", isLoggedIn, getMe);

module.exports = router;
