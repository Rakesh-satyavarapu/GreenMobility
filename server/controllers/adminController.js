const mongoose = require("mongoose");
const AuditLog = require("../models/AuditLog");
const createAuditLog = require("../utils/createAuditLog");
const User = require("../models/User");
const Station = require("../models/Station");
const Charger = require("../models/Charger");
const Booking = require("../models/Booking");
const ChargingSession = require("../models/ChargingSession");
const Payment = require("../models/Payment");
const MaintenanceTicket = require("../models/MaintenanceTicket");
const emitEvent = require("../sockets/socketEvents");

const staffRoles = [
  "STATION_OPERATOR",
  "MAINTENANCE_TECHNICIAN",
  "OPERATIONS_MANAGER",
];

// Escape user input before using it in a regular expression
const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// --------------------------------------------------
// 1. ADMIN DASHBOARD
// GET /api/admin/dashboard
// --------------------------------------------------

const getAdminDashboard = async (req, res) => {
  try {
    const [
      totalUsers,
      totalEVOwners,
      totalOperators,
      totalTechnicians,
      totalManagers,
      pendingStaff,
      pendingStaffList,
      recentActivities,
      approvedStaff,
      inactiveStaff,
      totalStations,
      activeStations,
      inactiveStations,
      totalChargers,
      activeChargers,
      availableChargers,
      faultyChargers,
      maintenanceChargers,
      pendingBookings,
      confirmedBookings,
      completedBookings,
      activeSessions,
      successfulPayments,
      openTickets,
      inProgressTickets,
      resolvedTickets,
    ] = await Promise.all([
      User.countDocuments(),

      User.countDocuments({ role: "EV_OWNER" }),

      User.countDocuments({ role: "STATION_OPERATOR" }),

      User.countDocuments({ role: "MAINTENANCE_TECHNICIAN" }),

      User.countDocuments({ role: "OPERATIONS_MANAGER" }),

      User.countDocuments({
        role: { $in: staffRoles },
        accountStatus: "PENDING",
      }),

      User.find({
        role: { $in: staffRoles },
        accountStatus: "PENDING",
      })
        .select("name email phone role createdAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),

      AuditLog.find()
        .populate("userId", "name role")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),

      User.countDocuments({
        role: { $in: staffRoles },
        accountStatus: "APPROVED",
        isActive: true,
      }),

      User.countDocuments({
        role: { $in: staffRoles },
        isActive: false,
      }),

      Station.countDocuments(),

      Station.countDocuments({ isActive: true }),

      Station.countDocuments({ isActive: false }),

      Charger.countDocuments(),

      Charger.countDocuments({ isActive: true }),

      // Available chargers
      Charger.countDocuments({
        isActive: true,
        status: "AVAILABLE",
      }),

      // Faulty chargers
      Charger.countDocuments({
        isActive: true,
        status: "FAULTY",
      }),

      // Chargers under maintenance
      Charger.countDocuments({
        isActive: true,
        status: "UNDER_MAINTENANCE",
      }),

      Booking.countDocuments({ status: "PENDING_PAYMENT" }),

      Booking.countDocuments({
        status: { $in: ["CONFIRMED", "CHECKED_IN"] },
      }),

      Booking.countDocuments({ status: "COMPLETED" }),

      ChargingSession.countDocuments({ status: "ACTIVE" }),

      Payment.countDocuments({ status: "SUCCESS" }),

      MaintenanceTicket.countDocuments({ status: "OPEN" }),

      MaintenanceTicket.countDocuments({ status: "IN_PROGRESS" }),

      MaintenanceTicket.countDocuments({ status: "RESOLVED" }),
    ]);

    return res.status(200).json({
      success: true,

      dashboard: {
        users: {
          total: totalUsers,
          evOwners: totalEVOwners,
          operators: totalOperators,
          technicians: totalTechnicians,
          operationsManagers: totalManagers,
        },

        staff: {
          pending: pendingStaff,
          approved: approvedStaff,
          inactive: inactiveStaff,
        },

        pendingStaffList,
        recentActivities,

        stations: {
          total: totalStations,
          active: activeStations,
          inactive: inactiveStations,
        },

        chargers: {
          total: totalChargers,
          active: activeChargers,
          available: availableChargers,
          faulty: faultyChargers,
          underMaintenance: maintenanceChargers,
          other: Math.max(
            0,
            activeChargers -
              availableChargers -
              faultyChargers -
              maintenanceChargers
          ),
        },

        bookings: {
          pendingPayment: pendingBookings,
          confirmed: confirmedBookings,
          completed: completedBookings,
        },

        activeSessions,

        successfulPayments,

        maintenance: {
          open: openTickets,
          inProgress: inProgressTickets,
          resolved: resolvedTickets,
        },
      },
    });
  } catch (error) {
    console.error("Admin dashboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load admin dashboard",
    });
  }
};

