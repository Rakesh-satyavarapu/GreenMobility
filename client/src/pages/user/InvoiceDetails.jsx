
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../../utils/api";

function InvoiceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchInvoice = async () => {
    try {
      setLoading(true);
      setError("");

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

  useEffect(() => {
    fetchInvoice();
  }, [id]);

  const formatRupees = (paise) =>
    `₹${((paise || 0) / 100).toFixed(2)}`;

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" />
        <p className="mt-3">Loading invoice...</p>
      </div>
    );
  }

  if (error || !invoice) {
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

  const session = invoice.sessionId;
  const station = invoice.stationId;

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold">Invoice Details</h2>
          <p className="text-muted mb-0">
            Complete charging bill information
          </p>
        </div>

        <button
          className="btn btn-outline-secondary"
          onClick={() => navigate("/user/invoices")}
        >
          <i className="bi bi-arrow-left me-2" />
          Back
        </button>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-body p-4">
          <div className="d-flex justify-content-between flex-wrap gap-3">
            <div>
              <h4 className="fw-bold">Green Mobility Charge Hub</h4>
              <p className="text-muted mb-1">
                Charging Invoice
              </p>
              <strong>{invoice.invoiceNumber}</strong>
            </div>

            <div className="text-md-end">
              <span className={`badge ${
                invoice.status === "PAID"
                  ? "bg-success"
                  : invoice.status === "VOID"
                  ? "bg-danger"
                  : "bg-warning text-dark"
              }`}>
                {invoice.status}
              </span>
              <p className="text-muted mt-2 mb-0">
                Issued: {new Date(invoice.issuedAt).toLocaleString()}
              </p>
            </div>
          </div>

          <hr />

          <h6 className="fw-bold">Charging Information</h6>

          <div className="row g-3 mb-4">
            <div className="col-md-6">
              <small className="text-muted">Station</small>
              <p className="fw-semibold mb-0">
                {station?.name || "Unavailable"}
              </p>
            </div>

            <div className="col-md-6">
              <small className="text-muted">Session Reference</small>
              <p className="fw-semibold mb-0">
                {session?.sessionReference || "N/A"}
              </p>
            </div>

            <div className="col-md-6">
              <small className="text-muted">Energy Consumed</small>
              <p className="fw-semibold mb-0">
                {((invoice.energyConsumedWh || 0) / 1000).toFixed(2)} kWh
              </p>
            </div>

            <div className="col-md-6">
              <small className="text-muted">Charging Started</small>
              <p className="fw-semibold mb-0">
                {session?.startedAt
                  ? new Date(session.startedAt).toLocaleString()
                  : "N/A"}
              </p>
            </div>
          </div>

          <h6 className="fw-bold">Bill Breakdown</h6>

          <div className="table-responsive">
            <table className="table">
              <tbody>
                <tr>
                  <td>Energy Charge</td>
                  <td className="text-end">
                    {formatRupees(invoice.energyChargePaise)}
                  </td>
                </tr>
                <tr>
                  <td>Idle Fee</td>
                  <td className="text-end">
                    {formatRupees(invoice.idleFeePaise)}
                  </td>
                </tr>
                <tr>
                  <td>Platform Fee</td>
                  <td className="text-end">
                    {formatRupees(invoice.platformFeePaise)}
                  </td>
                </tr>
                <tr>
                  <td>Tax</td>
                  <td className="text-end">
                    {formatRupees(invoice.taxPaise)}
                  </td>
                </tr>
                <tr className="fw-bold">
                  <td>Total Bill</td>
                  <td className="text-end">
                    {formatRupees(invoice.totalAmountPaise)}
                  </td>
                </tr>
                <tr className="text-success">
                  <td>Security Deposit Applied</td>
                  <td className="text-end">
                    - {formatRupees(invoice.securityDepositAppliedPaise)}
                  </td>
                </tr>
                <tr className="text-success">
                  <td>Additional Payments</td>
                  <td className="text-end">
                    - {formatRupees(invoice.amountPaidPaise)}
                  </td>
                </tr>
                <tr className="fw-bold fs-5">
                  <td>Balance Due</td>
                  <td className="text-end text-danger">
                    {formatRupees(invoice.amountDuePaise)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {invoice.depositRefundPaise > 0 && (
            <div className="alert alert-info">
              Deposit refund:
              <strong className="ms-2">
                {formatRupees(invoice.depositRefundPaise)}
              </strong>
              <div className="small mt-1">
                Refund status: {invoice.depositRefundStatus}
              </div>
            </div>
          )}

          {invoice.amountDuePaise > 0 &&
            invoice.status !== "VOID" && (
              <div className="text-end mt-4">
                <button
                  className="btn btn-success"
                  onClick={() =>
                    navigate(`/user/invoices/${invoice._id}/pay`)
                  }
                >
                  <i className="bi bi-credit-card me-2" />
                  Pay Balance
                </button>
              </div>
            )}
        </div>
      </div>
    </div>
  );
}

export default InvoiceDetails;
