
const mongoose = require("mongoose");
const Razorpay = require("razorpay");
const crypto = require("crypto");
const {
  processBookingDepositRefund,
  processUnusedDepositRefund,
} = require("../services/refundService");

const Payment = require("../models/Payment");
const Booking = require("../models/Booking");
const ChargingSession = require("../models/ChargingSession");
const Invoice = require("../models/Invoice");
const Station = require("../models/Station");

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const isDevelopment = () => process.env.NODE_ENV !== "production";

const generateTransactionReference = (prefix) =>
  `${prefix}-${new mongoose.Types.ObjectId()}`;

const getInvoiceBalance = (invoice) =>
  Math.max(
    0,
    invoice.totalAmountPaise -
      invoice.securityDepositAppliedPaise -
      invoice.amountPaidPaise
  );

const verifyRazorpaySignature = (orderId, paymentId, signature) => {
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const receivedBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");

  return (
    receivedBuffer.length === expectedBuffer.length &&
    receivedBuffer.length > 0 &&
    crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
  );
};

const sendError = (res, error, label) => {
  console.error(`${label}:`, error);

  const errors = {
    PAYMENT_NOT_FOUND: [404, "Payment not found"],
    BOOKING_NOT_FOUND: [404, "Booking not found"],
    INVOICE_NOT_FOUND: [404, "Invoice not found"],
    SESSION_NOT_FOUND: [404, "Charging session not found"],
    NOT_AUTHORIZED: [403, "You are not authorized for this operation"],
    PAYMENT_NOT_PENDING: [400, "Payment is not pending"],
    BOOKING_NOT_PENDING: [400, "Booking is not awaiting payment"],
    PAYMENT_EXPIRED: [400, "Payment time expired"],
    ORDER_MISMATCH: [400, "Razorpay order does not match"],
    AMOUNT_MISMATCH: [400, "Payment amount does not match"],
    INVOICE_ALREADY_PAID: [400, "Invoice is already paid"],
    INVOICE_VOID: [400, "Invoice is void"],
    NO_AMOUNT_DUE: [400, "No outstanding amount"],
    WALK_IN_ONLY: [400, "This operation is only for walk-in sessions"],
    BOOKING_ONLY: [400, "This operation requires an advance booking"],
    SESSION_NOT_COMPLETED: [400, "Charging session is not completed"],
    ORIGINAL_PAYMENT_NOT_FOUND: [409, "Original deposit payment not found"],
    NO_REFUND_DUE: [400, "No refund amount is due"],
    REFUND_ALREADY_COMPLETED: [400, "Refund already completed"],
    INVALID_PAYMENT_METHOD: [400, "Invalid payment method"],
    UPI_REFERENCE_REQUIRED: [400, "UPI transaction reference is required"],
    OPERATOR_NOT_ASSIGNED: [403, "You are not assigned to this station"],
    DEPOSIT_NOT_PAID: [400, "Security deposit has not been paid"],
    PAYMENT_ALREADY_EXISTS: [409, "A payment is already being processed"],
  };

  const [status, message] = errors[error.message] || [
    500,
    "Unable to process payment",
  ];

  return res.status(status).json({
    success: false,
    message,
  });
};


// ----------------------------------------------------
// 1. DEVELOPMENT: CONFIRM MOCK BOOKING DEPOSIT
// ----------------------------------------------------

const confirmMockDepositPayment = async (req, res) => {
  if (!isDevelopment()) {
    return res.status(403).json({
      success: false,
      message: "Mock payments are disabled in production",
    });
  }

  const { paymentId } = req.params;

  if (!isValidId(paymentId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid payment ID",
    });
  }

  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      const payment = await Payment.findOne({
        _id: paymentId,
        userId: req.user.userId,
        paymentType: "SECURITY_DEPOSIT",
      }).session(session);

      if (!payment) throw new Error("PAYMENT_NOT_FOUND");

      const booking = await Booking.findOne({
        _id: payment.bookingId,
        userId: req.user.userId,
        depositPaymentId: payment._id,
      }).session(session);

      if (!booking) throw new Error("BOOKING_NOT_FOUND");

      if (
        payment.status === "SUCCESS" &&
        booking.status === "CONFIRMED" &&
        booking.depositStatus === "PAID"
      ) {
        result = { payment, booking, alreadyPaid: true };
        return;
      }

      if (payment.status !== "PENDING") {
        throw new Error("PAYMENT_NOT_PENDING");
      }

      if (booking.status !== "PENDING_PAYMENT") {
        throw new Error("BOOKING_NOT_PENDING");
      }

      if (
        !booking.paymentExpiresAt ||
        booking.paymentExpiresAt <= new Date()
      ) {
        throw new Error("PAYMENT_EXPIRED");
      }

      if (payment.amountPaise !== booking.securityDepositPaise) {
        throw new Error("AMOUNT_MISMATCH");
      }

      payment.paymentMethod = "MOCK";
      payment.status = "SUCCESS";
      payment.paidAt = new Date();
      payment.transactionReference =
        generateTransactionReference("MOCK-DEP");

      await payment.save({ session });

      booking.status = "CONFIRMED";
      booking.depositStatus = "PAID";
      booking.paymentExpiresAt = null;

      await booking.save({ session });

      result = { payment, booking, alreadyPaid: false };
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyPaid
        ? "Deposit was already confirmed"
        : "Mock deposit confirmed. Booking confirmed.",
      payment: result.payment,
      booking: result.booking,
    });
  } catch (error) {
    return sendError(res, error, "Mock deposit confirmation");
  } finally {
    await session.endSession();
  }
};


// ----------------------------------------------------
// 2. CREATE RAZORPAY ORDER FOR BOOKING DEPOSIT
// ----------------------------------------------------

const createRazorpayDepositOrder = async (req, res) => {
  try {
    const { bookingId } = req.body;

    if (!isValidId(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Valid booking ID is required",
      });
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      userId: req.user.userId,
      status: "PENDING_PAYMENT",
      depositStatus: "PENDING",
      paymentExpiresAt: { $gt: new Date() },
    });

    if (!booking) throw new Error("BOOKING_NOT_FOUND");

    const payment = await Payment.findOne({
      _id: booking.depositPaymentId,
      bookingId: booking._id,
      userId: req.user.userId,
      paymentType: "SECURITY_DEPOSIT",
      status: "PENDING",
    });

    if (!payment) throw new Error("PAYMENT_NOT_FOUND");

    if (payment.paymentMethod === "RAZORPAY" && payment.razorpayOrderId) {
      return res.status(200).json({
        success: true,
        message: "Existing Razorpay order retrieved",
        orderId: payment.razorpayOrderId,
        amount: payment.amountPaise,
        currency: "INR",
        keyId: process.env.RAZORPAY_KEY_ID,
      });
    }

    const order = await razorpay.orders.create({
      amount: payment.amountPaise,
      currency: "INR",
      receipt: booking.bookingReference,
      notes: {
        bookingId: booking._id.toString(),
        paymentId: payment._id.toString(),
        paymentType: "SECURITY_DEPOSIT",
      },
    });

    payment.paymentMethod = "RAZORPAY";
    payment.razorpayOrderId = order.id;

    await payment.save();

    return res.status(201).json({
      success: true,
      message: "Razorpay deposit order created",
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    return sendError(res, error, "Create deposit order");
  }
};


// ----------------------------------------------------
// 3. VERIFY RAZORPAY BOOKING DEPOSIT
// ----------------------------------------------------

const verifyRazorpayDepositPayment = async (req, res) => {
  
  const {
    bookingId,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body;

  console.log("VERIFY DEPOSIT DEBUG:", {
  bookingId,
  razorpay_order_id,
  razorpay_payment_id,
  signatureReceived: Boolean(razorpay_signature),
  signatureLength: razorpay_signature?.length,
  keyId: process.env.RAZORPAY_KEY_ID,
  secretLoaded: Boolean(process.env.RAZORPAY_KEY_SECRET),
});

  if (
    !isValidId(bookingId) ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return res.status(400).json({
      success: false,
      message: "Booking ID and Razorpay details are required",
    });
  }

  if (
    !verifyRazorpaySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid Razorpay signature",
    });
  }

  const session = await mongoose.startSession();

  try {
    const gatewayPayment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (
      gatewayPayment.order_id !== razorpay_order_id ||
      gatewayPayment.status !== "captured" ||
      gatewayPayment.currency !== "INR"
    ) {
      throw new Error("PAYMENT_NOT_PENDING");
    }

    let result;

    await session.withTransaction(async () => {
      const booking = await Booking.findOne({
        _id: bookingId,
        userId: req.user.userId,
      }).session(session);

      if (!booking) throw new Error("BOOKING_NOT_FOUND");

      const payment = await Payment.findOne({
        _id: booking.depositPaymentId,
        bookingId: booking._id,
        userId: req.user.userId,
        paymentType: "SECURITY_DEPOSIT",
      }).session(session);

      if (!payment) throw new Error("PAYMENT_NOT_FOUND");

      if (
        payment.status === "SUCCESS" &&
        payment.razorpayPaymentId === razorpay_payment_id
      ) {
        result = { payment, booking, alreadyPaid: true };
        return;
      }

      if (payment.status !== "PENDING") {
        throw new Error("PAYMENT_NOT_PENDING");
      }

      if (booking.status !== "PENDING_PAYMENT") {
        throw new Error("BOOKING_NOT_PENDING");
      }

      if (
        !booking.paymentExpiresAt ||
        booking.paymentExpiresAt <= new Date()
      ) {
        throw new Error("PAYMENT_EXPIRED");
      }

      if (payment.razorpayOrderId !== razorpay_order_id) {
        throw new Error("ORDER_MISMATCH");
      }

      if (
        gatewayPayment.amount !== payment.amountPaise ||
        payment.amountPaise !== booking.securityDepositPaise
      ) {
        throw new Error("AMOUNT_MISMATCH");
      }

      payment.paymentMethod = "RAZORPAY";
      payment.status = "SUCCESS";
      payment.razorpayPaymentId = razorpay_payment_id;
      payment.transactionReference = razorpay_payment_id;
      payment.paidAt = new Date();

      await payment.save({ session });

      booking.status = "CONFIRMED";
      booking.depositStatus = "PAID";
      booking.paymentExpiresAt = null;

      await booking.save({ session });

      result = { payment, booking, alreadyPaid: false };
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyPaid
        ? "Deposit already verified"
        : "Deposit verified. Booking confirmed.",
      payment: result.payment,
      booking: result.booking,
    });
  } catch (error) {
    return sendError(res, error, "Verify deposit payment");
  } finally {
    await session.endSession();
  }
};