// Get all users (Admin only)
// Get all users with search, filters and pagination
// GET /api/admin/users
const getAllUsers = async (req, res) => {
  try {
    const {
      search,
      role,
      accountStatus,
      page = 1,
      limit = 10,
    } = req.query;

    const filter = {};

    // Role filter
    const allowedRoles = [
      "EV_OWNER",
      "STATION_OPERATOR",
      "MAINTENANCE_TECHNICIAN",
      "OPERATIONS_MANAGER",
      "ADMIN",
    ];

    if (role && role !== "ALL") {
      if (!allowedRoles.includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Invalid user role",
        });
      }

      filter.role = role;
    }

    // Account status filter
    const allowedStatuses = [
      "PENDING",
      "APPROVED",
      "REJECTED",
      "SUSPENDED",
    ];

    if (accountStatus && accountStatus !== "ALL") {
      if (!allowedStatuses.includes(accountStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid account status",
        });
      }

      filter.accountStatus = accountStatus;
    }

    // Search by name, email or phone
    if (search) {
      if (typeof search !== "string" || search.trim().length > 100) {
        return res.status(400).json({
          success: false,
          message: "Invalid search value",
        });
      }

      const searchRegex = new RegExp(
        escapeRegex(search.trim()),
        "i"
      );

      filter.$or = [
        { name: searchRegex },
        { email: searchRegex },
        { phone: searchRegex },
      ];
    }

    // Pagination validation
    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const pageLimit = Math.min(
      100,
      Math.max(1, parseInt(limit, 10) || 10)
    );

    const skip = (currentPage - 1) * pageLimit;

    // Fetch matching users and total count
    const [users, totalUsers] = await Promise.all([
      User.find(filter)
        .select("-password")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageLimit),

      User.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(totalUsers / pageLimit);

    return res.status(200).json({
      success: true,
      count: users.length,
      totalUsers,
      currentPage,
      totalPages,
      users,
    });

  } catch (error) {
    console.error("Get all users error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch users",
      error: error.message,
    });
  }
};

// Get user by ID (Admin only)
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID"
      });
    }

    const user = await User.findById(id).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    return res.status(200).json({
      success: true,
      user
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch user",
      error: error.message
    });
  }
};

// Remove user from station staff assignments
const removeStaffAssignments = async (userId) => {
  await Station.updateMany(
    {},
    {
      $pull: {
        "staff.operators": userId,
        "staff.technicians": userId
      }
    }
  );

  await Station.updateMany(
    { "staff.operationsManager": userId },
    {
      $set: {
        "staff.operationsManager": null
      }
    }
  );
};

// Activate or deactivate user (Admin only)

const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { accountStatus } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    if (!["APPROVED", "SUSPENDED"].includes(accountStatus)) {
      return res.status(400).json({
        success: false,
        message: "Account status must be APPROVED or SUSPENDED",
      });
    }

    if (
      id === req.user.userId &&
      accountStatus === "SUSPENDED"
    ) {
      return res.status(400).json({
        success: false,
        message: "You cannot suspend your own account",
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    user.accountStatus = accountStatus;
    user.isActive = accountStatus === "APPROVED";

    await user.save();

    // Remove station assignments when staff is suspended
    if (
      accountStatus === "SUSPENDED" &&
      staffRoles.includes(user.role)
    ) {
      await removeStaffAssignments(user._id);
    }

    await createAuditLog({
      userId: req.user.userId || req.user._id,
      action: accountStatus === "SUSPENDED"
        ? "USER_SUSPENDED"
        : "USER_ACTIVATED",
      entityType: "USER",
      entityId: user._id,
      description: `${user.name}'s account status changed to ${accountStatus}`,
      metadata: {
        previousStatus: accountStatus === "SUSPENDED" ? "APPROVED" : "SUSPENDED",
        newStatus: accountStatus,
      },
      ipAddress: req.ip,
    });

    emitEvent(req, "user:statusUpdated", {
      userId: user._id,
      role: user.role,
      accountStatus: user.accountStatus,
      isActive: user.isActive,
    });

    return res.status(200).json({
      success: true,
      message: `User ${accountStatus.toLowerCase()} successfully`,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error("Update user status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update user status",
      error: error.message,
    });
  }
};

// Change user role (Admin only)
const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    const allowedRoles = [
      "EV_OWNER",
      "STATION_OPERATOR",
      "MAINTENANCE_TECHNICIAN",
      "OPERATIONS_MANAGER"
    ];

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID"
      });
    }

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role. ADMIN cannot be assigned through this API."
      });
    }

    if (id === req.user.userId) {
      return res.status(400).json({
        success: false,
        message: "You cannot change your own role"
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

        
    const oldRole = user.role;

    if (oldRole !== role) {
      // Remove previous station assignments
      if (staffRoles.includes(oldRole)) {
        await removeStaffAssignments(user._id);
      }

      user.role = role;

      if (role === "EV_OWNER") {
        user.accountStatus = "APPROVED";
        user.isActive = true;
        user.professionalDetails = undefined;
      } else {
        // Every staff role requires fresh approval
        user.accountStatus = "PENDING";
        user.isActive = false;

        // Only technicians and managers retain professional details
        if (role === "STATION_OPERATOR") {
          user.professionalDetails = undefined;
        }
      }
    }

    await user.save();

    if (oldRole !== role) {
      await createAuditLog({
        userId: req.user.userId || req.user._id,
        action: "USER_ROLE_CHANGED",
        entityType: "USER",
        entityId: user._id,
        description: `Changed ${user.name}'s role from ${oldRole} to ${role}`,
        metadata: {
          previousRole: oldRole,
          newRole: role,
        },
        ipAddress: req.ip,
      });
    }

    emitEvent(req, "user:roleUpdated", {
      userId: user._id,
      previousRole: oldRole,
      newRole: user.role,
    });

    return res.status(200).json({
      success: true,
      message: "User role updated successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus,
        isActive: user.isActive,
      },
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update user role",
      error: error.message
    });
  }
};

