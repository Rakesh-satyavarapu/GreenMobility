const express = require("express");
const router = express.Router();

const {generateInvoice,getMyInvoices,getInvoiceById,getAllInvoices} = require("../controllers/invoiceController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

router.use(isLoggedIn);

// EV Owner routes
router.get("/my-invoices",authorizeRoles("EV_OWNER"),getMyInvoices);
router.post("/generate/:sessionId",authorizeRoles("EV_OWNER", "ADMIN"),generateInvoice);

// Admin route
router.get("/",authorizeRoles("ADMIN"),getAllInvoices);

// EV Owner can view their own invoice; Admin can view any invoice.
router.get("/:id",authorizeRoles("EV_OWNER", "ADMIN"),getInvoiceById);

module.exports = router;