// ----------------------------------------------------
// 4. CREATE RAZORPAY ORDER FOR AN INVOICE
// Advance booking OR walk-in EV Owner payment
// ----------------------------------------------------

const createInvoicePayment = async (req, res) => {
  const { invoiceId } = req.params;

  if (!isValidId(invoiceId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid invoice ID",
    });
  }

  try {
    const invoice = await Invoice.findOne({
      _id: invoiceId,
      userId: req.user.userId,
    });

    if (!invoice) throw new Error("INVOICE_NOT_FOUND");
    if (invoice.status === "VOID") throw new Error("INVOICE_VOID");

    const balance = getInvoiceBalance(invoice);

    if (balance <= 0) throw new Error("NO_AMOUNT_DUE");

    const chargingSession = await ChargingSession.findById(
      invoice.sessionId
    );

    if (!chargingSession) throw new Error("SESSION_NOT_FOUND");

    if (chargingSession.status !== "COMPLETED") {
      throw new Error("SESSION_NOT_COMPLETED");
    }

    // Reuse an existing pending payment if possible.
    let payment = await Payment.findOne({
      invoiceId: invoice._id,
      userId: req.user.userId,
      paymentType: "CHARGING_BILL",
      status: "PENDING",
      paymentMethod: "RAZORPAY",
    });

    if (payment && payment.razorpayOrderId) {
      return res.status(200).json({
        success: true,
        message: "Existing Razorpay invoice order retrieved",
        orderId: payment.razorpayOrderId,
        amount: payment.amountPaise,
        currency: "INR",
        keyId: process.env.RAZORPAY_KEY_ID,
      });
    }

    if (payment && payment.amountPaise !== balance) {
      throw new Error("PAYMENT_ALREADY_EXISTS");
    }

    if (!payment) {
      payment = await Payment.create({
        invoiceId: invoice._id,
        bookingId: invoice.bookingId,
        userId: invoice.userId,
        stationId: invoice.stationId,
        amountPaise: balance,
        paymentType: "CHARGING_BILL",
        paymentMethod: "RAZORPAY",
        status: "PENDING",
      });
    }

    const order = await razorpay.orders.create({
      amount: payment.amountPaise,
      currency: "INR",
      receipt: `INV-${invoice.invoiceNumber}`.slice(0, 40),
      notes: {
        invoiceId: invoice._id.toString(),
        paymentId: payment._id.toString(),
        sessionId: chargingSession._id.toString(),
      },
    });

    payment.razorpayOrderId = order.id;
    await payment.save();

    return res.status(201).json({
      success: true,
      message: "Razorpay invoice order created",
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    return sendError(res, error, "Create invoice order");
  }
};


// ----------------------------------------------------
// 5. VERIFY RAZORPAY INVOICE PAYMENT
// ----------------------------------------------------

const verifyRazorpayInvoicePayment = async (req, res) => {
  const { invoiceId } = req.params;

  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body;

  if (
    !isValidId(invoiceId) ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return res.status(400).json({
      success: false,
      message: "Invoice ID and Razorpay details are required",
    });
  }

  if (
    !verifyRazorpaySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid Razorpay signature",
    });
  }

  const session = await mongoose.startSession();

  try {
    const gatewayPayment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (
      gatewayPayment.order_id !== razorpay_order_id ||
      gatewayPayment.status !== "captured" ||
      gatewayPayment.currency !== "INR"
    ) {
      throw new Error("PAYMENT_NOT_PENDING");
    }

    let result;

    await session.withTransaction(async () => {
      const invoice = await Invoice.findOne({
        _id: invoiceId,
        userId: req.user.userId,
      }).session(session);

      if (!invoice) throw new Error("INVOICE_NOT_FOUND");
      if (invoice.status === "VOID") throw new Error("INVOICE_VOID");

      const payment = await Payment.findOne({
        invoiceId: invoice._id,
        userId: req.user.userId,
        razorpayOrderId: razorpay_order_id,
        paymentType: "CHARGING_BILL",
      }).session(session);

      if (!payment) throw new Error("PAYMENT_NOT_FOUND");

      if (
        payment.status === "SUCCESS" &&
        payment.razorpayPaymentId === razorpay_payment_id
      ) {
        result = { payment, invoice, alreadyPaid: true };
        return;
      }

      if (payment.status !== "PENDING") {
        throw new Error("PAYMENT_NOT_PENDING");
      }

      if (gatewayPayment.amount !== payment.amountPaise) {
        throw new Error("AMOUNT_MISMATCH");
      }

      if (payment.amountPaise > getInvoiceBalance(invoice)) {
        throw new Error("AMOUNT_MISMATCH");
      }

      payment.status = "SUCCESS";
      payment.paymentMethod = "RAZORPAY";
      payment.razorpayPaymentId = razorpay_payment_id;
      payment.transactionReference = razorpay_payment_id;
      payment.paidAt = new Date();

      await payment.save({ session });

      invoice.amountPaidPaise += payment.amountPaise;
      invoice.amountDuePaise = getInvoiceBalance(invoice);
      invoice.status =
        invoice.amountDuePaise === 0 ? "PAID" : "UNPAID";

      if (!invoice.chargingPaymentIds.includes(payment._id)) {
        invoice.chargingPaymentIds.push(payment._id);
      }

      invoice.chargingPaymentId = payment._id;

      await invoice.save({ session });

      result = { payment, invoice, alreadyPaid: false };
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyPaid
        ? "Invoice payment already verified"
        : "Invoice payment verified successfully",
      payment: result.payment,
      invoice: result.invoice,
    });
  } catch (error) {
    return sendError(res, error, "Verify invoice payment");
  } finally {
    await session.endSession();
  }
};


// ----------------------------------------------------
// 6. RECORD WALK-IN CASH / EXTERNAL UPI COLLECTION
// Only assigned Station Operator
// ----------------------------------------------------

const recordWalkInInvoicePayment = async (req, res) => {
  const { invoiceId } = req.params;
  const { paymentMethod, externalReference } = req.body;

  if (!isValidId(invoiceId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid invoice ID",
    });
  }

  if (!["CASH", "UPI"].includes(paymentMethod)) {
    return res.status(400).json({
      success: false,
      message: "Payment method must be CASH or UPI",
    });
  }

  if (
    paymentMethod === "UPI" &&
    (typeof externalReference !== "string" ||
      !externalReference.trim())
  ) {
    return res.status(400).json({
      success: false,
      message: "UPI transaction reference is required",
    });
  }

  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      const invoice = await Invoice.findById(invoiceId).session(session);

      if (!invoice) throw new Error("INVOICE_NOT_FOUND");

      const chargingSession = await ChargingSession.findById(
        invoice.sessionId
      ).session(session);

      if (!chargingSession) throw new Error("SESSION_NOT_FOUND");

      // Only walk-in sessions can be collected here.
      if (chargingSession.bookingId || invoice.bookingId) {
        throw new Error("WALK_IN_ONLY");
      }

      if (chargingSession.status !== "COMPLETED") {
        throw new Error("SESSION_NOT_COMPLETED");
      }

      if (invoice.status === "VOID") {
        throw new Error("INVOICE_VOID");
      }

      // Verify the operator is assigned to this station.
      const station = await Station.findOne({
        _id: chargingSession.stationId,
        isActive: true,
        "staff.operators": req.user.userId,
      }).session(session);

      if (!station) throw new Error("OPERATOR_NOT_ASSIGNED");

      // Verify invoice and session customer references match.
      if (
        String(invoice.userId || "") !==
          String(chargingSession.userId || "") ||
        String(invoice.guestCustomerId || "") !==
          String(chargingSession.guestCustomerId || "")
      ) {
        throw new Error("CUSTOMER_MISMATCH");
      }

      const balance = getInvoiceBalance(invoice);

      if (balance <= 0) {
        throw new Error("NO_AMOUNT_DUE");
      }

      const trimmedReference =
        paymentMethod === "UPI"
          ? externalReference.trim()
          : null;

      // Prevent reuse of a UPI reference.
      if (paymentMethod === "UPI") {
        const duplicate = await Payment.findOne({
          paymentMethod: "UPI",
          externalReference: trimmedReference,
          status: "SUCCESS",
        }).session(session);

        if (duplicate) {
          throw new Error("PAYMENT_ALREADY_EXISTS");
        }
      }

      const transactionReference =
        paymentMethod === "UPI"
          ? trimmedReference
          : generateTransactionReference("CASH");

      const [payment] = await Payment.create(
        [
          {
            invoiceId: invoice._id,
            bookingId: null,

            // Existing customer or guest customer.
            userId: chargingSession.userId || null,
            guestCustomerId:
              chargingSession.guestCustomerId || null,

            stationId: chargingSession.stationId,
            amountPaise: balance,
            paymentType: "CHARGING_BILL",
            paymentMethod,

            externalReference: trimmedReference,
            transactionReference,

            collectedBy: req.user.userId,
            status: "SUCCESS",
            paidAt: new Date(),
          },
        ],
        { session }
      );

      invoice.amountPaidPaise += balance;
      invoice.amountDuePaise = getInvoiceBalance(invoice);
      invoice.status =
        invoice.amountDuePaise === 0 ? "PAID" : "UNPAID";

      if (!invoice.chargingPaymentIds.includes(payment._id)) {
        invoice.chargingPaymentIds.push(payment._id);
      }

      invoice.chargingPaymentId = payment._id;

      await invoice.save({ session });

      result = { payment, invoice };
    });

    return res.status(201).json({
      success: true,
      message: "Walk-in payment recorded successfully",
      payment: result.payment,
      invoice: result.invoice,
    });
  } catch (error) {
    if (error.message === "CUSTOMER_MISMATCH") {
      return res.status(409).json({
        success: false,
        message: "Invoice customer does not match the charging session",
      });
    }

    return sendError(res, error, "Record walk-in payment");
  } finally {
    await session.endSession();
  }
};


// ----------------------------------------------------
// OPERATOR: CREATE RAZORPAY ORDER FOR WALK-IN INVOICE
// ----------------------------------------------------

