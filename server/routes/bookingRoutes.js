const express = require("express");
const router = express.Router();

const {createBooking,getMyBookings,getOperatorBookings,getAllBookings,getBookingById,checkInBooking,rescheduleBooking,cancelBooking,checkChargerAvailability} = require("../controllers/bookingController");


const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

// All booking routes require login.
router.use(isLoggedIn);

// Admin route
router.get("/", authorizeRoles("ADMIN"), getAllBookings);
// Operator route
router.get("/operator",authorizeRoles("STATION_OPERATOR"), getOperatorBookings);
// EV Owner routes
router.post("/", authorizeRoles("EV_OWNER"), createBooking);
router.get("/my-bookings",authorizeRoles("EV_OWNER"),getMyBookings);
router.get("/availability",authorizeRoles("EV_OWNER"),checkChargerAvailability);
router.put("/:id/reschedule",authorizeRoles("EV_OWNER"),rescheduleBooking);
router.patch("/:id/cancel",authorizeRoles("EV_OWNER"),cancelBooking);
router.post("/:id/check-in",authorizeRoles("EV_OWNER"),checkInBooking);
// EV Owner can view their own booking; Admin can view any booking.
router.get("/:id",authorizeRoles("EV_OWNER","STATION_OPERATOR", "ADMIN"),getBookingById);

module.exports = router;
