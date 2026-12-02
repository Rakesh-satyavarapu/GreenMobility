
import { apiRequest } from "./api";

// Create Razorpay deposit order
export const createDepositOrder = async (bookingId) => {
  return apiRequest("/api/payments/booking/deposit/order", {
    method: "POST",
    body: JSON.stringify({ bookingId }),
  });
};

// Verify Razorpay deposit payment
export const verifyDepositPayment = async (paymentData) => {
  return apiRequest("/api/payments/booking/deposit/verify", {
    method: "POST",
    body: JSON.stringify(paymentData),
  });
};