const createOperatorWalkInInvoiceOrder = async (req, res) => {
  const { invoiceId } = req.params;

  if (!isValidId(invoiceId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid invoice ID",
    });
  }

  try {
    const invoice = await Invoice.findById(invoiceId);

    if (!invoice) throw new Error("INVOICE_NOT_FOUND");
    if (invoice.status === "VOID") throw new Error("INVOICE_VOID");

    const chargingSession = await ChargingSession.findById(
      invoice.sessionId
    );

    if (!chargingSession) throw new Error("SESSION_NOT_FOUND");

    if (chargingSession.bookingId || invoice.bookingId) {
      throw new Error("WALK_IN_ONLY");
    }

    if (chargingSession.status !== "COMPLETED") {
      throw new Error("SESSION_NOT_COMPLETED");
    }

    const station = await Station.findOne({
      _id: chargingSession.stationId,
      isActive: true,
      "staff.operators": req.user.userId,
    });

    if (!station) throw new Error("OPERATOR_NOT_ASSIGNED");

    if (
      String(invoice.stationId) !== String(chargingSession.stationId) ||
      String(invoice.userId || "") !==
        String(chargingSession.userId || "") ||
      String(invoice.guestCustomerId || "") !==
        String(chargingSession.guestCustomerId || "")
    ) {
      throw new Error("CUSTOMER_MISMATCH");
    }

    const balance = getInvoiceBalance(invoice);

    if (balance <= 0) throw new Error("NO_AMOUNT_DUE");

    // Reuse a pending Razorpay order for this invoice if possible.
    let payment = await Payment.findOne({
      invoiceId: invoice._id,
      stationId: station._id,
      paymentType: "CHARGING_BILL",
      paymentMethod: "RAZORPAY",
      status: "PENDING",
      collectedBy: req.user.userId,
    });

    if (payment?.razorpayOrderId) {
      if (payment.amountPaise !== balance) {
        throw new Error("PAYMENT_ALREADY_EXISTS");
      }

      return res.status(200).json({
        success: true,
        message: "Existing Razorpay order retrieved",
        orderId: payment.razorpayOrderId,
        amount: payment.amountPaise,
        currency: "INR",
        keyId: process.env.RAZORPAY_KEY_ID,
      });
    }

    if (payment && payment.amountPaise !== balance) {
      throw new Error("PAYMENT_ALREADY_EXISTS");
    }

    if (!payment) {
      payment = await Payment.create({
        invoiceId: invoice._id,
        bookingId: null,
        userId: chargingSession.userId || null,
        guestCustomerId: chargingSession.guestCustomerId || null,
        stationId: station._id,
        amountPaise: balance,
        paymentType: "CHARGING_BILL",
        paymentMethod: "RAZORPAY",
        status: "PENDING",
        collectedBy: req.user.userId,
      });
    }

    const order = await razorpay.orders.create({
      amount: payment.amountPaise,
      currency: "INR",
      receipt: `INV-${invoice.invoiceNumber}`.slice(0, 40),
      notes: {
        invoiceId: invoice._id.toString(),
        paymentId: payment._id.toString(),
        stationId: station._id.toString(),
        collectedBy: req.user.userId.toString(),
        paymentType: "WALK_IN_CHARGING_BILL",
      },
    });

    payment.razorpayOrderId = order.id;
    await payment.save();

    return res.status(201).json({
      success: true,
      message: "Walk-in Razorpay order created",
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    if (error.message === "CUSTOMER_MISMATCH") {
      return res.status(409).json({
        success: false,
        message: "Invoice does not match the charging session",
      });
    }

    return sendError(res, error, "Create operator walk-in invoice order");
  }
};


// ----------------------------------------------------
// OPERATOR: VERIFY RAZORPAY WALK-IN INVOICE PAYMENT
// ----------------------------------------------------

const verifyOperatorWalkInInvoicePayment = async (req, res) => {
  const { invoiceId } = req.params;

  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body;

  if (
    !isValidId(invoiceId) ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return res.status(400).json({
      success: false,
      message: "Invoice ID and Razorpay payment details are required",
    });
  }

  if (
    !verifyRazorpaySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid Razorpay signature",
    });
  }

  const session = await mongoose.startSession();

  try {
    // Verify payment directly with Razorpay, not just the browser response.
    const gatewayPayment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (
      gatewayPayment.order_id !== razorpay_order_id ||
      gatewayPayment.status !== "captured" ||
      gatewayPayment.currency !== "INR"
    ) {
      throw new Error("PAYMENT_NOT_PENDING");
    }

    let result;

    await session.withTransaction(async () => {
      const invoice = await Invoice.findById(invoiceId).session(session);

      if (!invoice) throw new Error("INVOICE_NOT_FOUND");
      if (invoice.status === "VOID") throw new Error("INVOICE_VOID");

      const chargingSession = await ChargingSession.findById(
        invoice.sessionId
      ).session(session);

      if (!chargingSession) throw new Error("SESSION_NOT_FOUND");

      if (chargingSession.bookingId || invoice.bookingId) {
        throw new Error("WALK_IN_ONLY");
      }

      if (chargingSession.status !== "COMPLETED") {
        throw new Error("SESSION_NOT_COMPLETED");
      }

      const station = await Station.findOne({
        _id: chargingSession.stationId,
        isActive: true,
        "staff.operators": req.user.userId,
      }).session(session);

      if (!station) throw new Error("OPERATOR_NOT_ASSIGNED");

      if (
        String(invoice.stationId) !== String(chargingSession.stationId) ||
        String(invoice.userId || "") !==
          String(chargingSession.userId || "") ||
        String(invoice.guestCustomerId || "") !==
          String(chargingSession.guestCustomerId || "")
      ) {
        throw new Error("CUSTOMER_MISMATCH");
      }

      const payment = await Payment.findOne({
        invoiceId: invoice._id,
        stationId: station._id,
        collectedBy: req.user.userId,
        razorpayOrderId: razorpay_order_id,
        paymentType: "CHARGING_BILL",
        paymentMethod: "RAZORPAY",
      }).session(session);

      if (!payment) throw new Error("PAYMENT_NOT_FOUND");

      // Idempotency: don't add the same successful payment twice.
      if (
        payment.status === "SUCCESS" &&
        payment.razorpayPaymentId === razorpay_payment_id
      ) {
        result = { payment, invoice, alreadyPaid: true };
        return;
      }

      if (payment.status !== "PENDING") {
        throw new Error("PAYMENT_NOT_PENDING");
      }

      if (
        gatewayPayment.amount !== payment.amountPaise ||
        payment.amountPaise > getInvoiceBalance(invoice)
      ) {
        throw new Error("AMOUNT_MISMATCH");
      }

      payment.status = "SUCCESS";
      payment.razorpayPaymentId = razorpay_payment_id;
      payment.transactionReference = razorpay_payment_id;
      payment.gatewayMethod = gatewayPayment.method
        ? gatewayPayment.method.toUpperCase()
        : null;
      payment.paidAt = new Date();

      await payment.save({ session });

      invoice.amountPaidPaise += payment.amountPaise;
      invoice.amountDuePaise = getInvoiceBalance(invoice);
      invoice.status =
        invoice.amountDuePaise === 0 ? "PAID" : "UNPAID";

      if (!invoice.chargingPaymentIds.some(
        (id) => String(id) === String(payment._id)
      )) {
        invoice.chargingPaymentIds.push(payment._id);
      }

      invoice.chargingPaymentId = payment._id;

      await invoice.save({ session });

      result = { payment, invoice, alreadyPaid: false };
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyPaid
        ? "UPI payment was already verified"
        : "Walk-in invoice payment verified successfully",
      payment: result.payment,
      invoice: result.invoice,
    });
  } catch (error) {
    if (error.message === "CUSTOMER_MISMATCH") {
      return res.status(409).json({
        success: false,
        message: "Invoice does not match the charging session",
      });
    }

    return sendError(res, error, "Verify operator walk-in invoice payment");
  } finally {
    await session.endSession();
  }
};

// const recordWalkInInvoicePayment = async (req, res) => {
//   const { invoiceId } = req.params;
//   const { paymentMethod, externalReference } = req.body;

//   if (!isValidId(invoiceId)) {
//     return res.status(400).json({
//       success: false,
//       message: "Invalid invoice ID",
//     });
//   }

//   if (!["CASH", "UPI"].includes(paymentMethod)) {
//     throw new Error("INVALID_PAYMENT_METHOD");
//   }

//   if (
//     paymentMethod === "UPI" &&
//     (!externalReference || !externalReference.trim())
//   ) {
//     throw new Error("UPI_REFERENCE_REQUIRED");
//   }

//   const session = await mongoose.startSession();

//   try {
//     let result;

//     await session.withTransaction(async () => {
//       const invoice = await Invoice.findById(invoiceId).session(session);

//       if (!invoice) throw new Error("INVOICE_NOT_FOUND");

//       const chargingSession = await ChargingSession.findById(
//         invoice.sessionId
//       ).session(session);

//       if (!chargingSession) throw new Error("SESSION_NOT_FOUND");

//       // No advance booking or deposit for walk-in sessions.
//       if (chargingSession.bookingId || invoice.bookingId) {
//         throw new Error("WALK_IN_ONLY");
//       }

//       if (chargingSession.status !== "COMPLETED") {
//         throw new Error("SESSION_NOT_COMPLETED");
//       }

//       if (invoice.status === "VOID") throw new Error("INVOICE_VOID");

//       const station = await Station.findOne({
//         _id: chargingSession.stationId,
//         isActive: true,
//         "staff.operators": req.user.userId,
//       }).session(session);

//       if (!station) throw new Error("OPERATOR_NOT_ASSIGNED");

//       const balance = getInvoiceBalance(invoice);

//       if (balance <= 0) throw new Error("NO_AMOUNT_DUE");

//       const duplicate = paymentMethod === "UPI"
//         ? await Payment.findOne({
//             paymentMethod: "UPI",
//             externalReference: externalReference.trim(),
//           }).session(session)
//         : null;

//       if (duplicate) throw new Error("PAYMENT_ALREADY_EXISTS");

//       const transactionReference =
//         paymentMethod === "UPI"
//           ? externalReference.trim()
//           : generateTransactionReference("CASH");

//       const [payment] = await Payment.create(
//         [
//           {
//             invoiceId: invoice._id,
//             bookingId: null,
//             userId: invoice.userId,
//             stationId: chargingSession.stationId,
//             amountPaise: balance,
//             paymentType: "CHARGING_BILL",
//             paymentMethod,
//             externalReference:
//               paymentMethod === "UPI" ? externalReference.trim() : null,
//             transactionReference,
//             collectedBy: req.user.userId,
//             status: "SUCCESS",
//             paidAt: new Date(),
//           },
//         ],
//         { session }
//       );

//       invoice.amountPaidPaise += balance;
//       invoice.amountDuePaise = getInvoiceBalance(invoice);
//       invoice.status =
//         invoice.amountDuePaise === 0 ? "PAID" : "UNPAID";

