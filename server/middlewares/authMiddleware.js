const jwt = require("jsonwebtoken");
const User = require("../models/User");

const isLoggedIn = async (req, res, next) => {
  try {
    // Get token from cookie
    const token = req.cookies?.token;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Please login first",
      });
    }

    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Get the latest user status from database
    const user = await User.findById(decoded.userId).select(
      "role accountStatus isActive"
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated",
      });
    }

    if (user.accountStatus !== "APPROVED") {
      return res.status(403).json({
        success: false,
        message: "Your account is not approved",
      });
    }

    // Store authenticated user details
    req.user = {
      userId: user._id.toString(),
      role: user.role,
    };

    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" ||
        error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired token. Please login again.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Authentication failed",
    });
  }
};

module.exports = { isLoggedIn };

// const jwt = require("jsonwebtoken");

// const isLoggedIn = (req, res, next) => {
//   try {
//     // Get token from cookie
//     const token = req.cookies.token;

//     if (!token) {
//       return res.status(401).json({
//         success: false,
//         message: "Please login first"
//       });
//     }

//     // Verify JWT token
//     const decoded = jwt.verify(token, process.env.JWT_SECRET);

//     // Store logged-in user details
//     req.user = {
//       userId: decoded.userId,
//       role: decoded.role
//     };

//     next();

//   } catch (error) {
//     return res.status(401).json({
//       success: false,
//       message: "Invalid or expired token. Please login again."
//     });
//   }
// };

// module.exports = { isLoggedIn };
