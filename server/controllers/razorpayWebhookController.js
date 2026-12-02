
const crypto = require("crypto");
const PaymentWebhookEvent = require("../models/PaymentWebhookEvent");

const razorpayWebhook = async (req, res) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.error("RAZORPAY_WEBHOOK_SECRET is not configured");
      return res.status(500).json({
        success: false,
        message: "Webhook configuration error",
      });
    }

    // express.raw() must provide the original request bytes.
    if (!Buffer.isBuffer(req.body)) {
      return res.status(415).json({
        success: false,
        message: "Expected raw JSON request body",
      });
    }

    const signature = req.get("x-razorpay-signature");

    if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook signature",
      });
    }

    // Verify signature before parsing or trusting the payload.
    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(req.body)
      .digest();

    const receivedSignature = Buffer.from(signature, "hex");

    if (
      !crypto.timingSafeEqual(
        expectedSignature,
        receivedSignature
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Webhook signature verification failed",
      });
    }

    const eventId = req.get("x-razorpay-event-id");

    if (!eventId || !eventId.trim()) {
      return res.status(400).json({
        success: false,
        message: "Webhook event ID is missing",
      });
    }

    let event;

    try {
      event = JSON.parse(req.body.toString("utf8"));
    } catch {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook JSON",
      });
    }

    if (!event || typeof event.event !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook event",
      });
    }

    const paymentEntity = event.payload?.payment?.entity;
    const refundEntity = event.payload?.refund?.entity;

    const razorpayPaymentId =
      paymentEntity?.id || refundEntity?.payment_id || null;

    const razorpayOrderId =
      paymentEntity?.order_id || null;

    try {
      await PaymentWebhookEvent.create({
        eventId: eventId.trim(),
        eventType: event.event,
        razorpayPaymentId,
        razorpayOrderId,
        payload: event,
        status: "RECEIVED",
      });
    } catch (error) {
      // Duplicate event: it has already been durably received.
      if (error.code === 11000) {
        return res.status(200).json({
          success: true,
          message: "Duplicate webhook ignored",
        });
      }

      // A database failure should cause Razorpay to retry.
      throw error;
    }

    return res.status(200).json({
      success: true,
      message: "Webhook received successfully",
    });
  } catch (error) {
    console.error("Razorpay webhook error:", error);

    return res.status(503).json({
      success: false,
      message: "Webhook could not be stored",
    });
  }
};

module.exports = { razorpayWebhook };
