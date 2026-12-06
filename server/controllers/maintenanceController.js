const crypto = require("crypto");
const Station = require("../models/Station");
const mongoose = require("mongoose");

const MaintenanceTicket = require("../models/MaintenanceTicket");
const User = require("../models/User");
const Charger = require("../models/Charger");
const ChargingSession = require("../models/ChargingSession");
const ChargerStatusHistory = require("../models/ChargerStatusHistory");

// ==========================================
// 1. GET ALL MAINTENANCE TICKETS (ADMIN)
// ==========================================

const getAllMaintenanceTickets = async (req, res) => {
  try {
    const {
      status,
      priority,
      search,
      page = 1,
      limit = 10,
    } = req.query;

    const filter = {};

    if (status && status !== "ALL") {
      filter.status = status;
    }

    if (priority && priority !== "ALL") {
      filter.priority = priority;
    }

    if (search) {
      filter.ticketNumber = {
        $regex: search,
        $options: "i",
      };
    }

    const currentPage = Math.max(1, Number(page));
    const pageLimit = Math.min(100, Math.max(1, Number(limit)));
    const skip = (currentPage - 1) * pageLimit;

    const [tickets, totalTickets] = await Promise.all([
      MaintenanceTicket.find(filter)
        .populate("chargerId", "chargerCode connectorType powerKW status")
        .populate({
          path: "stationId",
          select: "stationCode name address staff",
          populate: {
            path: "staff.technicians",
            select: "name email phone role accountStatus isActive",
          },
        })
        .populate("reportedBy", "name email phone")
        .populate("assignedTechnician", "name email phone")
        .sort({ reportedAt: -1 })
        .skip(skip)
        .limit(pageLimit),

      MaintenanceTicket.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      count: tickets.length,
      totalTickets,
      currentPage,
      totalPages: Math.ceil(totalTickets / pageLimit),
      tickets,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch maintenance tickets",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET SINGLE MAINTENANCE TICKET (ADMIN)
// ==========================================

const getMaintenanceTicketById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance ticket ID",
      });
    }

    const ticket = await MaintenanceTicket.findById(id)
      .populate("chargerId", "chargerCode connectorType powerKW status")
      .populate("stationId", "stationCode name address")
      .populate("reportedBy", "name email phone")
      .populate("assignedTechnician", "name email phone professionalDetails");

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Maintenance ticket not found",
      });
    }

    res.status(200).json({
      success: true,
      ticket,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch maintenance ticket",
      error: error.message,
    });
  }
};

// ==========================================
// 3. ASSIGN TECHNICIAN (ADMIN)
// ==========================================

const assignTechnician = async (req, res) => {
  try {
    const { id } = req.params;
    const { technicianId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance ticket ID",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(technicianId)) {
      return res.status(400).json({
        success: false,
        message: "Valid technician ID is required",
      });
    }

    const ticket = await MaintenanceTicket.findById(id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Maintenance ticket not found",
      });
    }

    if (["RESOLVED", "CLOSED"].includes(ticket.status)) {
      return res.status(400).json({
        success: false,
        message: "Cannot assign a technician to a resolved or closed ticket",
      });
    }

    // Verify technician is approved and active
    const technician = await User.findOne({
      _id: technicianId,
      role: "MAINTENANCE_TECHNICIAN",
      accountStatus: "APPROVED",
      isActive: true,
    }).select("name email phone");

    if (!technician) {
      return res.status(404).json({
        success: false,
        message: "Approved and active technician not found",
      });
    }

    // Check whether technician belongs to this ticket's station
    const isStationTechnician = await Station.exists({
      _id: ticket.stationId,
      isActive: true,
      "staff.technicians": technician._id,
    });

    ticket.assignedTechnician = technician._id;
    await ticket.save();

    const updatedTicket = await MaintenanceTicket.findById(ticket._id)
      .populate("assignedTechnician", "name email phone")
      .populate("chargerId", "chargerCode connectorType powerKW status")
      .populate("stationId", "stationCode name");

    return res.status(200).json({
      success: true,
      message: isStationTechnician
        ? "Station technician assigned successfully"
        : "External station technician assigned successfully",
      assignmentType: isStationTechnician ? "STATION_TECHNICIAN" : "OTHER_STATION_TECHNICIAN",
      ticket: updatedTicket,
    });

  } catch (error) {
    console.error("Assign technician error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to assign technician",
      error: error.message,
    });
  }
};