//       if (!invoice.chargingPaymentIds.includes(payment._id)) {
//         invoice.chargingPaymentIds.push(payment._id);
//       }

//       invoice.chargingPaymentId = payment._id;

//       await invoice.save({ session });

//       result = { payment, invoice };
//     });

//     return res.status(201).json({
//       success: true,
//       message: "Walk-in payment recorded successfully",
//       payment: result.payment,
//       invoice: result.invoice,
//     });
//   } catch (error) {
//     return sendError(res, error, "Record walk-in payment");
//   } finally {
//     await session.endSession();
//   }
// };


// ----------------------------------------------------
// 7. DEVELOPMENT: CONFIRM MOCK INVOICE PAYMENT
// ----------------------------------------------------

const confirmMockInvoicePayment = async (req, res) => {
  if (!isDevelopment()) {
    return res.status(403).json({
      success: false,
      message: "Mock payments are disabled in production",
    });
  }

  const { paymentId } = req.params;

  if (!isValidId(paymentId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid payment ID",
    });
  }

  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      const payment = await Payment.findOne({
        _id: paymentId,
        userId: req.user.userId,
        paymentType: "CHARGING_BILL",
        paymentMethod: "MOCK",
      }).session(session);

      if (!payment) throw new Error("PAYMENT_NOT_FOUND");

      const invoice = await Invoice.findOne({
        _id: payment.invoiceId,
        userId: req.user.userId,
      }).session(session);

      if (!invoice) throw new Error("INVOICE_NOT_FOUND");

      if (
        payment.status === "SUCCESS" &&
        invoice.amountDuePaise === 0
      ) {
        result = { payment, invoice, alreadyPaid: true };
        return;
      }

      if (payment.status !== "PENDING") {
        throw new Error("PAYMENT_NOT_PENDING");
      }

      if (payment.amountPaise > getInvoiceBalance(invoice)) {
        throw new Error("AMOUNT_MISMATCH");
      }

      payment.status = "SUCCESS";
      payment.paidAt = new Date();
      payment.transactionReference =
        generateTransactionReference("MOCK-BILL");

      await payment.save({ session });

      invoice.amountPaidPaise += payment.amountPaise;
      invoice.amountDuePaise = getInvoiceBalance(invoice);
      invoice.status =
        invoice.amountDuePaise === 0 ? "PAID" : "UNPAID";

      if (!invoice.chargingPaymentIds.includes(payment._id)) {
        invoice.chargingPaymentIds.push(payment._id);
      }

      invoice.chargingPaymentId = payment._id;

      await invoice.save({ session });

      result = { payment, invoice, alreadyPaid: false };
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyPaid
        ? "Mock invoice payment already confirmed"
        : "Mock invoice payment confirmed",
      payment: result.payment,
      invoice: result.invoice,
    });
  } catch (error) {
    return sendError(res, error, "Mock invoice confirmation");
  } finally {
    await session.endSession();
  }
};


// ----------------------------------------------------
// 8. CREATE RAZORPAY REFUND FOR CANCELLED BOOKING
// Admin only. Refund goes to original deposit payment.
// ----------------------------------------------------

// 8. ADMIN: CHECK / PROCESS CANCELLED BOOKING REFUND
const createCancelledBookingRefund = async (req, res) => {
  const { bookingId } = req.params;

  if (!isValidId(bookingId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid booking ID",
    });
  }

  try {
    const result = await processBookingDepositRefund({
      bookingId,
      reason: "CANCELLED",
    });

    return res.status(result.success ? 200 : 409).json({
      success: result.success,
      message:
        result.message ||
        (result.refund
          ? "Refund status retrieved"
          : "Unable to process booking refund"),
      refund: result.refund || null,
      skipped: result.skipped || false,
      pendingReconciliation:
        result.pendingReconciliation || false,
    });
  } catch (error) {
    console.error("Cancelled booking refund error:", error);

    return sendError(res, error, "Cancelled booking refund");
  }
};


// ----------------------------------------------------
// 9. CREATE RAZORPAY REFUND FOR UNUSED SESSION DEPOSIT
// Admin only.
// ----------------------------------------------------

// const createMockDepositRefund = async (req, res) => {
//   const { invoiceId } = req.params;

//   if (!isValidId(invoiceId)) {
//     return res.status(400).json({
//       success: false,
//       message: "Invalid invoice ID",
//     });
//   }

//   try {
//     const invoice = await Invoice.findById(invoiceId);

//     if (!invoice) throw new Error("INVOICE_NOT_FOUND");

//     if (invoice.depositRefundPaise <= 0) {
//       throw new Error("NO_REFUND_DUE");
//     }

//     if (invoice.depositRefundStatus === "COMPLETED") {
//       throw new Error("REFUND_ALREADY_COMPLETED");
//     }

//     const chargingSession = await ChargingSession.findById(
//       invoice.sessionId
//     );

//     if (!chargingSession || !chargingSession.bookingId) {
//       throw new Error("BOOKING_ONLY");
//     }

//     const booking = await Booking.findById(chargingSession.bookingId);

//     if (!booking) throw new Error("BOOKING_NOT_FOUND");

//     const originalDeposit = await Payment.findOne({
//       _id: booking.depositPaymentId,
//       bookingId: booking._id,
//       userId: booking.userId,
//       paymentType: "SECURITY_DEPOSIT",
//       status: "SUCCESS",
//       paymentMethod: "RAZORPAY",
//     });

//     if (!originalDeposit || !originalDeposit.razorpayPaymentId) {
//       throw new Error("ORIGINAL_PAYMENT_NOT_FOUND");
//     }

//     const existingRefund = await Payment.findById(
//       invoice.depositRefundPaymentId
//     );

//     if (existingRefund) {
//       return res.status(200).json({
//         success: true,
//         message: "Refund record already exists. Check its status.",
//         refund: existingRefund,
//       });
//     }

//     if (
//       invoice.securityDepositAppliedPaise +
//         invoice.depositRefundPaise !==
//       originalDeposit.amountPaise
//     ) {
//       throw new Error("AMOUNT_MISMATCH");
//     }

//     const refund = await Payment.create({
//       invoiceId: invoice._id,
//       bookingId: booking._id,
//       parentPaymentId: originalDeposit._id,
//       userId: booking.userId,
//       stationId: invoice.stationId,
//       amountPaise: invoice.depositRefundPaise,
//       paymentType: "REFUND",
//       paymentMethod: "RAZORPAY",
//       status: "PENDING",
//       settlementStatus: "PROCESSING",
//       refundReason: "Unused booking security deposit",
//     });

//     const gatewayRefund = await razorpay.payments.refund(
//       originalDeposit.razorpayPaymentId,
//       {
//         amount: refund.amountPaise,
//         notes: {
//           refundPaymentId: refund._id.toString(),
//           invoiceId: invoice._id.toString(),
//           reason: "Unused security deposit",
//         },
//       }
//     );

//     refund.razorpayRefundId = gatewayRefund.id;
//     refund.refundReference = gatewayRefund.id;

//     if (gatewayRefund.status === "processed") {
//       refund.status = "REFUNDED";
//       refund.settlementStatus = "COMPLETED";
//       refund.settledAt = new Date();

//       invoice.depositRefundStatus = "COMPLETED";
//       booking.depositRefundPaise = refund.amountPaise;
//       booking.depositStatus =
//         invoice.securityDepositAppliedPaise > 0
//           ? "PARTIALLY_REFUNDED"
//           : "REFUNDED";

//       await invoice.save();
//       await booking.save();
//     } else if (gatewayRefund.status === "failed") {
//       refund.status = "FAILED";
//       refund.settlementStatus = "FAILED";
//       invoice.depositRefundStatus = "FAILED";
//       await invoice.save();
//     } else {
//       invoice.depositRefundStatus = "PROCESSING";
//       await invoice.save();
//     }

//     invoice.depositRefundPaymentId = refund._id;
//     await invoice.save();

//     await refund.save();

//     return res.status(201).json({
//       success: true,
//       message:
//         refund.settlementStatus === "COMPLETED"
//           ? "Unused deposit refund completed"
//           : "Refund submitted to Razorpay. Settlement is pending.",
//       refund,
//       invoice,
//     });
//   } catch (error) {
//     return sendError(res, error, "Unused deposit refund");
//   }
// };

// ----------------------------------------------------
// CREATE RAZORPAY REFUND FOR UNUSED SESSION DEPOSIT
// Admin only
// ----------------------------------------------------

// ----------------------------------------------------
// CREATE RAZORPAY REFUND FOR UNUSED SESSION DEPOSIT
// Admin only
// ----------------------------------------------------

// 9. ADMIN: CHECK / PROCESS UNUSED BOOKING DEPOSIT REFUND
const createMockDepositRefund = async (req, res) => {
  const { invoiceId } = req.params;

  if (!isValidId(invoiceId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid invoice ID",
    });
  }

  try {
    const result = await processUnusedDepositRefund({
      invoiceId,
    });

    const updatedInvoice = await Invoice.findById(invoiceId);

    return res.status(result.success ? 200 : 409).json({
      success: result.success,
      message:
        result.message ||
        (result.refund
          ? "Unused deposit refund status retrieved"
          : "Unable to process unused deposit refund"),
      refund: result.refund || null,
      invoice: updatedInvoice,
      skipped: result.skipped || false,
      pendingReconciliation:
        result.pendingReconciliation || false,
    });
  } catch (error) {
    console.error("Unused deposit refund error:", error);

    return sendError(res, error, "Unused deposit refund");
  }
};

// ----------------------------------------------------
// 10. DEVELOPMENT: CONFIRM MOCK DEPOSIT REFUND
// ----------------------------------------------------

