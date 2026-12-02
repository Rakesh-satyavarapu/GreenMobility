
const mongoose = require("mongoose");
const User = require("../models/User");
const Station = require("../models/Station");

// Get logged-in user's profile
const getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);

    if (!user || !user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is not active"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        accountStatus: user.accountStatus
      }
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch profile",
      error: error.message
    });
  }
};


// Update logged-in user's profile
const updateMyProfile = async (req, res) => {
  try {
    const { name, phone } = req.body;

    const user = await User.findById(req.user.userId);

    if (!user || !user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is not active"
      });
    }

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Name must be between 2 and 100 characters"
        });
      }

      user.name = name.trim();
    }

    if (phone !== undefined) {
      if (
        typeof phone !== "string" ||
        !/^[6-9]\d{9}$/.test(phone)
      ) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid 10-digit Indian phone number"
        });
      }

      user.phone = phone;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role
      }
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update profile",
      error: error.message
    });
  }
};



module.exports = {
  getMyProfile,
  updateMyProfile,
};



// const User = require("../models/User");

// // Get logged-in user's profile
// const getMyProfile = async (req, res) => {
//   try {
//     const user = await User.findById(req.user.userId);

//     if (!user || !user.isActive) {
//       return res.status(403).json({
//         success: false,
//         message: "Your account is not active"
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       message: "Profile fetched successfully",
//       user: {
//         id: user._id,
//         name: user.name,
//         email: user.email,
//         phone: user.phone,
//         role: user.role,
//         accountStatus: user.accountStatus
//       }
//     });

//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: "Failed to fetch profile",
//       error: error.message
//     });
//   }
// };


// // Update logged-in user's profile
// const updateMyProfile = async (req, res) => {
//   try {
//     const { name, phone } = req.body;

//     const user = await User.findById(req.user.userId);

//     if (!user || !user.isActive) {
//       return res.status(403).json({
//         success: false,
//         message: "Your account is not active"
//       });
//     }

//     // Validate name
//     if (name !== undefined) {
//       if (typeof name !== "string" ||
//           name.trim().length < 3 ||
//           name.trim().length > 50) {
//         return res.status(400).json({
//           success: false,
//           message: "Name must be between 3 and 50 characters"
//         });
//       }

//       user.name = name.trim();
//     }

//     // Validate phone
//     if (phone !== undefined) {
//       if (
//         typeof phone !== "string" ||
//         !/^[6-9]\d{9}$/.test(phone)
//       ) {
//         return res.status(400).json({
//           success: false,
//           message: "Enter a valid 10-digit Indian phone number"
//         });
//       }

//       user.phone = phone;
//     }

//     await user.save();

//     return res.status(200).json({
//       success: true,
//       message: "Profile updated successfully",
//       user: {
//         id: user._id,
//         name: user.name,
//         email: user.email,
//         phone: user.phone,
//         role: user.role
//       }
//     });

//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: "Failed to update profile",
//       error: error.message
//     });
//   }
// };


// // Get all users (Admin only)
// const getAllUsers = async (req, res) => {
//   try {
//     const users = await User.find()
//       .select("-password")
//       .sort({ createdAt: -1 });

//     return res.status(200).json({
//       success: true,
//       count: users.length,
//       users
//     });

//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: "Failed to fetch users",
//       error: error.message
//     });
//   }
// };


// // Get user by ID (Admin only)
// const getUserById = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!/^[0-9a-fA-F]{24}$/.test(id)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid user ID"
//       });
//     }

//     const user = await User.findById(id).select("-password");

//     if (!user) {
//       return res.status(404).json({
//         success: false,
//         message: "User not found"
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       user
//     });

//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: "Failed to fetch user",
//       error: error.message
//     });
//   }
// };

// // Activate or deactivate user (Admin only)
// const updateUserStatus = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { isActive } = req.body;

//     if (!/^[0-9a-fA-F]{24}$/.test(id)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid user ID"
//       });
//     }