// --------------------------------------------------
// 2. GET PENDING STAFF
// GET /api/admin/staff/pending
// --------------------------------------------------
const getPendingStaff = async (req, res) => {
  try {
    const staff = await User.find({
      role: { $in: staffRoles },
      accountStatus: "PENDING",
    })
      .select(
        "name email phone role accountStatus isActive professionalDetails createdAt"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: staff.length,
      staff,
    });
  } catch (error) {
    console.error("Get pending staff error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch pending staff",
    });
  }
};

// --------------------------------------------------
// 3. GET ALL STAFF
// GET /api/admin/staff
// Optional query: role, accountStatus, isActive, search
// --------------------------------------------------
const getAllStaff = async (req, res) => {
  try {
    const {
      role,
      accountStatus,
      isActive,
      search,
    } = req.query;

    const filter = {
      role: { $in: staffRoles },
    };

    if (role) {
      if (!staffRoles.includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Invalid staff role",
        });
      }

      filter.role = role;
    }

    if (accountStatus) {
      if (!["PENDING", "APPROVED", "REJECTED"].includes(accountStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid account status",
        });
      }

      filter.accountStatus = accountStatus;
    }

    if (isActive !== undefined) {
      if (!["true", "false"].includes(isActive)) {
        return res.status(400).json({
          success: false,
          message: "isActive must be true or false",
        });
      }

      filter.isActive = isActive === "true";
    }

    if (search) {
      if (typeof search !== "string" || search.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Invalid search value",
        });
      }

      const searchRegex = new RegExp(escapeRegex(search.trim()), "i");

      filter.$or = [
        { name: searchRegex },
        { email: searchRegex },
        { phone: searchRegex },
      ];
    }

    const staff = await User.find(filter)
      .select(
        "name email phone role accountStatus isActive professionalDetails createdAt updatedAt"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: staff.length,
      staff,
    });
  } catch (error) {
    console.error("Get all staff error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch staff",
    });
  }
};

// --------------------------------------------------
// 4. APPROVE STAFF
// PATCH /api/admin/staff/:id/approve
// --------------------------------------------------
const approveStaff = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff ID",
      });
    }

    const staff = await User.findOne({
      _id: id,
      role: { $in: staffRoles },
    });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }

    if (staff.accountStatus !== "PENDING") {
      return res.status(400).json({
        success: false,
        message: "Only pending staff applications can be approved",
      });
    }

    staff.accountStatus = "APPROVED";
    staff.isActive = true;

    await staff.save();

    await createAuditLog({
      userId: req.user.userId || req.user._id,
      action: "STAFF_APPROVED",
      entityType: "USER",
      entityId: staff._id,
      description: `Approved staff application for ${staff.name}`,
      metadata: { staffRole: staff.role },
      ipAddress: req.ip,
    });
    emitEvent(req, "staff:approved", {
      staffId: staff._id,
      role: staff.role,
    });

    return res.status(200).json({
      success: true,
      message: "Staff application approved successfully",
      staff: {
        id: staff._id,
        name: staff.name,
        email: staff.email,
        role: staff.role,
        accountStatus: staff.accountStatus,
        isActive: staff.isActive,
      },
    });
  } catch (error) {
    console.error("Approve staff error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to approve staff",
    });
  }
};

