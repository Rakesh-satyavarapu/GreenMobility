
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../utils/api";

function PayInvoice() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");

  const formatRupees = (paise) =>
    `₹${((paise || 0) / 100).toFixed(2)}`;

  useEffect(() => {
    const fetchInvoice = async () => {
      try {
        const response = await api.get(`/api/invoices/${id}`);

        if (response.data.success) {
          setInvoice(response.data.invoice);
        }
      } catch (err) {
        setError(
          err.response?.data?.message || "Unable to load invoice"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchInvoice();
  }, [id]);

  const loadRazorpay = () =>
    new Promise((resolve) => {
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

  const handlePayment = async () => {
    try {
      setPaying(true);
      setError("");

      const loaded = await loadRazorpay();

      if (!loaded) {
        throw new Error("Unable to load Razorpay checkout");
      }

      // Create Razorpay order through backend.
      const orderResponse = await api.post(
        `/api/payments/invoice/${id}/pay`
      );

      const order = orderResponse.data;

      if (!order.success || !order.orderId || !order.keyId) {
        throw new Error(order.message || "Unable to create payment order");
      }

      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "Green Mobility Charge Hub",
        description: `Invoice ${invoice.invoiceNumber}`,
        order_id: order.orderId,

        handler: async (paymentResponse) => {
          try {
            const verifyResponse = await api.post(
              `/api/payments/invoice/${id}/verify`,
              {
                razorpay_order_id: paymentResponse.razorpay_order_id,
                razorpay_payment_id: paymentResponse.razorpay_payment_id,
                razorpay_signature: paymentResponse.razorpay_signature,
              }
            );

            if (verifyResponse.data.success) {
              alert("Payment successful!");
              navigate(`/user/invoices/${id}`);
            } else {
              setError(
                verifyResponse.data.message || "Payment verification failed"
              );
            }
          } catch (err) {
            setError(
              err.response?.data?.message ||
              "Payment verification failed. Please check payment status."
            );
          } finally {
            setPaying(false);
          }
        },

        modal: {
          ondismiss: () => setPaying(false),
        },

        theme: {
          color: "#198754",
        },
      };

      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", (response) => {
        setError(
          response.error?.description || "Payment failed"
        );
        setPaying(false);
      });

      razorpay.open();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to process payment"
      );
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" />
        <p className="mt-3">Loading payment details...</p>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="container py-5">
        <div className="alert alert-danger">
          {error || "Invoice not found"}
        </div>
        <button
          className="btn btn-outline-primary"
          onClick={() => navigate("/user/invoices")}
        >
          Back to Invoices
        </button>
      </div>
    );
  }

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-7 col-lg-5">
          <div className="card border-0 shadow-sm">
            <div className="card-body p-4">
              <div className="text-center mb-4">
                <i className="bi bi-shield-check text-success fs-1" />
                <h3 className="fw-bold mt-2">Invoice Payment</h3>
                <p className="text-muted">
                  Secure payment through Razorpay
                </p>
              </div>

              <p className="mb-1 text-muted">Invoice Number</p>
              <h6 className="fw-bold">{invoice.invoiceNumber}</h6>

              <hr />

              <div className="d-flex justify-content-between mb-2">
                <span>Total Bill</span>
                <strong>{formatRupees(invoice.totalAmountPaise)}</strong>
              </div>

              <div className="d-flex justify-content-between mb-2">
                <span>Deposit Applied</span>
                <strong className="text-success">
                  - {formatRupees(invoice.securityDepositAppliedPaise)}
                </strong>
              </div>

              <div className="d-flex justify-content-between mb-3">
                <span>Already Paid</span>
                <strong className="text-success">
                  - {formatRupees(invoice.amountPaidPaise)}
                </strong>
              </div>

              <hr />

              <div className="d-flex justify-content-between align-items-center mb-4">
                <strong>Amount to Pay</strong>
                <h3 className="fw-bold text-success mb-0">
                  {formatRupees(invoice.amountDuePaise)}
                </h3>
              </div>

              {error && (
                <div className="alert alert-danger">
                  {error}
                </div>
              )}

              {invoice.status === "VOID" ? (
                <div className="alert alert-danger">
                  This invoice is void and cannot be paid.
                </div>
              ) : invoice.amountDuePaise <= 0 ? (
                <div className="alert alert-success">
                  This invoice is already fully paid.
                </div>
              ) : (
                <button
                  className="btn btn-success btn-lg w-100"
                  onClick={handlePayment}
                  disabled={paying}
                >
                  {paying ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-lock-fill me-2" />
                      Pay {formatRupees(invoice.amountDuePaise)}
                    </>
                  )}
                </button>
              )}

              <button
                className="btn btn-outline-secondary w-100 mt-3"
                onClick={() => navigate(`/user/invoices/${id}`)}
              >
                Back to Invoice
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PayInvoice;