//     if (typeof isActive !== "boolean") {
//       return res.status(400).json({
//         success: false,
//         message: "isActive must be true or false"
//       });
//     }

//     // Prevent admin from deactivating their own account
//     if (id === req.user.userId && isActive === false) {
//       return res.status(400).json({
//         success: false,
//         message: "You cannot deactivate your own account"
//       });
//     }

//     const user = await User.findByIdAndUpdate(
//       id,
//       { isActive },
//       { new: true, runValidators: true }
//     ).select("-password");

//     if (!user) {
//       return res.status(404).json({
//         success: false,
//         message: "User not found"
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       message: "User status updated successfully",
//       user
//     });

//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: "Failed to update user status",
//       error: error.message
//     });
//   }
// };


// // Change user role (Admin only)
// const updateUserRole = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { role } = req.body;

//     const allowedRoles = [
//       "ADMIN",
//       "EV_OWNER",
//       "STATION_OPERATOR",
//       "MAINTENANCE_TECHNICIAN",
//       "OPERATIONS_MANAGER"
//     ];

//     if (!/^[0-9a-fA-F]{24}$/.test(id)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid user ID"
//       });
//     }

//     if (!allowedRoles.includes(role)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid user role"
//       });
//     }

//     // Prevent changing your own role
//     if (id === req.user.userId) {
//       return res.status(400).json({
//         success: false,
//         message: "You cannot change your own role"
//       });
//     }

//     const user = await User.findByIdAndUpdate(
//       id,
//       { role },
//       { new: true, runValidators: true }
//     ).select("-password");

//     if (!user) {
//       return res.status(404).json({
//         success: false,
//         message: "User not found"
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       message: "User role updated successfully",
//       user
//     });

//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: "Failed to update user role",
//       error: error.message
//     });
//   }
// };

// //approve user registrations
// const updateUserApproval = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { accountStatus } = req.body;

//     // 1. Validate user ID
//     if (!/^[0-9a-fA-F]{24}$/.test(id)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid user ID",
//       });
//     }

//     // 2. Validate approval status
//     const allowedStatuses = ["APPROVED", "REJECTED"];

//     if (!allowedStatuses.includes(accountStatus)) {
//       return res.status(400).json({
//         success: false,
//         message: "Status must be APPROVED or REJECTED",
//       });
//     }

//     // 3. Find user
//     const user = await User.findById(id);

//     if (!user) {
//       return res.status(404).json({
//         success: false,
//         message: "User not found",
//       });
//     }

//     // 4. Only staff accounts need Admin approval
//     const staffRoles = [
//       "STATION_OPERATOR",
//       "MAINTENANCE_TECHNICIAN",
//       "OPERATIONS_MANAGER",
//     ];

//     if (!staffRoles.includes(user.role)) {
//       return res.status(400).json({
//         success: false,
//         message: "Only staff accounts require Admin approval",
//       });
//     }

//     // 5. Only pending accounts can be approved/rejected
//     if (user.accountStatus !== "PENDING") {
//       return res.status(400).json({
//         success: false,
//         message: `This account is already ${user.accountStatus}`,
//       });
//     }

//     // 6. Update account status
//     user.accountStatus = accountStatus;

//     await user.save();

//     return res.status(200).json({
//       success: true,
//       message:
//         accountStatus === "APPROVED"
//           ? "User approved successfully"
//           : "User rejected successfully",
//       user: {
//         id: user._id,
//         name: user.name,
//         email: user.email,
//         role: user.role,
//         accountStatus: user.accountStatus,
//         isActive: user.isActive,
//       },
//     });

//   } catch (error) {
//     console.error("Update approval error:", error.message);

//     return res.status(500).json({
//       success: false,
//       message: "Failed to update user approval",
//     });
//   }
// };


// module.exports = {
//   getMyProfile,
//   updateMyProfile,
//   getAllUsers,
//   getUserById,
//   updateUserStatus,
//   updateUserRole,
//   updateUserApproval
// };