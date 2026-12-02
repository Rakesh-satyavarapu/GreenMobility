const express = require("express");
const router = express.Router();

const {createTariff,getAllTariffs,getTariffById,getStationTariffs,updateTariff,deactivateTariff} 
    = require("../controllers/tariffController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

// Public routes
router.get("/", getAllTariffs);
router.get("/station/:stationId", getStationTariffs);
router.get("/:id", getTariffById);

// Admin-only routes
router.post("/",isLoggedIn,authorizeRoles("ADMIN"),createTariff);
router.put("/:id",isLoggedIn,authorizeRoles("ADMIN"),updateTariff);
router.patch("/:id/deactivate",isLoggedIn,authorizeRoles("ADMIN"),deactivateTariff);

module.exports = router;