const confirmMockDepositRefund = async (req, res) => {
  if (!isDevelopment()) {
    return res.status(403).json({
      success: false,
      message: "Mock refunds are disabled in production",
    });
  }

  const { paymentId } = req.params;

  if (!isValidId(paymentId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid refund ID",
    });
  }

  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      const refund = await Payment.findOne({
        _id: paymentId,
        userId: req.user.userId,
        paymentType: "REFUND",
        paymentMethod: "MOCK",
      }).session(session);

      if (!refund) throw new Error("PAYMENT_NOT_FOUND");

      if (refund.status === "REFUNDED") {
        result = { refund, alreadyRefunded: true };
        return;
      }

      if (refund.status !== "PENDING") {
        throw new Error("PAYMENT_NOT_PENDING");
      }

      refund.status = "REFUNDED";
      refund.settlementStatus = "COMPLETED";
      refund.paidAt = new Date();
      refund.settledAt = new Date();
      refund.transactionReference =
        generateTransactionReference("MOCK-REFUND");

      await refund.save({ session });

      if (refund.invoiceId) {
        const invoice = await Invoice.findById(
          refund.invoiceId
        ).session(session);

        if (invoice) {
          invoice.depositRefundStatus = "COMPLETED";
          await invoice.save({ session });
        }
      }

      if (refund.bookingId) {
        const booking = await Booking.findById(
          refund.bookingId
        ).session(session);

        if (booking) {
          booking.depositRefundPaise = refund.amountPaise;
          booking.depositStatus =
            booking.cancellationFeePaise > 0
              ? "PARTIALLY_REFUNDED"
              : "REFUNDED";

          await booking.save({ session });
        }
      }

      result = { refund, alreadyRefunded: false };
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyRefunded
        ? "Refund already completed"
        : "Mock refund completed",
      refund: result.refund,
    });
  } catch (error) {
    return sendError(res, error, "Mock refund confirmation");
  } finally {
    await session.endSession();
  }
};


// ----------------------------------------------------
// 11. GET MY PAYMENT HISTORY
// ----------------------------------------------------
// const getMyPayments = async (req, res) => {
//   try {
//     const payments = await Payment.find({
//       userId: req.user.userId,
//     })
//       .populate("bookingId", "bookingReference status startAt endAt")
//       .populate(
//         "invoiceId",
//         "invoiceNumber totalAmountPaise amountDuePaise status"
//       )
//       .populate("stationId", "name stationCode")
//       .sort({ createdAt: -1 });

//     return res.status(200).json({
//       success: true,
//       count: payments.length,
//       payments,
//     });
//   } catch (error) {
//     return sendError(res, error, "Get payment history");
//   }
// };

// ----------------------------------------------------
// GET MY PAYMENT HISTORY
// ----------------------------------------------------

const getMyPayments = async (req, res) => {
  try {
    const payments = await Payment.find({
      userId: req.user.userId,
    })
      .populate(
        "bookingId",
        "bookingReference status startAt endAt"
      )
      .populate(
        "invoiceId",
        [
          "invoiceNumber",
          "totalAmountPaise",
          "amountDuePaise",
          "amountPaidPaise",
          "securityDepositAppliedPaise",
          "depositRefundPaise",
          "depositRefundStatus",
          "status",
        ].join(" ")
      )
      .populate(
        "stationId",
        "name stationCode"
      )
      .populate(
        "parentPaymentId",
        "transactionReference razorpayPaymentId amountPaise paymentType status"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: payments.length,
      payments,
    });
  } catch (error) {
    return sendError(res, error, "Get payment history");
  }
};


// ----------------------------------------------------
// 12. ADMIN: GET ALL PAYMENTS
// ----------------------------------------------------

const getAllPayments = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const filter = {};

    if (req.query.status) filter.status = req.query.status;
    if (req.query.paymentType) filter.paymentType = req.query.paymentType;

    const [payments, total] = await Promise.all([
      Payment.find(filter)
        .populate("userId", "name email phone")
        .populate("stationId", "name stationCode")
        .populate("bookingId", "bookingReference status")
        .populate("invoiceId", "invoiceNumber status")
        .populate("collectedBy", "name email")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Payment.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      payments,
    });
  } catch (error) {
    return sendError(res, error, "Get all payments");
  }
};


// ----------------------------------------------------
// 13. GET PAYMENT DETAILS BY ID
// ----------------------------------------------------
// const getPaymentById = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!isValidId(id)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid payment ID",
//       });
//     }

//     const query = { _id: id };

//     if (req.user.role === "EV_OWNER") {
//       query.userId = req.user.userId;
//     }

//     const payment = await Payment.findOne(query)
//       .populate("userId", "name email phone")
//       .populate("bookingId", "bookingReference status startAt endAt")
//       .populate("invoiceId", "invoiceNumber totalAmountPaise amountDuePaise")
//       .populate("stationId", "name stationCode")
//       .populate("collectedBy", "name email");

//     if (!payment) throw new Error("PAYMENT_NOT_FOUND");

//     return res.status(200).json({
//       success: true,
//       payment,
//     });
//   } catch (error) {
//     return sendError(res, error, "Get payment details");
//   }
// };
// ----------------------------------------------------
// GET PAYMENT DETAILS BY ID
// ----------------------------------------------------

const getPaymentById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID",
      });
    }

    const query = { _id: id };

    if (req.user.role === "EV_OWNER") {
      query.userId = req.user.userId;
    }

    const payment = await Payment.findOne(query)
      .populate("userId", "name email")
      .populate(
        "bookingId",
        "bookingReference status startAt endAt"
      )
      .populate(
        "invoiceId",
        [
          "invoiceNumber",
          "totalAmountPaise",
          "amountDuePaise",
          "amountPaidPaise",
          "securityDepositAppliedPaise",
          "depositRefundPaise",
          "depositRefundStatus",
          "status",
        ].join(" ")
      )
      .populate("stationId", "name stationCode")
      .populate(
        "parentPaymentId",
        "transactionReference amountPaise paymentType status"
      );

    if (!payment) throw new Error("PAYMENT_NOT_FOUND");

    // If the selected transaction is the original deposit,
    // retrieve all refund transactions linked to it.
    const originalPaymentId =
      payment.paymentType === "REFUND"
        ? payment.parentPaymentId?._id
        : payment._id;

const refunds = originalPaymentId
  ? await Payment.find({
      parentPaymentId: originalPaymentId,
      userId: payment.userId._id || payment.userId,
      paymentType: "REFUND",
    }).sort({ createdAt: -1 })
  : [];

    return res.status(200).json({
      success: true,
      payment,
      refunds,
    });
  } catch (error) {
    return sendError(res, error, "Get payment details");
  }
};



module.exports = {
  confirmMockDepositPayment,
  createInvoicePayment,
  confirmMockInvoicePayment,
  createMockDepositRefund,
  confirmMockDepositRefund,
  createCancelledBookingRefund,
  getMyPayments,
  getPaymentById,
  getAllPayments,
  createRazorpayDepositOrder,
  verifyRazorpayDepositPayment,
  verifyRazorpayInvoicePayment,
  recordWalkInInvoicePayment,
  createOperatorWalkInInvoiceOrder,
  verifyOperatorWalkInInvoicePayment,
};


// const mongoose = require("mongoose");
// const Razorpay = require("razorpay");
// const crypto = require("crypto");

// const Payment = require("../models/Payment");
// const Booking = require("../models/Booking");

// const ChargingSession = require("../models/ChargingSession");
// const Invoice = require("../models/Invoice");

// const razorpay = new Razorpay({
//   key_id: process.env.RAZORPAY_KEY_ID,
//   key_secret: process.env.RAZORPAY_KEY_SECRET,
// });

// const isValidId = (id) =>
//   mongoose.Types.ObjectId.isValid(id);

// const isDevelopment = () =>
//   process.env.NODE_ENV !== "production";

// const generateTransactionReference = (prefix) =>
//   prefix + "-" + new mongoose.Types.ObjectId().toString();


// // 1. Confirm security deposit (Development only)
// const confirmMockDepositPayment = async (req, res) => {
//   const { paymentId } = req.params;

//   if (!isDevelopment()) {
//     return res.status(403).json({
//       success: false,
//       message: "Mock payments are disabled in production",
//     });
//   }

//   if (!isValidId(paymentId)) {
//     return res.status(400).json({
//       success: false,
//       message: "Invalid payment ID",
//     });
//   }

//   let session;
  
//   try {
//     session = await mongoose.startSession();
//     let result;

//     await session.withTransaction(async () => {
//       const payment = await Payment.findOne({
//         _id: paymentId,
//         userId: req.user.userId,
//         paymentType: "SECURITY_DEPOSIT",
//       }).session(session);

//       if (!payment) throw new Error("PAYMENT_NOT_FOUND");

//       const booking = await Booking.findOne({
//         _id: payment.bookingId,
//         userId: req.user.userId,
//         depositPaymentId: payment._id,
//       }).session(session);

//       if (!booking) throw new Error("BOOKING_NOT_FOUND");

//       if (
//         payment.status === "SUCCESS" &&
//         booking.status === "CONFIRMED" &&
//         booking.depositStatus === "PAID"
//       ) {
//         result = { payment, booking, alreadyPaid: true };
//         return;
//       }

//       if (payment.status !== "PENDING") {
//         throw new Error("PAYMENT_NOT_PENDING");
//       }

//       if (booking.status !== "PENDING_PAYMENT") {
//         throw new Error("BOOKING_NOT_PENDING");
//       }

//       if (
//         !booking.paymentExpiresAt ||
//         booking.paymentExpiresAt <= new Date()
//       ) {
//         throw new Error("PAYMENT_EXPIRED");
//       }

//       if (payment.amountPaise !== booking.securityDepositPaise) {
//         throw new Error("AMOUNT_MISMATCH");
//       }

//       payment.status = "SUCCESS";
//       payment.paidAt = new Date();
//       payment.transactionReference =
//         generateTransactionReference("MOCK-DEP");

//       await payment.save({ session });

//       booking.status = "CONFIRMED";
//       booking.depositStatus = "PAID";
//       booking.paymentExpiresAt = null;

//       await booking.save({ session });

//       result = { payment, booking, alreadyPaid: false };
//     });

//     return res.status(200).json({
//       success: true,
//       message: result.alreadyPaid
//         ? "Deposit was already confirmed"
//         : "Security deposit payment successful. Booking confirmed.",
//       payment: result.payment,
//       booking: result.booking,
//     });

//   } catch (error) {
//     const errors = {
//       PAYMENT_NOT_FOUND: [404, "Payment not found"],
//       BOOKING_NOT_FOUND: [404, "Booking not found"],
//       PAYMENT_NOT_PENDING: [400, "Payment is not pending"],
//       BOOKING_NOT_PENDING: [400, "Booking is not awaiting payment"],
//       PAYMENT_EXPIRED: [400, "Payment time expired"],
//       AMOUNT_MISMATCH: [400, "Payment amount does not match deposit"],
//     };

//     const [status, message] = errors[error.message] || [
//       500,
//       "Unable to confirm deposit payment",
//     ];

//     console.error("Deposit confirmation error:", error);

//     return res.status(status).json({
//       success: false,
//       message,
//     });

//   } finally {
//     if (session) {
//       await session.endSession();
//     }
//   }
// };


// // 2. Create payment for remaining invoice amount
// const createInvoicePayment = async (req, res) => {
//   const { invoiceId } = req.params;