// ==========================================
// 4. CLOSE RESOLVED TICKET (ADMIN)
// ==========================================

const closeMaintenanceTicket = async (req, res) => {
  let mongoSession;

  try {
    // 1. Authorization
    if (req.user?.role !== "ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Only admins can close maintenance tickets",
      });
    }

    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance ticket ID",
      });
    }

    mongoSession = await mongoose.startSession();

    let closedTicketId;

    await mongoSession.withTransaction(async () => {
      // 2. Find ticket
      const ticket = await MaintenanceTicket.findById(id)
        .session(mongoSession);

      if (!ticket) {
        const error = new Error("Maintenance ticket not found");
        error.statusCode = 404;
        throw error;
      }

      if (ticket.status !== "RESOLVED") {
        const error = new Error(
          "Only resolved tickets can be closed"
        );
        error.statusCode = 400;
        throw error;
      }

      if (
        typeof ticket.resolutionNotes !== "string" ||
        !ticket.resolutionNotes.trim()
      ) {
        const error = new Error(
          "Resolution notes are required before closing"
        );
        error.statusCode = 400;
        throw error;
      }

      // 3. Lock charger
      const charger = await Charger.findOneAndUpdate(
        {
          _id: ticket.chargerId,
          isActive: true,
        },
        {
          $inc: { bookingVersion: 1 },
        },
        {
          new: true,
          session: mongoSession,
        }
      );

      if (!charger) {
        const error = new Error(
          "Associated active charger not found"
        );
        error.statusCode = 404;
        throw error;
      }

      // 4. Verify station
      const station = await Station.findOne({
        _id: charger.stationId,
        isActive: true,
      }).session(mongoSession);

      if (!station) {
        const error = new Error("Associated station is inactive");
        error.statusCode = 409;
        throw error;
      }

      // 5. Check active charging session
      const activeSession = await ChargingSession.exists({
        chargerId: charger._id,
        status: "ACTIVE",
      }).session(mongoSession);

      if (
        charger.status === "CHARGING" ||
        activeSession
      ) {
        const error = new Error(
          "Cannot close maintenance ticket while the charger has an active charging session"
        );
        error.statusCode = 409;
        throw error;
      }

      // 6. Close ticket
      ticket.status = "CLOSED";

      await ticket.save({
        session: mongoSession,
      });

      // 7. Check other unresolved tickets
      const anotherOpenTicket = await MaintenanceTicket.exists({
        _id: { $ne: ticket._id },
        chargerId: charger._id,
        status: {
          $in: ["OPEN", "IN_PROGRESS", "RESOLVED"],
        },
      }).session(mongoSession);

      // 8. Restore charger only if no other unresolved ticket exists
      if (
        !anotherOpenTicket &&
        charger.isActive &&
        (
          charger.status === "UNDER_MAINTENANCE" ||
          charger.status === "FAULTY"
        )
      ) {
        const previousStatus = charger.status;
        const newStatus = "AVAILABLE";

        charger.status = newStatus;
        charger.lastStatusChangedAt = new Date();

        await charger.save({
          session: mongoSession,
        });

        // 9. Record status history
        const history = new ChargerStatusHistory({
          chargerId: charger._id,
          previousStatus,
          newStatus,
          changedBy: req.user.userId,
          reason: `Maintenance ticket ${ticket.ticketNumber} closed and charger verified by admin`,
        });

        await history.save({
          session: mongoSession,
        });
      }

      closedTicketId = ticket._id;
    });

    // 10. Fetch updated ticket
    const updatedTicket = await MaintenanceTicket.findById(
      closedTicketId
    )
      .populate("chargerId", "chargerCode connectorType powerKW status")
      .populate("stationId", "stationCode name")
      .populate("assignedTechnician", "name email")
      .populate("reportedBy", "name email");

    return res.status(200).json({
      success: true,
      message: "Maintenance ticket verified and closed successfully",
      ticket: updatedTicket,
    });

  } catch (error) {
    console.error("Close maintenance ticket error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to close maintenance ticket",
    });

  } finally {
    if (mongoSession) {
      await mongoSession.endSession();
    }
  }
};


