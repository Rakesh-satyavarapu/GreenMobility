
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../utils/api";

function PaymentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchPayment = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(`/api/payments/${id}`);

        if (response.data.success) {
          setPayment(response.data.payment);
        } else {
          setError("Payment details could not be loaded.");
        }
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Failed to load payment details."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchPayment();
  }, [id]);

  const formatAmount = (amountPaise) =>
    `₹${((amountPaise || 0) / 100).toFixed(2)}`;

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const getStatusBadge = (status) => {
    const styles = {
      SUCCESS: "success",
      PENDING: "warning",
      FAILED: "danger",
      REFUNDED: "info",
    };

    return (
      <span className={`badge text-bg-${styles[status] || "secondary"} fs-6`}>
        {status || "UNKNOWN"}
      </span>
    );
  };

  const getPaymentType = (type) => {
    const labels = {
      SECURITY_DEPOSIT: "Security Deposit",
      CHARGING_BILL: "Charging Bill",
      REFUND: "Refund",
    };

    return labels[type] || type || "Payment";
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-success" />
        <p className="mt-2">Loading payment details...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container py-4">
        <button
          className="btn btn-outline-secondary mb-3"
          onClick={() => navigate("/user/payments")}
        >
          <i className="bi bi-arrow-left me-2"></i>
          Back to Payments
        </button>

        <div className="alert alert-danger">{error}</div>
      </div>
    );
  }

  if (!payment) {
    return (
      <div className="container py-4">
        <div className="alert alert-warning">
          Payment not found.
        </div>
      </div>
    );
  }

  return (
    <div className="container py-4">
      <button
        className="btn btn-outline-secondary mb-4"
        onClick={() => navigate("/user/payments")}
      >
        <i className="bi bi-arrow-left me-2"></i>
        Back to Payments
      </button>

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <h3 className="fw-bold mb-1">Payment Details</h3>
              <p className="text-muted mb-0">
                Transaction information and payment status
              </p>
            </div>

            {getStatusBadge(payment.status)}
          </div>

          <hr />

          <div className="text-center py-3">
            <p className="text-muted mb-2">Transaction Amount</p>
            <h1 className="fw-bold text-success">
              {formatAmount(payment.amountPaise)}
            </h1>
            <p className="mb-0">
              {getPaymentType(payment.paymentType)}
            </p>
          </div>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white py-3">
              <h5 className="mb-0">
                <i className="bi bi-credit-card me-2 text-success"></i>
                Transaction Information
              </h5>
            </div>

            <div className="card-body">
              <Detail
                label="Transaction Reference"
                value={payment.transactionReference}
              />

              <Detail
                label="Payment Type"
                value={getPaymentType(payment.paymentType)}
              />

              <Detail
                label="Payment Method"
                value={payment.paymentMethod}
              />

              <Detail
                label="Payment Status"
                value={payment.status}
              />

              <Detail
                label="Amount"
                value={formatAmount(payment.amountPaise)}
              />

              <Detail
                label="Paid At"
                value={formatDate(payment.paidAt)}
              />

              <Detail
                label="Created At"
                value={formatDate(payment.createdAt)}
              />

              <Detail
                label="Gateway Reference"
                value={payment.externalReference}
              />
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white py-3">
              <h5 className="mb-0">
                <i className="bi bi-link-45deg me-2 text-success"></i>
                Related Information
              </h5>
            </div>

            <div className="card-body">
              <Detail
                label="Booking Reference"
                value={payment.bookingId?.bookingReference}
              />

              <Detail
                label="Booking Status"
                value={payment.bookingId?.status}
              />

              <Detail
                label="Invoice Number"
                value={payment.invoiceId?.invoiceNumber}
              />

              <Detail
                label="Invoice Status"
                value={payment.invoiceId?.status}
              />

              <Detail
                label="Station"
                value={payment.stationId?.name}
              />

              <Detail
                label="Station Code"
                value={payment.stationId?.stationCode}
              />

              <Detail
                label="Payment Record ID"
                value={payment._id}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div className="border-bottom py-3">
      <small className="text-muted d-block mb-1">{label}</small>
      <div className="fw-semibold text-break">
        {value || "—"}
      </div>
    </div>
  );
}

export default PaymentDetails;
