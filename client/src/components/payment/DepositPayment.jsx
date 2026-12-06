
import { useState } from "react";
import api from "../../utils/api";
function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";

    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
}

function DepositPayment({ booking, onVerified }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handlePayment = async () => {
    if (loading) return;

    setLoading(true);
    setMessage("");
    setError("");

    try {
      if (!booking?._id) {
        throw new Error("Invalid booking details.");
      }

      // 1. Load Razorpay Checkout
      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded) {
        throw new Error("Unable to load Razorpay Checkout.");
      }

      // 2. Create deposit order through backend
      const orderResponse = await api.post(
        "/api/payments/booking/deposit/order",
        { bookingId: booking._id }
      );

      const orderData = orderResponse.data;

      if (
        !orderData.success ||
        !orderData.orderId ||
        !orderData.amount ||
        !orderData.keyId
      ) {
        throw new Error(
          orderData.message || "Invalid payment order response."
        );
      }

      // 3. Configure Razorpay Checkout
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "Green Mobility Charge Hub",
        description: "Booking Security Deposit",
        order_id: orderData.orderId,

        handler: async function (response) {
          const signature = response.razorpay_signature;

          if (
            typeof signature !== "string" ||
            !/^[a-fA-F0-9]{64}$/.test(signature)
          ) {
            setError(
              "Unexpected payment signature. Do not pay again. Check payment status."
            );
            setLoading(false);
            return;
          }

          setMessage("Payment received. Verifying payment...");

          try {
            // 4. Verify payment through backend
            const verifyResponse = await api.post(
              "/api/payments/booking/deposit/verify",
              {
                bookingId: booking._id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: signature,
              }
            );

            const verifyData = verifyResponse.data;

            if (!verifyData.success) {
              throw new Error(
                verifyData.message || "Payment verification failed."
              );
            }

            setMessage(
              verifyData.message ||
              "Deposit verified! Booking confirmed."
            );

            if (onVerified) {
              onVerified(verifyData);
            }
          } catch (verificationError) {
            console.error(
              "Payment verification error:",
              verificationError.response?.data || verificationError
            );

            setError(
              verificationError.response?.data?.message ||
              "Payment may have been received, but verification failed. Check payment status before retrying."
            );
          } finally {
            setLoading(false);
          }
        },

        modal: {
          ondismiss: function () {
            setLoading(false);
            setMessage(
              "Checkout closed. Check payment status before retrying."
            );
          },
        },

        theme: {
          color: "#16a34a",
        },
      };

      // 5. Open Razorpay Checkout
      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", function (response) {
        console.error("Razorpay payment failed:", response.error);

        setError(
          response.error?.description || "Payment failed."
        );

        setLoading(false);
      });

      razorpay.open();
    } catch (err) {
      console.error(
        "Payment error:",
        err.response?.data || err
      );

      setError(
        err.response?.data?.message ||
        err.message ||
        "Something went wrong."
      );

      setLoading(false);
    }
  };

  return (
    <div className="deposit-payment">
      <h3>Booking Security Deposit</h3>

      <p>
        Booking Reference: {booking?.bookingReference}
      </p>

      <p>
        Security Deposit: ₹
        {((booking?.securityDepositPaise || 20000) / 100).toFixed(2)}
      </p>

      {message && (
        <p className="success-message">{message}</p>
      )}

      {error && (
        <p className="error-message">{error}</p>
      )}

      <button
        type="button"
        className="btn btn-success px-4 py-2"
        onClick={handlePayment}
        disabled={loading}
      >
        {loading ? "Processing..." : "Pay Security Deposit"}
      </button>
    </div>
  );
}

export default DepositPayment;