// const closeMaintenanceTicket = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid maintenance ticket ID",
//       });
//     }

//     const ticket = await MaintenanceTicket.findById(id);

//     if (!ticket) {
//       return res.status(404).json({
//         success: false,
//         message: "Maintenance ticket not found",
//       });
//     }

//     if (ticket.status !== "RESOLVED") {
//       return res.status(400).json({
//         success: false,
//         message: "Only resolved tickets can be closed",
//       });
//     }

//     if (!ticket.resolutionNotes || !ticket.resolutionNotes.trim()) {
//       return res.status(400).json({
//         success: false,
//         message: "Resolution notes are required before closing",
//       });
//     }

//     const charger = await Charger.findById(ticket.chargerId);

//     if (!charger) {
//       return res.status(404).json({
//         success: false,
//         message: "Associated charger not found",
//       });
//     }

//     if (charger.status === "CHARGING") {
//       return res.status(400).json({
//         success: false,
//         message: "Cannot close ticket while charger is charging",
//       });
//     }

//     ticket.status = "CLOSED";
//     await ticket.save();

//     // Do not overwrite a charger that has another unresolved
//     // maintenance ticket or is otherwise faulty/inactive.

//     const anotherOpenTicket = await MaintenanceTicket.exists({
//       _id: { $ne: ticket._id },
//       chargerId: charger._id,
//       status: { $in: ["OPEN", "IN_PROGRESS", "RESOLVED"] },
//     });

//     if (
//       !anotherOpenTicket &&
//       charger.isActive &&
//       charger.status === "UNDER_MAINTENANCE"
//     ) {
//       charger.status = "AVAILABLE";
//       charger.lastStatusChangedAt = new Date();
//       await charger.save();
//     }

//     const updatedTicket = await MaintenanceTicket.findById(ticket._id)
//       .populate("chargerId", "chargerCode status")
//       .populate("stationId", "stationCode name")
//       .populate("assignedTechnician", "name email");

//     res.status(200).json({
//       success: true,
//       message: "Maintenance ticket verified and closed successfully",
//       ticket: updatedTicket,
//     });
//   } catch (error) {
//     res.status(500).json({
//       success: false,
//       message: "Failed to close maintenance ticket",
//       error: error.message,
//     });
//   }
// };


// ==========================================
// 5. GET TECHNICIAN'S ASSIGNED TICKETS
// ==========================================

const getMyMaintenanceTickets = async (req, res) => {
  try {
    const { status } = req.query;

    const filter = {
      assignedTechnician: req.user.userId,
    };

    if (status && status !== "ALL") {
      filter.status = status;
    }

    const tickets = await MaintenanceTicket.find(filter)
      .populate("chargerId", "chargerCode connectorType powerKW status")
      .populate("stationId", "stationCode name address")
      .populate("reportedBy", "name email")
      .sort({ reportedAt: -1 });

    res.status(200).json({
      success: true,
      count: tickets.length,
      tickets,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch assigned maintenance tickets",
      error: error.message,
    });
  }
};


// ==========================================
// MANAGER: GET MAINTENANCE TICKETS
// Only tickets from manager's assigned stations
// ==========================================

