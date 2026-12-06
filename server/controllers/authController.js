const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const emitEvent = require("../sockets/socketEvents");

// Cookie configuration
const isProduction = process.env.NODE_ENV === "production";

const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "none",
  maxAge: 7 * 60 * 60 * 1000,
  path: "/",
};


// Email validation
const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

// Phone validation (Indian 10-digit number)
const isValidPhone = (phone) => {
  return /^[6-9]\d{9}$/.test(phone);
};

//register
const register = async (req, res) => {
  try {
    let {
      name,
      email,
      phone,
      password,
      role,
      professionalDetails,
    } = req.body;

    // 1. Required fields
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
    }

    // 2. Name validation
    if (typeof name !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid name",
      });
    }

    name = name.trim();

    if (name.length < 2 || name.length > 50) {
      return res.status(400).json({
        success: false,
        message: "Name must contain 2 to 50 characters",
      });
    }

    // 3. Email validation
    if (typeof email !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid email address",
      });
    }

    email = email.trim().toLowerCase();

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    // 4. Phone validation
    if (phone !== undefined && phone !== "") {
      if (typeof phone !== "string") {
        return res.status(400).json({
          success: false,
          message: "Invalid phone number",
        });
      }

      phone = phone.trim();

      if (!isValidPhone(phone)) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid phone number",
        });
      }
    } else {
      phone = undefined;
    }

    // 5. Password validation
    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 72
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 8 to 72 characters",
      });
    }

    // 6. Role validation
    const allowedRoles = [
      "EV_OWNER",
      "STATION_OPERATOR",
      "MAINTENANCE_TECHNICIAN",
      "OPERATIONS_MANAGER",
    ];

    const assignedRole = role || "EV_OWNER";

    if (!allowedRoles.includes(assignedRole)) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration role. Admin registration is not allowed.",
      });
    }

    // 7. Validate professional details only for
    // Maintenance Technicians and Operations Managers
    let savedProfessionalDetails;

    if (
      assignedRole === "MAINTENANCE_TECHNICIAN" ||
      assignedRole === "OPERATIONS_MANAGER"
    ) {
      if (
        !professionalDetails ||
        typeof professionalDetails !== "object" ||
        Array.isArray(professionalDetails)
      ) {
        return res.status(400).json({
          success: false,
          message: "Professional details are required",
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

      savedProfessionalDetails = {
        qualification: qualification.trim(),
        specialization: specialization.trim(),
        experienceYears: Number(experienceYears),
        certifications: certifications || [],
        address: address.trim(),
      };
    }

    // 8. Determine account status
    const accountStatus =
      assignedRole === "EV_OWNER" ? "APPROVED" : "PENDING";

    const isActive = assignedRole === "EV_OWNER";

    // 9. Check existing user
    const existingUser = await User.findOne({ email });
    const existingPhoneUser = phone
      ? await User.findOne({ phone })
      : null;

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already exists",
      });
    }

    if (existingPhoneUser) {
      return res.status(409).json({
        success: false,
        message: "Phone number already exists",
      });
    }

    // 10. Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 11. Create user
    const createdUser = await User.create({
      name,
      email,
      phone,
      password: hashedPassword,
      role: assignedRole,
      accountStatus,
      isActive,
      professionalDetails: savedProfessionalDetails,
    });

    // 12. Generate JWT only for approved accounts
    if (createdUser.accountStatus === "APPROVED") {
      const token = jwt.sign(
        {
          userId: createdUser._id,
          role: createdUser.role,
        },
        process.env.JWT_SECRET,
        { expiresIn: "7h" }
      );

      res.cookie("token", token, cookieOptions);
    }

    emitEvent(req, "user:registered", {
      userId: createdUser._id,
      role: createdUser.role,
      accountStatus: createdUser.accountStatus,
    });

    // 13. Response
    return res.status(201).json({
      success: true,
      message:
        accountStatus === "APPROVED"
          ? "Registration successful"
          : "Registration submitted. Waiting for Admin approval.",

      user: {
        id: createdUser._id,
        name: createdUser.name,
        email: createdUser.email,
        role: createdUser.role,
        accountStatus: createdUser.accountStatus,
        isActive: createdUser.isActive,
      },
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already exists",
      });
    }

    console.error("Register error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Registration failed",
    });
  }
};

// Login
const login = async (req, res) => {
  try {
    let { email, password } = req.body;

    // 1. Required field validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // 2. Email validation
    if (typeof email !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid email format",
      });
    }

    email = email.trim().toLowerCase();

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    // 3. Find user
    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // 4. Check account active status
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Contact Admin.",
      });
    }

    // 5. Verify password
    const result = await bcrypt.compare(password, user.password);

    if (!result) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // 6. Check Admin approval
    if (user.accountStatus !== "APPROVED") {
      return res.status(403).json({
        success: false,
        message:
          user.accountStatus === "PENDING"
            ? "Your account is waiting for Admin approval."
            : "Your account has been rejected. Contact Admin.",
      });
    }

    // 7. Generate JWT only for approved users
    const token = jwt.sign(
      {
        userId: user._id,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7h" }
    );

    // 8. Store JWT in HTTP-only cookie
    res.cookie("token", token, cookieOptions);

    emitEvent(req, "user:loggedIn", {
      userId: user._id,
      role: user.role,
    });

    // 9. Response
    return res.status(200).json({
      success: true,
      message: "Login successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus,
      },
    });

  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
};

// Logout
const logout = (req, res) => {
  res.clearCookie("token", cookieOptions);

  emitEvent(req, "user:loggedOut", {});

  return res.status(200).json({
    success: true,
    message: "Logout successful",
  });
};

//current user
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select(
      "name email phone role accountStatus isActive"
    );

    if (!user || !user.isActive || user.accountStatus !== "APPROVED") {
      return res.status(401).json({
        success: false,
        message: "User account is not active or approved",
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to fetch user details",
    });
  }
};

module.exports = {register,login,logout,getMe};




