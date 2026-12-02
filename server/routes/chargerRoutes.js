const express = require("express");
const {createCharger,getAllChargers,getChargerById,getStationChargers,updateCharger,updateChargerStatus,deleteCharger} = require("../controllers/chargerController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

const router = express.Router();

// Public routes
router.get("/", getAllChargers);
router.get("/station/:stationId", getStationChargers);
router.get("/:id", getChargerById);

// Admin-only routes
router.post("/",isLoggedIn,authorizeRoles("ADMIN","STATION_OPERATOR"),createCharger);
router.put("/:id",isLoggedIn,authorizeRoles("ADMIN"),updateCharger);
router.patch("/:id/status",isLoggedIn,authorizeRoles("ADMIN","STATION_OPERATOR"),updateChargerStatus);
router.delete("/:id",isLoggedIn,authorizeRoles("ADMIN"),deleteCharger);

module.exports = router;