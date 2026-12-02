
const express = require("express");

const {
  createInvoicePayment,
  createMockDepositRefund,
  createCancelledBookingRefund,
  createRazorpayDepositOrder,
  verifyRazorpayDepositPayment,
  verifyRazorpayInvoicePayment,
  recordWalkInInvoicePayment,
  getMyPayments,
  getPaymentById,
  getAllPayments,
} = require("../controllers/paymentController");

const { isLoggedIn } = require("../middlewares/authMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

const router = express.Router();

router.use(isLoggedIn);

// EV Owner
router.get(
  "/my-payments",
  authorizeRoles("EV_OWNER"),
  getMyPayments
);

router.post(
  "/booking/deposit/order",
  authorizeRoles("EV_OWNER"),
  createRazorpayDepositOrder
);

router.post(
  "/booking/deposit/verify",
  authorizeRoles("EV_OWNER"),
  verifyRazorpayDepositPayment
);

router.post(
  "/invoice/:invoiceId/pay",
  authorizeRoles("EV_OWNER"),
  createInvoicePayment
);

router.post(
  "/invoice/:invoiceId/verify",
  authorizeRoles("EV_OWNER"),
  verifyRazorpayInvoicePayment
);

// Station Operator
router.post(
  "/walk-in/invoice/:invoiceId/collect",
  authorizeRoles("STATION_OPERATOR"),
  recordWalkInInvoicePayment
);

// Admin
router.post(
  "/invoice/:invoiceId/refund",
  authorizeRoles("ADMIN"),
  createMockDepositRefund
);

router.post(
  "/booking/:bookingId/refund",
  authorizeRoles("ADMIN"),
  createCancelledBookingRefund
);

router.get(
  "/admin/all",
  authorizeRoles("ADMIN"),
  getAllPayments
);

// Payment details
router.get(
  "/:id",
  authorizeRoles("EV_OWNER", "ADMIN"),
  getPaymentById
);

router.post(
  "/invoice/:invoiceId/refund",
  authorizeRoles("ADMIN"),
  createMockDepositRefund
);

module.exports = router;
