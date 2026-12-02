const express = require("express");

const {addVehicle,getMyVehicles,getVehicleById,updateVehicle, deleteVehicle} = require("../controllers/vehicleController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

const router = express.Router();

router.use(isLoggedIn, authorizeRoles("EV_OWNER", "ADMIN"));

router.post("/addVehicle", addVehicle);
router.get("/my-vehicles", getMyVehicles);
router.get("/:id", getVehicleById);
router.put("/:id", updateVehicle);
router.delete("/:id", deleteVehicle);

module.exports = router;