// --------------------------------------------------
// 5. REJECT STAFF
// PATCH /api/admin/staff/:id/reject
// --------------------------------------------------
const rejectStaff = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff ID",
      });
    }

    const staff = await User.findOne({
      _id: id,
      role: { $in: staffRoles },
    });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }

    if (staff.accountStatus !== "PENDING") {
      return res.status(400).json({
        success: false,
        message: "Only pending staff applications can be rejected",
      });
    }

    staff.accountStatus = "REJECTED";
    staff.isActive = false;

    await staff.save();

    await createAuditLog({
      userId: req.user.userId || req.user._id,
      action: "STAFF_REJECTED",
      entityType: "USER",
      entityId: staff._id,
      description: `Rejected staff application for ${staff.name}`,
      metadata: { staffRole: staff.role },
      ipAddress: req.ip,
    });

    emitEvent(req, "staff:rejected", {
      staffId: staff._id,
      role: staff.role,
    });

    return res.status(200).json({
      success: true,
      message: "Staff application rejected successfully",
    });
  } catch (error) {
    console.error("Reject staff error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reject staff",
    });
  }
};

//6.update staff
// Admin updates staff details
const updateStaff = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      name,
      email,
      phone,
      professionalDetails,
    } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff ID",
      });
    }

    const staff = await User.findById(id);

    if (!staff || !staffRoles.includes(staff.role)) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }

    // Update name
    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Name must contain 2 to 100 characters",
        });
      }

      staff.name = name.trim();
    }

    // Update email
    if (email !== undefined) {
      if (typeof email !== "string") {
        return res.status(400).json({
          success: false,
          message: "Invalid email address",
        });
      }

      const normalizedEmail = email.trim().toLowerCase();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Invalid email address",
        });
      }

      const duplicate = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: id },
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Email already registered",
        });
      }

      staff.email = normalizedEmail;
    }

    // Update phone
    if (phone !== undefined) {
      if (
        phone !== "" &&
        (
          typeof phone !== "string" ||
          !/^[0-9]{10}$/.test(phone)
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Phone number must contain exactly 10 digits",
        });
      }

      staff.phone = phone || undefined;
    }

    // Professional details are only for technicians and managers
    const requiresProfessionalDetails = [
      "MAINTENANCE_TECHNICIAN",
      "OPERATIONS_MANAGER",
    ].includes(staff.role);

    if (professionalDetails !== undefined) {
      if (!requiresProfessionalDetails) {
        return res.status(400).json({
          success: false,
          message: "Professional details are not applicable to operators",
        });
      }

      if (
        !professionalDetails ||
        typeof professionalDetails !== "object" ||
        Array.isArray(professionalDetails)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid professional details",
        });
      }

      const {
        qualification,
        specialization,
        experienceYears,
        certifications,
        address,
      } = professionalDetails;

      if (
        typeof qualification !== "string" ||
        !qualification.trim() ||
        typeof specialization !== "string" ||
        !specialization.trim() ||
        typeof address !== "string" ||
        !address.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Qualification, specialization and address are required",
        });
      }

      if (
        experienceYears === undefined ||
        !Number.isInteger(Number(experienceYears)) ||
        Number(experienceYears) < 0 ||
        Number(experienceYears) > 60
      ) {
        return res.status(400).json({
          success: false,
          message: "Enter valid experience years",
        });
      }

      if (
        certifications !== undefined &&
        (
          !Array.isArray(certifications) ||
          certifications.some(
            item => typeof item !== "string" || !item.trim()
          )
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid certifications",
        });
      }

      staff.professionalDetails = {
        qualification: qualification.trim(),
        specialization: specialization.trim(),
        experienceYears: Number(experienceYears),
        certifications: certifications || [],
        address: address.trim(),
      };
    }

    await staff.save();
    emitEvent(req, "staff:updated", {
      staffId: staff._id,
    });

    return res.status(200).json({
      success: true,
      message: "Staff details updated successfully",
      staff: {
        _id: staff._id,
        name: staff.name,
        email: staff.email,
        phone: staff.phone,
        role: staff.role,
        accountStatus: staff.accountStatus,
        isActive: staff.isActive,
        professionalDetails: staff.professionalDetails,
      },
    });

  } catch (error) {
    console.error("Update staff error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update staff details",
    });
  }
};

module.exports = {
  // Dashboard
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
};