//   if (!isValidId(invoiceId)) {
//     return res.status(400).json({
//       success: false,
//       message: "Invalid invoice ID",
//     });
//   }

//   const session = await mongoose.startSession();

//   try {
//     let result;

//     await session.withTransaction(async () => {
//       const invoice = await Invoice.findOne({
//         _id: invoiceId,
//         userId: req.user.userId,
//       }).session(session);

//       if (!invoice) throw new Error("INVOICE_NOT_FOUND");

//       if (invoice.status === "PAID") {
//         throw new Error("INVOICE_ALREADY_PAID");
//       }

//       if (invoice.status === "VOID") {
//         throw new Error("INVOICE_VOID");
//       }

//       if (invoice.amountDuePaise <= 0) {
//         throw new Error("NO_AMOUNT_DUE");
//       }

//       // Return an existing pending payment instead of creating duplicates
//       if (invoice.chargingPaymentId) {
//         const existingPayment = await Payment.findById(
//           invoice.chargingPaymentId
//         ).session(session);

//         if (existingPayment && existingPayment.status === "PENDING") {
//           result = { payment: existingPayment, alreadyCreated: true };
//           return;
//         }

//         if (existingPayment && existingPayment.status === "SUCCESS") {
//           throw new Error("INVOICE_ALREADY_PAID");
//         }
//         invoice.chargingPaymentId = null;
//       }

//       const [payment] = await Payment.create(
//         [
//           {
//             invoiceId: invoice._id,
//             userId: req.user.userId,
//             amountPaise: invoice.amountDuePaise,
//             paymentType: "CHARGING_BILL",
//             paymentMethod: "MOCK",
//             status: "PENDING",
//           },
//         ],
//         { session }
//       );

//       invoice.chargingPaymentId = payment._id;
//       invoice.status = "UNPAID";

//       await invoice.save({ session });

//       result = { payment, alreadyCreated: false };
//     });

//     return res.status(201).json({
//       success: true,
//       message: result.alreadyCreated
//         ? "An invoice payment is already pending"
//         : "Invoice payment created",
//       payment: result.payment,
//       amountPaise: result.payment.amountPaise,
//       amountRupees: result.payment.amountPaise / 100,
//     });

//   } catch (error) {
//     const errors = {
//       INVOICE_NOT_FOUND: [404, "Invoice not found"],
//       INVOICE_ALREADY_PAID: [400, "Invoice is already paid"],
//       INVOICE_VOID: [400, "This invoice is void"],
//       NO_AMOUNT_DUE: [400, "No outstanding amount"],
//     };

//     const [status, message] = errors[error.message] || [
//       500,
//       "Unable to create invoice payment",
//     ];

//     console.error("Create invoice payment error:", error);

//     return res.status(status).json({
//       success: false,
//       message,
//     });

//   } finally {
//     await session.endSession();
//   }
// };


// // 3. Confirm invoice payment (Development only)
// const confirmMockInvoicePayment = async (req, res) => {
//   const { paymentId } = req.params;

//   if (!isDevelopment()) {
//     return res.status(403).json({
//       success: false,
//       message: "Mock payments are disabled in production",
//     });
//   }

//   if (!isValidId(paymentId)) {
//     return res.status(400).json({
//       success: false,
//       message: "Invalid payment ID",
//     });
//   }

//   const session = await mongoose.startSession();

//   try {
//     let result;

//     await session.withTransaction(async () => {
//       const payment = await Payment.findOne({
//         _id: paymentId,
//         userId: req.user.userId,
//         paymentType: "CHARGING_BILL",
//       }).session(session);

//       if (!payment) throw new Error("PAYMENT_NOT_FOUND");

//       const invoice = await Invoice.findOne({
//         _id: payment.invoiceId,
//         userId: req.user.userId,
//         chargingPaymentId: payment._id,
//       }).session(session);

//       if (!invoice) throw new Error("INVOICE_NOT_FOUND");

//       if (payment.status === "SUCCESS" && invoice.status === "PAID") {
//         result = { payment, invoice, alreadyPaid: true };
//         return;
//       }

//       if (payment.status !== "PENDING") {
//         throw new Error("PAYMENT_NOT_PENDING");
//       }

//       if (invoice.status !== "UNPAID") {
//         throw new Error("INVOICE_NOT_UNPAID");
//       }

//       if (payment.amountPaise !== invoice.amountDuePaise) {
//         throw new Error("AMOUNT_MISMATCH");
//       }

//       payment.status = "SUCCESS";
//       payment.paidAt = new Date();
//       payment.transactionReference =
//         generateTransactionReference("MOCK-BILL");

//       await payment.save({ session });

//      invoice.amountPaidPaise += payment.amountPaise;

//     invoice.amountDuePaise =
//     Math.max(
//         0,
//         invoice.totalAmountPaise -
//         invoice.securityDepositAppliedPaise -
//         invoice.amountPaidPaise
//     );

//     invoice.status =
//     invoice.amountDuePaise === 0 ? "PAID" : "UNPAID";

//     await invoice.save({ session });

//       result = { payment, invoice, alreadyPaid: false };
//     });

//     return res.status(200).json({
//       success: true,
//       message: result.alreadyPaid
//         ? "Invoice payment was already confirmed"
//         : "Charging bill payment successful",
//       payment: result.payment,
//       invoice: result.invoice,
//     });

//   } catch (error) {
//     const errors = {
//       PAYMENT_NOT_FOUND: [404, "Payment not found"],
//       INVOICE_NOT_FOUND: [404, "Invoice not found"],
//       PAYMENT_NOT_PENDING: [400, "Payment is not pending"],
//       INVOICE_NOT_UNPAID: [400, "Invoice is not awaiting payment"],
//       AMOUNT_MISMATCH: [400, "Payment amount does not match invoice balance"],
//     };

//     const [status, message] = errors[error.message] || [
//       500,
//       "Unable to confirm invoice payment",
//     ];

//     console.error("Invoice payment confirmation error:", error);

//     return res.status(status).json({
//       success: false,
//       message,
//     });

//   } finally {
//     await session.endSession();
//   }
// };


// // 4. Create unused deposit refund (Development only)
// const createMockDepositRefund = async (req, res) => {
//   const { invoiceId } = req.params;

//   if (!isDevelopment()) {
//     return res.status(403).json({
//       success: false,
//       message: "Mock refunds are disabled in production",
//     });
//   }

//   if (!isValidId(invoiceId)) {
//     return res.status(400).json({
//       success: false,
//       message: "Invalid invoice ID",
//     });
//   }

//   const session = await mongoose.startSession();

//   try {
//     let result;

//     await session.withTransaction(async () => {
//       const invoice = await Invoice.findOne({
//         _id: invoiceId,
//         userId: req.user.userId,
//       }).session(session);

//       if (!invoice) throw new Error("INVOICE_NOT_FOUND");

//       if (invoice.depositRefundPaise <= 0) {
//         throw new Error("NO_REFUND_DUE");
//       }

//       if (invoice.depositRefundStatus === "COMPLETED") {
//         throw new Error("REFUND_ALREADY_COMPLETED");
//       }

//       if (invoice.depositRefundStatus === "PENDING" &&
//           invoice.depositRefundPaymentId) {
//         const existingRefund = await Payment.findById(
//           invoice.depositRefundPaymentId
//         ).session(session);

//         if (existingRefund && existingRefund.status === "PENDING") {
//           result = { payment: existingRefund, alreadyCreated: true };
//           return;
//         }

//         if (existingRefund && existingRefund.status === "REFUNDED") {
//           throw new Error("REFUND_ALREADY_COMPLETED");
//         }
//       }

//       const chargingSession = await ChargingSession.findById(invoice.sessionId).session(session);

//       if (!chargingSession || !chargingSession.bookingId) {
//         throw new Error("BOOKING_NOT_FOUND");
//       }

//       const booking = await Booking.findOne({
//         _id: chargingSession.bookingId,
//         userId: req.user.userId,
//       }).session(session);

//       if (!booking || !booking.depositPaymentId) {
//         throw new Error("BOOKING_NOT_FOUND");
//       }

//       const originalDeposit = await Payment.findOne({
//         _id: booking.depositPaymentId,
//         bookingId: booking._id,
//         userId: req.user.userId,
//         paymentType: "SECURITY_DEPOSIT",
//         status: "SUCCESS",
//       }).session(session);

//       if (!originalDeposit) {
//         throw new Error("DEPOSIT_NOT_VERIFIED");
//       }

//       if (
//         invoice.securityDepositAppliedPaise +
//           invoice.depositRefundPaise !== originalDeposit.amountPaise
//       ) {
//         throw new Error("DEPOSIT_RECONCILIATION_ERROR");
//       }

//       const [refundPayment] = await Payment.create(
//         [
//           {
//             invoiceId: invoice._id,
//             bookingId: booking._id,
//             parentPaymentId: originalDeposit._id,
//             userId: req.user.userId,
//             amountPaise: invoice.depositRefundPaise,
//             paymentType: "REFUND",
//             paymentMethod: "MOCK",
//             status: "PENDING",
//           },
//         ],
//         { session }
//       );

//       invoice.depositRefundPaymentId = refundPayment._id;
//       invoice.depositRefundStatus = "PENDING";

//       await invoice.save({ session });

//       result = { payment: refundPayment, alreadyCreated: false };
//     });

//     return res.status(201).json({
//       success: true,
//       message: result.alreadyCreated
//         ? "A deposit refund is already pending"
//         : "Deposit refund transaction created",
//       refund: result.payment,
//       amountPaise: result.payment.amountPaise,
//       amountRupees: result.payment.amountPaise / 100,
//     });

//   } catch (error) {
//     const errors = {
//       INVOICE_NOT_FOUND: [404, "Invoice not found"],
//       NO_REFUND_DUE: [400, "No deposit refund is due"],
//       REFUND_ALREADY_COMPLETED: [400, "Deposit refund already completed"],
//       BOOKING_NOT_FOUND: [404, "Associated booking not found"],
//       DEPOSIT_NOT_VERIFIED: [409, "Original deposit payment not verified"],
//       DEPOSIT_RECONCILIATION_ERROR: [409, "Deposit amount reconciliation failed"],
//     };

//     const [status, message] = errors[error.message] || [
//       500,
//       "Unable to create deposit refund",
//     ];

//     console.error("Create deposit refund error:", error);

//     return res.status(status).json({
//       success: false,
//       message,
//     });

//   } finally {
//     await session.endSession();
//   }
// };


// // 5. Confirm deposit refund (Development only)
// const confirmMockDepositRefund = async (req, res) => {
//   const { paymentId } = req.params;