const getManagerMaintenanceTickets = async (req, res) => {
  try {
    const {
      status = "ALL",
      priority = "ALL",
      search = "",
      page = 1,
      limit = 10,
      stationId,
    } = req.query;

    // 1. Find stations assigned to this manager
    const stations = await Station.find({
      "staff.operationsManager": req.user.userId,
      isActive: true,
    }).select("_id");

    const stationIds = stations.map((station) => station._id);

    if (stationIds.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        totalTickets: 0,
        currentPage: 1,
        totalPages: 0,
        tickets: [],
      });
    }

    // 2. Build filter
    const filter = {
      stationId: { $in: stationIds },
    };

    if (status !== "ALL") {
      filter.status = status;
    }

    if (priority !== "ALL") {
      filter.priority = priority;
    }

    if (stationId) {
      if (!mongoose.Types.ObjectId.isValid(stationId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid station ID",
        });
      }

      const assignedStation = stationIds.some(
        (id) => id.toString() === stationId
      );

      if (!assignedStation) {
        return res.status(403).json({
          success: false,
          message: "You are not assigned to this station",
        });
      }

      filter.stationId = stationId;
    }

    if (search.trim()) {
      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        {
          ticketNumber: {
            $regex: escapedSearch,
            $options: "i",
          },
        },
        {
          title: {
            $regex: escapedSearch,
            $options: "i",
          },
        },
      ];
    }

    // 3. Pagination
    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const pageLimit = Math.min(
      100,
      Math.max(1, parseInt(limit, 10) || 10)
    );

    const skip = (currentPage - 1) * pageLimit;

    // 4. Fetch tickets
    const [tickets, totalTickets] = await Promise.all([
      MaintenanceTicket.find(filter)
        .populate("chargerId", "chargerCode connectorType powerKW status")
        .populate("stationId", "stationCode name address isActive")
        .populate("reportedBy", "name email")
        .populate("assignedTechnician", "name email phone")
        .sort({ reportedAt: -1 })
        .skip(skip)
        .limit(pageLimit),

      MaintenanceTicket.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: tickets.length,
      totalTickets,
      currentPage,
      totalPages: Math.ceil(totalTickets / pageLimit),
      tickets,
    });
  } catch (error) {
    console.error("Manager maintenance tickets error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch maintenance tickets",
      error: error.message,
    });
  }
};


// ==========================================
// 6. START MAINTENANCE WORK
// ==========================================

const startMaintenanceWork = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance ticket ID",
      });
    }

    const ticket = await MaintenanceTicket.findOne({
      _id: id,
      assignedTechnician: req.user.userId,
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Assigned maintenance ticket not found",
      });
    }

    if (ticket.status !== "OPEN") {
      return res.status(400).json({
        success: false,
        message: "Only OPEN tickets can be started",
      });
    }

    ticket.status = "IN_PROGRESS";
    await ticket.save();

    res.status(200).json({
      success: true,
      message: "Maintenance work started successfully",
      ticket,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to start maintenance work",
      error: error.message,
    });
  }
};

// ==========================================
// 7. RESOLVE MAINTENANCE TICKET
// ==========================================

const resolveMaintenanceTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { resolutionNotes } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance ticket ID",
      });
    }

    if (
      typeof resolutionNotes !== "string" ||
      !resolutionNotes.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Resolution notes are required",
      });
    }

    const ticket = await MaintenanceTicket.findOne({
      _id: id,
      assignedTechnician: req.user.userId,
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Assigned maintenance ticket not found",
      });
    }

    if (ticket.status !== "IN_PROGRESS") {
      return res.status(400).json({
        success: false,
        message: "Only IN_PROGRESS tickets can be resolved",
      });
    }

    ticket.resolutionNotes = resolutionNotes.trim();
    ticket.status = "RESOLVED";
    ticket.resolvedAt = new Date();

    await ticket.save();

    res.status(200).json({
      success: true,
      message: "Maintenance work marked as resolved. Waiting for admin verification.",
      ticket,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to resolve maintenance ticket",
      error: error.message,
    });
  }
};



// ==========================================
// 8. REPORT CHARGER FAULT
// ==========================================

