
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

function MyPayments() {
  const navigate = useNavigate();

  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [methodFilter, setMethodFilter] = useState("ALL");

  const fetchPayments = async () => {
    try {
      setLoading(true);
      setError("");

      // const response = await api.get("/api/payments/my-payments");

      const response = await api.get("/api/payments/my-payments");

console.log("PAYMENT API RESPONSE:", response.data);
console.log("ALL PAYMENTS:", response.data.payments);

console.table(
  (response.data.payments || []).map((p) => ({
    id: p._id,
    type: p.paymentType,
    status: p.status,
    amount: p.amountPaise,
    userId: p.userId,
    parentPaymentId: p.parentPaymentId,
  }))
);

      if (response.data.success) {
        setPayments(response.data.payments || []);
      } else {
        setError("Unable to load payment history.");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to load payment history."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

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
      <span className={`badge text-bg-${styles[status] || "secondary"}`}>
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

  const filteredPayments = useMemo(() => {
    return payments.filter((payment) => {
      const matchesSearch = [
        payment.transactionReference,
        payment.externalReference,
        payment.bookingId?.bookingReference,
        payment.invoiceId?.invoiceNumber,
        payment.stationId?.name,
      ]
        .filter(Boolean)
        .some((value) =>
          value.toLowerCase().includes(search.toLowerCase().trim())
        );

      const matchesType =
        typeFilter === "ALL" || payment.paymentType === typeFilter;

      const matchesStatus =
        statusFilter === "ALL" || payment.status === statusFilter;

      const matchesMethod =
        methodFilter === "ALL" || payment.paymentMethod === methodFilter;

      return (
        matchesSearch &&
        matchesType &&
        matchesStatus &&
        matchesMethod
      );
    });
  }, [payments, search, typeFilter, statusFilter, methodFilter]);

  const resetFilters = () => {
    setSearch("");
    setTypeFilter("ALL");
    setStatusFilter("ALL");
    setMethodFilter("ALL");
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-success" />
        <p className="mt-2">Loading payment history...</p>
      </div>
    );
  }

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <div>
          <h3 className="fw-bold mb-1">My Payments</h3>
          <p className="text-muted mb-0">
            View your deposits, charging payments and refunds.
          </p>
        </div>

        <button
          className="btn btn-outline-success"
          onClick={fetchPayments}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {!error && payments.length === 0 && (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center py-5">
            <i className="bi bi-wallet2 display-4 text-muted"></i>
            <h5 className="mt-3">No Payments Found</h5>
            <p className="text-muted mb-0">
              Your payment transactions will appear here.
            </p>
          </div>
        </div>
      )}

      {payments.length > 0 && (
        <>
          {/* Summary */}
          <div className="row g-3 mb-4">
            <div className="col-md-4">
              <div className="card border-0 shadow-sm h-100">
                <div className="card-body">
                  <p className="text-muted mb-1">Total Transactions</p>
                  <h3 className="fw-bold">{payments.length}</h3>
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card border-0 shadow-sm h-100">
                <div className="card-body">
                  <p className="text-muted mb-1">Successful Payments</p>
                  <h3 className="fw-bold text-success">
                    {payments.filter((p) => p.status === "SUCCESS").length}
                  </h3>
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card border-0 shadow-sm h-100">
                <div className="card-body">
                  <p className="text-muted mb-1">Pending Payments</p>
                  <h3 className="fw-bold text-warning">
                    {payments.filter((p) => p.status === "PENDING").length}
                  </h3>
                </div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="mb-0">
                  <i className="bi bi-funnel me-2 text-success"></i>
                  Filter Payments
                </h5>

                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={resetFilters}
                >
                  Reset Filters
                </button>
              </div>

              <div className="row g-3">
                <div className="col-lg-3 col-md-6">
                  <label className="form-label">Search</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Transaction / Booking / Invoice"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <div className="col-lg-3 col-md-6">
                  <label className="form-label">Payment Type</label>
                  <select
                    className="form-select"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                  >
                    <option value="ALL">All Types</option>
                    <option value="SECURITY_DEPOSIT">Security Deposit</option>
                    <option value="CHARGING_BILL">Charging Bill</option>
                    <option value="REFUND">Refund</option>
                  </select>
                </div>

                <div className="col-lg-3 col-md-6">
                  <label className="form-label">Status</label>
                  <select
                    className="form-select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="SUCCESS">Success</option>
                    <option value="PENDING">Pending</option>
                    <option value="FAILED">Failed</option>
                    <option value="REFUNDED">Refunded</option>
                  </select>
                </div>

                <div className="col-lg-3 col-md-6">
                  <label className="form-label">Payment Method</label>
                  <select
                    className="form-select"
                    value={methodFilter}
                    onChange={(e) => setMethodFilter(e.target.value)}
                  >
                    <option value="ALL">All Methods</option>
                    <option value="RAZORPAY">Razorpay</option>
                    <option value="MOCK">Mock</option>
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                  </select>
                </div>
              </div>

              <p className="text-muted small mt-3 mb-0">
                Showing {filteredPayments.length} of {payments.length} transactions
              </p>
            </div>
          </div>

          {/* Transaction History */}
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white py-3">
              <h5 className="mb-0">Transaction History</h5>
            </div>

            {filteredPayments.length === 0 ? (
              <div className="text-center py-5">
                <i className="bi bi-search display-5 text-muted"></i>
                <h6 className="mt-3">No Matching Transactions</h6>
                <p className="text-muted mb-0">
                  Try changing your search or filters.
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Transaction</th>
                      <th>Type</th>
                      <th>Reference</th>
                      <th>Method</th>
                      <th>Amount</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredPayments.map((payment) => (
                      <tr
                        key={payment._id}
                        onClick={() =>
                          navigate(`/user/payments/${payment._id}`)
                        }
                        style={{ cursor: "pointer" }}
                      >
                        <td>
                          <div className="fw-semibold">
                            {payment.transactionReference || "—"}
                          </div>
                          <small className="text-muted">
                            {payment._id}
                          </small>
                        </td>

                        <td>{getPaymentType(payment.paymentType)}</td>

                        <td>
                          {payment.bookingId?.bookingReference ||
                            payment.invoiceId?.invoiceNumber ||
                            payment.stationId?.name ||
                            "—"}
                        </td>

                        <td>{payment.paymentMethod || "—"}</td>

                        <td className="fw-semibold">
                          {formatAmount(payment.amountPaise)}
                        </td>

                        <td>
                          {formatDate(payment.paidAt || payment.createdAt)}
                        </td>

                        <td>{getStatusBadge(payment.status)}</td>

                        <td>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-success"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/user/payments/${payment._id}`);
                            }}
                          >
                            <i className="bi bi-eye me-1"></i>
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default MyPayments;