//   if (!isDevelopment()) {
//     return res.status(403).json({
//       success: false,
//       message: "Mock refunds are disabled in production",
//     });
//   }

//   if (!isValidId(paymentId)) {
//     return res.status(400).json({
//       success: false,
//       message: "Invalid refund ID",
//     });
//   }

//   const session = await mongoose.startSession();

//   try {
//     let result;

//     await session.withTransaction(async () => {
//       const refundPayment = await Payment.findOne({
//         _id: paymentId,
//         userId: req.user.userId,
//         paymentType: "REFUND",
//       }).session(session);

//       if (!refundPayment) throw new Error("REFUND_NOT_FOUND");

//       const invoice = await Invoice.findOne({
//         _id: refundPayment.invoiceId,
//         userId: req.user.userId,
//         depositRefundPaymentId: refundPayment._id,
//       }).session(session);

//       if (!invoice) throw new Error("INVOICE_NOT_FOUND");

//       if (
//         refundPayment.status === "REFUNDED" &&
//         invoice.depositRefundStatus === "COMPLETED"
//       ) {
//         result = { refundPayment, invoice, alreadyRefunded: true };
//         return;
//       }

//       if (refundPayment.status !== "PENDING") {
//         throw new Error("REFUND_NOT_PENDING");
//       }

//       if (refundPayment.amountPaise !== invoice.depositRefundPaise) {
//         throw new Error("REFUND_AMOUNT_MISMATCH");
//       }

//       const chargingSession = await ChargingSession.findById(
//         invoice.sessionId
//         ).session(session);

//       if (!chargingSession || !chargingSession.bookingId) {
//         throw new Error("BOOKING_NOT_FOUND");
//       }

//       const booking = await Booking.findOne({
//         _id: chargingSession.bookingId,
//         userId: req.user.userId,
//       }).session(session);

//       if (!booking) throw new Error("BOOKING_NOT_FOUND");

//       refundPayment.status = "REFUNDED";
//       refundPayment.paidAt = new Date();
//       refundPayment.transactionReference =
//         generateTransactionReference("MOCK-REFUND");

//       await refundPayment.save({ session });

//       invoice.depositRefundStatus = "COMPLETED";
//       await invoice.save({ session });

//       booking.depositRefundPaise = invoice.depositRefundPaise;
//       booking.depositStatus =
//         invoice.securityDepositAppliedPaise > 0
//           ? "PARTIALLY_REFUNDED"
//           : "REFUNDED";

//       await booking.save({ session });

//       result = { refundPayment, invoice, alreadyRefunded: false };
//     });

//     return res.status(200).json({
//       success: true,
//       message: result.alreadyRefunded
//         ? "Deposit refund was already completed"
//         : "Deposit refund completed successfully",
//       refund: result.refundPayment,
//       invoice: result.invoice,
//     });

//   } catch (error) {
//     const errors = {
//       REFUND_NOT_FOUND: [404, "Refund transaction not found"],
//       INVOICE_NOT_FOUND: [404, "Invoice not found"],
//       REFUND_NOT_PENDING: [400, "Refund is not pending"],
//       REFUND_AMOUNT_MISMATCH: [400, "Refund amount does not match invoice"],
//       BOOKING_NOT_FOUND: [404, "Associated booking not found"],
//     };

//     const [status, message] = errors[error.message] || [
//       500,
//       "Unable to confirm deposit refund",
//     ];

//     console.error("Confirm deposit refund error:", error);

//     return res.status(status).json({
//       success: false,
//       message,
//     });

//   } finally {
//     await session.endSession();
//   }
// };


// // 6. Create refund for a cancelled booking (Development only)
// const createCancelledBookingRefund = async (req, res) => {
//   const { bookingId } = req.params;

//   if (!isDevelopment()) {
//     return res.status(403).json({
//       success: false,
//       message: "Mock refunds are disabled in production",
//     });
//   }

//   if (!isValidId(bookingId)) {
//     return res.status(400).json({
//       success: false,
//       message: "Invalid booking ID",
//     });
//   }

//   let session;

//   try {
//     session = await mongoose.startSession();
//     let result;

//     await session.withTransaction(async () => {
//       const booking = await Booking.findOne({
//         _id: bookingId,
//         status: "CANCELLED",
//       }).session(session);

//       if (!booking) throw new Error("BOOKING_NOT_FOUND");

//       if (booking.depositStatus !== "PAID") {
//         throw new Error("DEPOSIT_NOT_REFUNDABLE");
//       }

//       const originalDeposit = await Payment.findOne({
//         _id: booking.depositPaymentId,
//         paymentType: "SECURITY_DEPOSIT",
//         status: "SUCCESS"
//       }).session(session);

//       if (
//         !originalDeposit ||
//         originalDeposit.bookingId.toString() !== booking._id.toString() ||
//         originalDeposit.userId.toString() !== booking.userId.toString()
//       ) {
//         throw new Error("Original deposit payment not verified");
//       }

//       if (!originalDeposit) {
//         throw new Error("DEPOSIT_NOT_VERIFIED");
//       }

//       // Check whether a refund already exists
//       const existingRefund = await Payment.findOne({
//         parentPaymentId: originalDeposit._id,
//         paymentType: "REFUND",
//       }).session(session);

// if (existingRefund) {
//   if (existingRefund.status === "PENDING") {
//     existingRefund.userId = booking.userId;
//     await existingRefund.save({ session });

//     return res.status(200).json({
//       success: true,
//       message: "Existing pending refund verified successfully",
//       refund: existingRefund,
//       amountPaise: existingRefund.amountPaise,
//       amountRupees: existingRefund.amountPaise / 100
//     });
//   }

//   if (existingRefund.status === "REFUNDED") {
//     throw new Error("This booking deposit has already been refunded");
//   }
// }
//       const refundableAmount =
//         originalDeposit.amountPaise -
//         booking.cancellationFeePaise;

//       if (refundableAmount <= 0) {
//         throw new Error("NO_REFUND_DUE");
//       }

//       const [refund] = await Payment.create(
//         [
//           {
//             bookingId: booking._id,
//             parentPaymentId: originalDeposit._id,
//             userId: req.user.userId,
//             amountPaise: refundableAmount,
//             paymentType: "REFUND",
//             paymentMethod: "MOCK",
//             status: "PENDING",
//           },
//         ],
//         { session }
//       );

//       result = {
//         refund,
//         alreadyCreated: false,
//       };
//     });

//     return res.status(201).json({
//       success: true,
//       message: result.alreadyCreated
//         ? "A booking refund is already pending"
//         : "Booking refund created successfully",
//       refund: result.refund,
//       amountPaise: result.refund.amountPaise,
//       amountRupees: result.refund.amountPaise / 100,
//     });

//   } catch (error) {
//     const errors = {
//       BOOKING_NOT_FOUND: [404, "Cancelled booking not found"],
//       DEPOSIT_NOT_REFUNDABLE: [400, "Booking deposit is not refundable"],
//       DEPOSIT_NOT_VERIFIED: [409, "Original deposit payment not verified"],
//       REFUND_ALREADY_COMPLETED: [400, "Booking deposit already refunded"],
//       NO_REFUND_DUE: [400, "No refund amount is due"],
//     };

//     const [status, message] = errors[error.message] || [
//       500,
//       "Unable to create booking refund",
//     ];

//     console.error("Cancelled booking refund error:", error);

//     return res.status(status).json({
//       success: false,
//       message,
//     });

//   } finally {
//     if (session) await session.endSession();
//   }
// };


// // 7. Get logged-in user's payment history
// const getMyPayments = async (req, res) => {
//   try {
//     const payments = await Payment.find({
//       userId: req.user.userId,
//     })
//       .populate("bookingId", "bookingReference status startAt endAt")
//       .populate("invoiceId", "invoiceNumber totalAmountPaise amountDuePaise")
//       .sort({ createdAt: -1 });

//     return res.status(200).json({
//       success: true,
//       count: payments.length,
//       payments,
//     });

//   } catch (error) {
//     console.error("Get my payments error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Unable to fetch payment history",
//     });
//   }
// };


// // 8. Get payment details by ID
// const getPaymentById = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!isValidId(id)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid payment ID",
//       });
//     }

//     // EV Owner can access only their own payment.
//     // Admin can access any payment.
//     const query = { _id: id };

//     if (req.user.role === "EV_OWNER") {
//       query.userId = req.user.userId;
//     }

//     const payment = await Payment.findOne(query)
//       .populate("bookingId", "bookingReference status startAt endAt")
//       .populate("invoiceId", "invoiceNumber totalAmountPaise amountDuePaise")
//       .populate("userId", "name email phone");

//     if (!payment) {
//       return res.status(404).json({
//         success: false,
//         message: "Payment not found",
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       payment,
//     });

//   } catch (error) {
//     console.error("Get payment by ID error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Unable to fetch payment details",
//     });
//   }
// };


// // Create Razorpay order for booking security deposit
// const createRazorpayDepositOrder = async (req, res) => {
//   try {
//     const { bookingId } = req.body;

//     if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
//       return res.status(400).json({
//         success: false,
//         message: "Valid booking ID is required"
//       });
//     }

//     const booking = await Booking.findOne({
//       _id: bookingId,
//       userId: req.user.userId,
//       status: "PENDING_PAYMENT",
//       depositStatus: "PENDING",
//       paymentExpiresAt: { $gt: new Date() }
//     });

//     if (!booking) {
//       return res.status(404).json({
//         success: false,
//         message: "Pending booking not found or payment hold expired"
//       });
//     }

//     const payment = await Payment.findOne({
//       _id: booking.depositPaymentId,
//       bookingId: booking._id,
//       userId: req.user.userId,
//       paymentType: "SECURITY_DEPOSIT",
//       status: "PENDING"
//     });

//     if (!payment) {
//       return res.status(404).json({
//         success: false,
//         message: "Pending security deposit payment not found"
//       });
//     }

//     // Reuse an existing Razorpay order if already created.
//     if (payment.razorpayOrderId) {
//       return res.status(200).json({
//         success: true,
//         message: "Existing Razorpay order retrieved",
//         orderId: payment.razorpayOrderId,
//         amount: payment.amountPaise,
//         currency: "INR",
//         keyId: process.env.RAZORPAY_KEY_ID
//       });
//     }

//     const order = await razorpay.orders.create({
//       amount: payment.amountPaise,
//       currency: "INR",
//       receipt: booking.bookingReference,
//       notes: {
//         bookingId: booking._id.toString(),
//         paymentId: payment._id.toString(),
//         paymentType: "SECURITY_DEPOSIT"
//       }
//     });