const reportMaintenanceTicket = async (req, res) => {
  let mongoSession;

  try {
    // 1. Authorization
    if (!["ADMIN", "STATION_OPERATOR"].includes(req.user?.role)) {
      return res.status(403).json({
        success: false,
        message: "Only admins and station operators can report charger faults",
      });
    }

    // 2. Input validation
    const {
      chargerId,
      title,
      description,
      priority = "MEDIUM",
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(chargerId)) {
      return res.status(400).json({
        success: false,
        message: "Valid charger ID is required",
      });
    }

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 120 ||
      typeof description !== "string" ||
      !description.trim() ||
      description.trim().length > 3000
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Provide a valid title (maximum 120 characters) and description (maximum 3000 characters)",
      });
    }

    const allowedPriorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

    if (
      typeof priority !== "string" ||
      !allowedPriorities.includes(priority)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance priority",
      });
    }

    // 3. Start transaction
    mongoSession = await mongoose.startSession();

    let createdTicketId;

    await mongoSession.withTransaction(async () => {
      // 4. Lock charger using bookingVersion
      const charger = await Charger.findOneAndUpdate(
        {
          _id: chargerId,
          isActive: true,
          status: { $ne: "INACTIVE" },
        },
        {
          $inc: { bookingVersion: 1 },
        },
        {
          new: true,
          session: mongoSession,
        }
      );

      if (!charger) {
        const error = new Error("Active charger not found");
        error.statusCode = 404;
        throw error;
      }

      // 5. Verify station
      const station = await Station.findOne({
        _id: charger.stationId,
        isActive: true,
      }).session(mongoSession);

      if (!station) {
        const error = new Error("Active station not found");
        error.statusCode = 404;
        throw error;
      }

      // 6. Verify operator assignment
      if (req.user.role === "STATION_OPERATOR") {
        const operators = station.staff?.operators || [];

        const isAssigned = operators.some(
          (operatorId) =>
            operatorId.toString() === req.user.userId.toString()
        );

        if (!isAssigned) {
          const error = new Error(
            "You are not assigned to this station"
          );
          error.statusCode = 403;
          throw error;
        }
      }

      // 7. Check existing maintenance ticket
      const existingTicket = await MaintenanceTicket.findOne({
        chargerId: charger._id,
        status: {
          $in: ["OPEN", "IN_PROGRESS", "RESOLVED"],
        },
      }).session(mongoSession);

      if (existingTicket) {
        const error = new Error(
          "An unresolved maintenance ticket already exists for this charger"
        );
        error.statusCode = 409;
        error.ticketNumber = existingTicket.ticketNumber;
        throw error;
      }

      // 8. Create maintenance ticket
      const ticket = new MaintenanceTicket({
        ticketNumber:
          "MT-" + crypto.randomBytes(5).toString("hex").toUpperCase(),

        chargerId: charger._id,
        stationId: station._id,
        reportedBy: req.user.userId,

        title: title.trim(),
        description: description.trim(),
        priority,

        status: "OPEN",
      });

      await ticket.save({ session: mongoSession });

      // 9. Determine new charger status
      const previousStatus = charger.status;
      let newStatus = previousStatus;

      if (previousStatus === "CHARGING") {
        newStatus = "FAULTY";
      } else if (
        previousStatus === "AVAILABLE" ||
        previousStatus === "RESERVED"
      ) {
        newStatus = "UNDER_MAINTENANCE";
      }

      // 10. Update charger and create history
      if (newStatus !== previousStatus) {
        charger.status = newStatus;
        charger.lastStatusChangedAt = new Date();

        await charger.save({ session: mongoSession });

        const history = new ChargerStatusHistory({
          chargerId: charger._id,
          previousStatus,
          newStatus,
          changedBy: req.user.userId,
          reason: `Maintenance ticket created: ${ticket.ticketNumber}`,
        });

        await history.save({ session: mongoSession });
      }

      createdTicketId = ticket._id;
    });

    // 11. Fetch populated ticket after transaction commits
    const populatedTicket = await MaintenanceTicket.findById(
      createdTicketId
    )
      .populate("chargerId", "chargerCode connectorType powerKW status")
      .populate("stationId", "stationCode name")
      .populate("reportedBy", "name email");

    return res.status(201).json({
      success: true,
      message:
        "Charger fault reported and maintenance ticket created successfully",
      ticket: populatedTicket,
    });

  } catch (error) {
    console.error("Report maintenance ticket error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to report maintenance ticket",
      ...(error.ticketNumber && {
        ticketNumber: error.ticketNumber,
      }),
    });

  } finally {
    if (mongoSession) {
      await mongoSession.endSession();
    }
  }
};


