const express = require("express");
const router = express.Router();

const {generateInvoice,getMyInvoices,getInvoiceById,getAllInvoices,getOperatorInvoices} = require("../controllers/invoiceController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

router.use(isLoggedIn);

// EV Owner routes
router.get("/my-invoices",authorizeRoles("EV_OWNER"),getMyInvoices);
router.post("/generate/:sessionId",authorizeRoles("EV_OWNER", "ADMIN","STATION_OPERATOR"),generateInvoice);

// Admin route
router.get("/",authorizeRoles("ADMIN"),getAllInvoices);

// Operator route
router.get("/operator", authorizeRoles("STATION_OPERATOR"), getOperatorInvoices);

// EV Owner can view their own invoice; Admin can view any invoice.
router.get("/:id",authorizeRoles("EV_OWNER","STATION_OPERATOR", "ADMIN"),getInvoiceById);

module.exports = router;