//     payment.razorpayOrderId = order.id;
//     await payment.save();

//     return res.status(201).json({
//       success: true,
//       message: "Razorpay order created successfully",
//       orderId: order.id,
//       amount: order.amount,
//       currency: order.currency,
//       keyId: process.env.RAZORPAY_KEY_ID
//     });

//   } catch (error) {
//     console.error("Create Razorpay deposit order error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Unable to create Razorpay deposit order"
//     });
//   }
// };


// const verifyRazorpayDepositPayment = async (req, res) => {
//   const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

//   if (
//     !bookingId ||
//     !isValidId(bookingId) ||
//     !razorpay_order_id ||
//     !razorpay_payment_id ||
//     !razorpay_signature
//   ) {
//     return res.status(400).json({
//       success: false,
//       message: "Booking ID and Razorpay payment details are required",
//     });
//   }

//   let session;

//   try {
//     // Verify the signature using the Razorpay secret
//     const expectedSignature = crypto
//       .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
//       .update(`${razorpay_order_id}|${razorpay_payment_id}`)
//       .digest("hex");

//     const signatureBuffer = Buffer.from(razorpay_signature, "hex");
//     const expectedBuffer = Buffer.from(expectedSignature, "hex");

//     if (
//       signatureBuffer.length !== expectedBuffer.length ||
//       !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid Razorpay payment signature",
//       });
//     }

//     // Fetch payment from Razorpay, not just the frontend response
//     const razorpayPayment = await razorpay.payments.fetch(
//       razorpay_payment_id
//     );

//     if (
//       razorpayPayment.order_id !== razorpay_order_id ||
//       razorpayPayment.status !== "captured" ||
//       razorpayPayment.currency !== "INR"
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: "Razorpay payment is not successfully captured",
//       });
//     }

//     session = await mongoose.startSession();

//     let result;

//     await session.withTransaction(async () => {
//       const booking = await Booking.findOne({
//         _id: bookingId,
//         userId: req.user.userId,
//       }).session(session);

//       if (!booking) throw new Error("BOOKING_NOT_FOUND");

//       const payment = await Payment.findOne({
//         _id: booking.depositPaymentId,
//         bookingId: booking._id,
//         userId: req.user.userId,
//         paymentType: "SECURITY_DEPOSIT",
//       }).session(session);

//       if (!payment) throw new Error("PAYMENT_NOT_FOUND");

//       // Idempotency: don't process an already successful payment again
//       if (
//         payment.status === "SUCCESS" &&
//         booking.depositStatus === "PAID" &&
//         payment.razorpayPaymentId === razorpay_payment_id
//       ) {
//         result = { payment, booking, alreadyPaid: true };
//         return;
//       }

//       if (payment.status !== "PENDING") {
//         throw new Error("PAYMENT_NOT_PENDING");
//       }

//       if (booking.status !== "PENDING_PAYMENT") {
//         throw new Error("BOOKING_NOT_PENDING");
//       }

//       if (
//         !booking.paymentExpiresAt ||
//         booking.paymentExpiresAt <= new Date()
//       ) {
//         throw new Error("PAYMENT_EXPIRED");
//       }

//       if (
//         !payment.razorpayOrderId ||
//         payment.razorpayOrderId !== razorpay_order_id
//       ) {
//         throw new Error("ORDER_MISMATCH");
//       }

//       if (
//         payment.amountPaise !== booking.securityDepositPaise ||
//         razorpayPayment.amount !== payment.amountPaise
//       ) {
//         throw new Error("AMOUNT_MISMATCH");
//       }

//       payment.status = "SUCCESS";
//       payment.paymentMethod = "RAZORPAY";
//       payment.razorpayPaymentId = razorpay_payment_id;
//       payment.transactionReference = razorpay_payment_id;
//       payment.paidAt = new Date();

//       await payment.save({ session });

//       booking.status = "CONFIRMED";
//       booking.depositStatus = "PAID";
//       booking.paymentExpiresAt = null;

//       await booking.save({ session });

//       result = { payment, booking, alreadyPaid: false };
//     });

//     return res.status(200).json({
//       success: true,
//       message: result.alreadyPaid
//         ? "Payment was already verified"
//         : "Razorpay payment verified. Booking confirmed.",
//       payment: result.payment,
//       booking: result.booking,
//     });

//   } catch (error) {
//     const errors = {
//       BOOKING_NOT_FOUND: [404, "Booking not found"],
//       PAYMENT_NOT_FOUND: [404, "Security deposit payment not found"],
//       PAYMENT_NOT_PENDING: [400, "Payment is not pending"],
//       BOOKING_NOT_PENDING: [400, "Booking is not awaiting payment"],
//       PAYMENT_EXPIRED: [400, "Booking payment hold has expired"],
//       ORDER_MISMATCH: [400, "Razorpay order does not match this booking"],
//       AMOUNT_MISMATCH: [400, "Payment amount does not match booking deposit"],
//     };

//     const [status, message] = errors[error.message] || [
//       500,
//       "Unable to verify Razorpay payment",
//     ];

//     console.error("Razorpay verification error:", error);

//     return res.status(status).json({
//       success: false,
//       message,
//     });

//   } finally {
//     if (session) {
//       await session.endSession();
//     }
//   }
// };


// module.exports = {
//   confirmMockDepositPayment,
//   createInvoicePayment,
//   confirmMockInvoicePayment,
//   createMockDepositRefund,
//   confirmMockDepositRefund,
//   createCancelledBookingRefund,
//   getMyPayments,
//   getPaymentById,
//   createRazorpayDepositOrder,
//   verifyRazorpayDepositPayment,
// };

// const mongoose = require("mongoose");

// const Payment = require("../models/Payment");
// const Booking = require("../models/Booking");

// // 1. Confirm security deposit (Development only)
// const confirmMockDepositPayment = async (req, res) => {
//   const { paymentId } = req.params;

//   if (process.env.NODE_ENV === "production") {
//     return res.status(403).json({
//       success: false,
//       message: "Mock payments are disabled in production",
//     });
//   }

//   if (!mongoose.Types.ObjectId.isValid(paymentId)) {
//     return res.status(400).json({
//       success: false,
//       message: "Invalid payment ID",
//     });
//   }

//   const session = await mongoose.startSession();

//   try {
//     let result;

//     await session.withTransaction(async () => {
//       const payment = await Payment.findOne({
//         _id: paymentId,
//         userId: req.user.userId,
//         paymentType: "SECURITY_DEPOSIT",
//       }).session(session);

//       if (!payment) {
//         throw new Error("PAYMENT_NOT_FOUND");
//       }

//       const booking = await Booking.findOne({
//         _id: payment.bookingId,
//         userId: req.user.userId,
//         depositPaymentId: payment._id,
//       }).session(session);

//       if (!booking) {
//         throw new Error("BOOKING_NOT_FOUND");
//       }

//       // Handle repeated requests safely
//       if (
//         payment.status === "SUCCESS" &&
//         booking.status === "CONFIRMED" &&
//         booking.depositStatus === "PAID"
//       ) {
//         result = { payment, booking, alreadyPaid: true };
//         return;
//       }

//       if (payment.status !== "PENDING") {
//         throw new Error("PAYMENT_NOT_PENDING");
//       }

//       if (booking.status !== "PENDING_PAYMENT") {
//         throw new Error("BOOKING_NOT_PENDING");
//       }

//       if (
//         !booking.paymentExpiresAt ||
//         booking.paymentExpiresAt <= new Date()
//       ) {
//         throw new Error("PAYMENT_EXPIRED");
//       }

//       // Verify the payment amount against the booking deposit
//       if (payment.amountPaise !== booking.securityDepositPaise) {
//         throw new Error("PAYMENT_AMOUNT_MISMATCH");
//       }

//       // Mark payment successful
//       payment.status = "SUCCESS";
//       payment.paidAt = new Date();
//       payment.transactionReference =
//         "MOCK-" + new mongoose.Types.ObjectId().toString();

//       await payment.save({ session });

//       // Confirm the booking
//       booking.status = "CONFIRMED";
//       booking.depositStatus = "PAID";
//       booking.paymentExpiresAt = null;

//       await booking.save({ session });

//       result = { payment, booking, alreadyPaid: false };
//     });

//     return res.status(200).json({
//       success: true,
//       message: result.alreadyPaid
//         ? "Payment was already confirmed"
//         : "Security deposit payment successful. Booking confirmed.",
//       payment: result.payment,
//       booking: result.booking,
//     });
//   } catch (error) {
//     const errors = {
//       PAYMENT_NOT_FOUND: [404, "Payment not found"],
//       BOOKING_NOT_FOUND: [404, "Booking not found"],
//       PAYMENT_NOT_PENDING: [400, "Payment is not pending"],
//       BOOKING_NOT_PENDING: [400, "Booking is not awaiting payment"],
//       PAYMENT_EXPIRED: [400, "Payment time expired. Please book again."],
//       PAYMENT_AMOUNT_MISMATCH: [400, "Payment amount does not match booking deposit"],
//     };

//     const [status, message] = errors[error.message] || [
//       500,
//       "Unable to confirm payment",
//     ];

//     console.error("Mock payment error:", error);

//     return res.status(status).json({
//       success: false,
//       message,
//     });
//   } finally {
//     await session.endSession();
//   }
// };


// // 2. Get logged-in user's payment history
// const getMyPayments = async (req, res) => {
//   try {
//     const payments = await Payment.find({
//       userId: req.user.userId,
//     })
//       .populate("bookingId", "bookingReference status startAt endAt")
//       .populate("invoiceId", "invoiceNumber totalAmountPaise")
//       .sort({ createdAt: -1 });

//     return res.status(200).json({
//       success: true,
//       count: payments.length,
//       payments,
//     });
//   } catch (error) {
//     console.error("Get my payments error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Unable to fetch payment history",
//     });
//   }
// };


// // 3. Get payment details by ID
// const getPaymentById = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid payment ID",
//       });
//     }

//     const payment = await Payment.findOne({
//       _id: id,
//       userId: req.user.userId,
//     })
//       .populate("bookingId", "bookingReference status startAt endAt")
//       .populate("invoiceId", "invoiceNumber totalAmountPaise");

//     if (!payment) {
//       return res.status(404).json({
//         success: false,
//         message: "Payment not found",
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       payment,
//     });
//   } catch (error) {
//     console.error("Get payment by ID error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Unable to fetch payment details",
//     });
//   }
// };

// module.exports = {confirmMockDepositPayment,getMyPayments,getPaymentById,};