// const reportMaintenanceTicket = async (req, res) => {
//   try {
//     const { chargerId, title, description, priority = "MEDIUM" } = req.body;

//     if (!mongoose.Types.ObjectId.isValid(chargerId)) {
//       return res.status(400).json({
//         success: false,
//         message: "Valid charger ID is required",
//       });
//     }

//     if (
//       typeof title !== "string" ||
//       !title.trim() ||
//       typeof description !== "string" ||
//       !description.trim()
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: "Title and description are required",
//       });
//     }

//     const allowedPriorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

//     if (!allowedPriorities.includes(priority)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid maintenance priority",
//       });
//     }

//     const charger = await Charger.findOne({
//       _id: chargerId,
//       isActive: true,
//     });

//     if (!charger) {
//       return res.status(404).json({
//         success: false,
//         message: "Active charger not found",
//       });
//     }

//     const station = await Station.findOne({
//       _id: charger.stationId,
//       isActive: true,
//     });

//     if (!station) {
//       return res.status(404).json({
//         success: false,
//         message: "Active station not found",
//       });
//     }

//     // Operators can report faults only at their assigned stations.
//     if (req.user.role === "STATION_OPERATOR") {
//       const isAssigned = station.staff.operators.some(
//         (operatorId) => operatorId.toString() === req.user.userId
//       );

//       if (!isAssigned) {
//         return res.status(403).json({
//           success: false,
//           message: "You are not assigned to this station",
//         });
//       }
//     }

//     const existingTicket = await MaintenanceTicket.findOne({
//       chargerId: charger._id,
//       status: { $in: ["OPEN", "IN_PROGRESS", "RESOLVED"] },
//     });

//     if (existingTicket) {
//       return res.status(409).json({
//         success: false,
//         message: "An unresolved maintenance ticket already exists for this charger",
//         ticketNumber: existingTicket.ticketNumber,
//       });
//     }

//     const ticket = await MaintenanceTicket.create({
//       ticketNumber:
//         "MT-" + crypto.randomBytes(5).toString("hex").toUpperCase(),
//       chargerId: charger._id,
//       stationId: station._id,
//       reportedBy: req.user.userId,
//       title: title.trim(),
//       description: description.trim(),
//       priority,
//       status: "OPEN",
//     });

//     // If the charger is currently charging, mark it FAULTY.
//     // Otherwise, place it under maintenance.
//     charger.status =
//       charger.status === "CHARGING" ? "FAULTY" : "UNDER_MAINTENANCE";

//     charger.lastStatusChangedAt = new Date();
//     await charger.save();

//     const populatedTicket = await MaintenanceTicket.findById(ticket._id)
//       .populate("chargerId", "chargerCode connectorType powerKW status")
//       .populate("stationId", "stationCode name")
//       .populate("reportedBy", "name email");

//     res.status(201).json({
//       success: true,
//       message: "Maintenance ticket reported successfully",
//       ticket: populatedTicket,
//     });
//   } catch (error) {
//     res.status(500).json({
//       success: false,
//       message: "Failed to report maintenance ticket",
//       error: error.message,
//     });
//   }
// };


module.exports = {
  getAllMaintenanceTickets,
  getMaintenanceTicketById,
  assignTechnician,
  closeMaintenanceTicket,
  getMyMaintenanceTickets,
  getManagerMaintenanceTickets,
  startMaintenanceWork,
  resolveMaintenanceTicket,
  reportMaintenanceTicket,
};