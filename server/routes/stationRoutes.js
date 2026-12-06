
const express = require("express");
const router = express.Router();

const {
  createStation,
  getAllStations,
  getMyAssignedStations,
  getStationById,
  updateStation,
  deleteStation,
  searchStations,
  getStationLocations
} = require("../controllers/stationController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

// Public routes
router.get("/", getAllStations);
router.get("/search", searchStations);
router.get("/locations", getStationLocations);
router.get("/my-assigned-stations",isLoggedIn,authorizeRoles("OPERATIONS_MANAGER","MAINTENANCE_TECHNICIAN","STATION_OPERATOR"),getMyAssignedStations);
router.get("/:id", getStationById);

// Admin-only routes
router.post("/",isLoggedIn,authorizeRoles("ADMIN"),createStation);
router.put("/:id",isLoggedIn,authorizeRoles("ADMIN"),updateStation);
router.delete("/:id",isLoggedIn,authorizeRoles("ADMIN"),deleteStation);

module.exports = router;


// const express = require("express");
// const router = express.Router();

// const {
//   createStation,
//   getAllStations,
//   getStationById,
//   updateStation,
//   deleteStation,
//   getPendingStations,
//   approveStation,
//   rejectStation,
// } = require("../controllers/stationController");

// const {isLoggedIn} = require("../middlewares/authMiddleware");
// const { authorizeRoles } = require("../middlewares/roleMiddleware");

// // Public routes
// router.get("/", getAllStations);
// router.get("/:id", getStationById);

// // Station Operator routes
// router.post(
//   "/",
//   isLoggedIn,
//   authorizeRoles("ADMIN"),
//   createStation
// );

// router.put(
//   "/:id",
//   isLoggedIn,
//   authorizeRoles("STATION_OPERATOR", "ADMIN"),
//   updateStation
// );

// router.delete(
//   "/:id",
//   isLoggedIn,
//   authorizeRoles( "ADMIN"),
//   deleteStation
// );

// // Admin station approval routes
// router.get(
//   "/pending",
//   isLoggedIn,
//   authorizeRoles("ADMIN"),
//   getPendingStations
// );

// router.patch(
//   "/:id/approve",
//   isLoggedIn,
//   authorizeRoles("ADMIN"),
//   approveStation
// );

// router.patch(
//   "/:id/reject",
//   isLoggedIn,
//   authorizeRoles("ADMIN"),
//   rejectStation
// );

// module.exports = router;
