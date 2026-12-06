
import { useEffect, useState } from "react";
import api from "../../utils/api";

function AdminPayments() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [status, setStatus] = useState("");
  const [paymentType, setPaymentType] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalPayments, setTotalPayments] = useState(0);

  const [selectedPayment, setSelectedPayment] = useState(null);
  const [refunds, setRefunds] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const limit = 10;

  const fetchPayments = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/payments/admin/all", {
        params: {
          page,
          limit,
          ...(status && { status }),
          ...(paymentType && { paymentType }),
        },
      });

      const data = response.data;

      setPayments(data.payments || []);
      setTotalPages(data.totalPages || 1);
      setTotalPayments(data.total || 0);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load payments."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, [page, status, paymentType]);

  const viewPaymentDetails = async (paymentId) => {
    try {
      setDetailsLoading(true);
      setSelectedPayment(null);
      setRefunds([]);

      const response = await api.get(`/api/payments/${paymentId}`);

      setSelectedPayment(response.data.payment);
      setRefunds(response.data.refunds || []);
    } catch (err) {
      alert(
        err.response?.data?.message ||
        "Unable to load payment details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const formatAmount = (amountPaise) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format((amountPaise || 0) / 100);
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const getStatusBadge = (value) => {
    const colors = {
      SUCCESS: "success",
      PENDING: "warning",
      FAILED: "danger",
      REFUNDED: "info",
      PROCESSING: "warning",
      COMPLETED: "success",
    };

    return (
      <span className={`badge text-bg-${colors[value] || "secondary"}`}>
        {value || "—"}
      </span>
    );
  };

  const resetFilters = () => {
    setStatus("");
    setPaymentType("");
    setPage(1);
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Payments Management</h3>
          <p className="text-muted mb-0">
            Monitor deposits, charging payments and refunds.
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={fetchPayments}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Total Payments</div>
              <h3 className="fw-bold mb-0">{totalPayments}</h3>
              <small className="text-muted">
                Matching selected filters
              </small>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Records on This Page</div>
              <h3 className="fw-bold mb-0">{payments.length}</h3>
              <small className="text-muted">
                Current page only
              </small>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Current Page</div>
              <h3 className="fw-bold mb-0">
                {page} / {totalPages}
              </h3>
              <small className="text-muted">
                Payment records
              </small>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="row g-3 align-items-end">
            <div className="col-md-4">
              <label className="form-label fw-semibold">
                Payment Status
              </label>

              <select
                className="form-select"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="SUCCESS">Success</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>

            <div className="col-md-4">
              <label className="form-label fw-semibold">
                Payment Type
              </label>

              <select
                className="form-select"
                value={paymentType}
                onChange={(e) => {
                  setPaymentType(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Payment Types</option>
                <option value="SECURITY_DEPOSIT">
                  Security Deposit
                </option>
                <option value="CHARGING_BILL">
                  Charging Bill
                </option>
                <option value="REFUND">Refund</option>
              </select>
            </div>

            <div className="col-md-4">
              <button
                className="btn btn-outline-secondary w-100"
                onClick={resetFilters}
              >
                <i className="bi bi-x-circle me-2"></i>
                Clear Filters
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Payments Table */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <h5 className="fw-bold mb-3">Transaction History</h5>

          {error && (
            <div className="alert alert-danger">{error}</div>
          )}

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary"></div>
              <p className="text-muted mt-2 mb-0">
                Loading payments...
              </p>
            </div>
          ) : payments.length === 0 ? (
            <div className="text-center py-5">
              <i className="bi bi-wallet2 fs-1 text-muted"></i>
              <h6 className="mt-3">No payments found</h6>
              <p className="text-muted mb-0">
                Try changing your filters.
              </p>
            </div>
          ) : (
            <>
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Transaction</th>
                      <th>User</th>
                      <th>Type</th>
                      <th>Amount</th>
                      <th>Method</th>
                      <th>Status</th>
                      <th>Date</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {payments.map((payment) => (
                      <tr key={payment._id}>
                        <td>
                          <span className="fw-semibold">
                            {payment.transactionReference ||
                              payment.razorpayPaymentId ||
                              payment._id}
                          </span>
                          <div className="text-muted small">
                            {payment._id}
                          </div>
                        </td>

                        <td>
                          <div className="fw-semibold">
                            {payment.userId?.name || payment.guestCustomerId?.name || "—"}
                          </div>
                          <small className="text-muted">
                            {payment.userId?.email || payment.guestCustomerId?.email || ""}
                          </small>
                        </td>

                        <td>
                          <span className="badge text-bg-light border">
                            {payment.paymentType?.replaceAll("_", " ") || "—"}
                          </span>
                        </td>

                        <td className="fw-semibold">
                          {formatAmount(payment.amountPaise)}
                        </td>

                        <td>
                          {payment.paymentMethod || "—"}
                        </td>

                        <td>
                          {getStatusBadge(payment.status)}
                        </td>

                        <td className="small">
                          {formatDate(payment.createdAt)}
                        </td>

                        <td>
                          <button
                            className="btn btn-sm btn-outline-primary"
                            onClick={() =>
                              viewPaymentDetails(payment._id)
                            }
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

              {/* Pagination */}
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
                <small className="text-muted">
                  Page {page} of {totalPages} · {totalPayments} records
                </small>

                <div className="btn-group">
                  <button
                    className="btn btn-outline-secondary btn-sm"
                    disabled={page <= 1}
                    onClick={() => setPage((prev) => prev - 1)}
                  >
                    Previous
                  </button>

                  <button
                    className="btn btn-outline-secondary btn-sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((prev) => prev + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Payment Details Modal */}
      {(selectedPayment || detailsLoading) && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
          onClick={() => setSelectedPayment(null)}
        >
          <div
            className="modal-dialog modal-lg modal-dialog-scrollable"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  Payment Details
                </h5>

                <button
                  className="btn-close"
                  onClick={() => setSelectedPayment(null)}
                ></button>
              </div>

              <div className="modal-body">
                {detailsLoading ? (
                  <div className="text-center py-5">
                    <div className="spinner-border text-primary"></div>
                  </div>
                ) : selectedPayment ? (
                  <>
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                      <h4 className="fw-bold mb-0">
                        {formatAmount(selectedPayment.amountPaise)}
                      </h4>
                      {getStatusBadge(selectedPayment.status)}
                    </div>

                    <div className="row g-3">
                      <div className="col-md-6">
                        <div className="border rounded p-3 h-100">
                          <h6 className="fw-bold">Transaction</h6>
                          <p className="mb-1">
                            <strong>Payment ID:</strong>{" "}
                            {selectedPayment._id}
                          </p>
                          <p className="mb-1">
                            <strong>Reference:</strong>{" "}
                            {selectedPayment.transactionReference || "—"}
                          </p>
                          <p className="mb-1">
                            <strong>Type:</strong>{" "}
                            {selectedPayment.paymentType || "—"}
                          </p>
                          <p className="mb-1">
                            <strong>Method:</strong>{" "}
                            {selectedPayment.paymentMethod || "—"}
                          </p>
                          <p className="mb-0">
                            <strong>Created:</strong>{" "}
                            {formatDate(selectedPayment.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="col-md-6">
                        <div className="border rounded p-3 h-100">
                          <h6 className="fw-bold">Customer</h6>
                          <p className="mb-1">
                            <strong>Name:</strong>{" "}
                            {selectedPayment.userId?.name || "—"}
                          </p>
                          <p className="mb-1">
                            <strong>Email:</strong>{" "}
                            {selectedPayment.userId?.email || "—"}
                          </p>
                          <p className="mb-0">
                            <strong>Phone:</strong>{" "}
                            {selectedPayment.userId?.phone || "—"}
                          </p>
                        </div>
                      </div>

                      <div className="col-md-6">
                        <div className="border rounded p-3 h-100">
                          <h6 className="fw-bold">Booking & Invoice</h6>
                          <p className="mb-1">
                            <strong>Booking:</strong>{" "}
                            {selectedPayment.bookingId?.bookingReference || "—"}
                          </p>
                          <p className="mb-1">
                            <strong>Booking Status:</strong>{" "}
                            {selectedPayment.bookingId?.status || "—"}
                          </p>
                          <p className="mb-1">
                            <strong>Invoice:</strong>{" "}
                            {selectedPayment.invoiceId?.invoiceNumber || "—"}
                          </p>
                          <p className="mb-0">
                            <strong>Invoice Status:</strong>{" "}
                            {selectedPayment.invoiceId?.status || "—"}
                          </p>
                        </div>
                      </div>

                      <div className="col-md-6">
                        <div className="border rounded p-3 h-100">
                          <h6 className="fw-bold">Station & Settlement</h6>
                          <p className="mb-1">
                            <strong>Station:</strong>{" "}
                            {selectedPayment.stationId?.name || "—"}
                          </p>
                          <p className="mb-1">
                            <strong>Settlement:</strong>{" "}
                            {selectedPayment.settlementStatus || "—"}
                          </p>
                          <p className="mb-1">
                            <strong>Paid At:</strong>{" "}
                            {formatDate(selectedPayment.paidAt)}
                          </p>
                          <p className="mb-0">
                            <strong>Settled At:</strong>{" "}
                            {formatDate(selectedPayment.settledAt)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {selectedPayment.failureReason && (
                      <div className="alert alert-danger mt-3 mb-0">
                        <strong>Failure reason:</strong>{" "}
                        {selectedPayment.failureReason}
                      </div>
                    )}

                    {refunds.length > 0 && (
                      <div className="mt-4">
                        <h6 className="fw-bold">Related Refunds</h6>

                        <div className="table-responsive">
                          <table className="table table-sm table-bordered">
                            <thead className="table-light">
                              <tr>
                                <th>Refund ID</th>
                                <th>Amount</th>
                                <th>Status</th>
                                <th>Date</th>
                              </tr>
                            </thead>

                            <tbody>
                              {refunds.map((refund) => (
                                <tr key={refund._id}>
                                  <td>{refund._id}</td>
                                  <td>
                                    {formatAmount(refund.amountPaise)}
                                  </td>
                                  <td>
                                    {getStatusBadge(refund.status)}
                                  </td>
                                  <td>
                                    {formatDate(refund.createdAt)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </>
                ) : null}
              </div>

              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={() => setSelectedPayment(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPayments;
