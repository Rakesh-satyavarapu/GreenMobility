
import { useEffect, useState } from "react";
import api from "../../utils/api";

function AdminInvoices() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");

  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/invoices");

      setInvoices(response.data.invoices || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load invoices."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const formatAmount = (amountPaise) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format((Number(amountPaise) || 0) / 100);
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const formatEnergy = (energyWh) => {
    return `${((Number(energyWh) || 0) / 1000).toFixed(3)} kWh`;
  };

  const getStatusBadge = (value) => {
    const colors = {
      PAID: "success",
      UNPAID: "warning",
      PARTIALLY_PAID: "info",
      VOID: "danger",
    };

    return (
      <span className={`badge text-bg-${colors[value] || "secondary"}`}>
        {value || "UNKNOWN"}
      </span>
    );
  };

  const filteredInvoices = invoices.filter((invoice) => {
    const matchesSearch =
      invoice.invoiceNumber?.toLowerCase().includes(search.toLowerCase()) ||
      invoice.userId?.name?.toLowerCase().includes(search.toLowerCase()) ||
      invoice.userId?.email?.toLowerCase().includes(search.toLowerCase()) ||
      invoice.sessionId?.sessionReference?.toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      status === "ALL" || invoice.status === status;

    return matchesSearch && matchesStatus;
  });

  const totalAmount = filteredInvoices.reduce(
    (sum, invoice) => sum + (invoice.totalAmountPaise || 0),
    0
  );

  const totalPaid = filteredInvoices.reduce(
    (sum, invoice) =>
      sum + (invoice.totalAmountPaise - invoice.amountDuePaise),
    0
  );

  const totalDue = filteredInvoices.reduce(
    (sum, invoice) => sum + (invoice.amountDuePaise || 0),
    0
  );

  const viewInvoice = async (invoiceId) => {
    try {
      setDetailsLoading(true);
      setSelectedInvoice(null);

      const response = await api.get(`/api/invoices/${invoiceId}`);

      setSelectedInvoice(response.data.invoice);
    } catch (err) {
      alert(
        err.response?.data?.message ||
        "Unable to load invoice details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Invoice Management</h3>
          <p className="text-muted mb-0">
            Monitor charging invoices, payments and outstanding balances.
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={fetchInvoices}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <p className="text-muted mb-1">Total Invoices</p>
              <h3 className="fw-bold mb-0">
                {filteredInvoices.length}
              </h3>
              <small className="text-muted">Matching filters</small>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <p className="text-muted mb-1">Total Amount</p>
              <h4 className="fw-bold mb-0">
                {formatAmount(totalAmount)}
              </h4>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <p className="text-muted mb-1">Amount Paid</p>
              <h4 className="fw-bold text-success mb-0">
                {formatAmount(totalPaid)}
              </h4>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <p className="text-muted mb-1">Outstanding Balance</p>
              <h4 className="fw-bold text-danger mb-0">
                {formatAmount(totalDue)}
              </h4>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="row g-3 align-items-end">
            <div className="col-md-7">
              <label className="form-label fw-semibold">
                Search Invoice
              </label>

              <input
                type="text"
                className="form-control"
                placeholder="Invoice number, owner or session reference..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="col-md-5">
              <label className="form-label fw-semibold">
                Invoice Status
              </label>

              <select
                className="form-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="PAID">Paid</option>
                <option value="UNPAID">Unpaid</option>
                <option value="PARTIALLY_PAID">Partially Paid</option>
                <option value="VOID">Void</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="alert alert-danger">{error}</div>
      )}

      {/* Invoice Table */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <h5 className="fw-bold mb-3">Invoice Records</h5>

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary"></div>
              <p className="text-muted mt-2">Loading invoices...</p>
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="text-center py-5">
              <i className="bi bi-receipt fs-1 text-muted"></i>
              <h5 className="mt-3">No invoices found</h5>
              <p className="text-muted mb-0">
                Try changing your search or status filter.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Invoice Number</th>
                    <th>EV Owner</th>
                    <th>Session</th>
                    <th>Energy</th>
                    <th>Total Amount</th>
                    <th>Amount Due</th>
                    <th>Status</th>
                    <th>Issued At</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredInvoices.map((invoice) => (
                    <tr key={invoice._id}>
                      <td className="fw-semibold">
                        {invoice.invoiceNumber}
                      </td>

                      <td>
                        <div className="fw-semibold">
                          {invoice.userId?.name || "—"}
                        </div>
                        <small className="text-muted">
                          {invoice.userId?.email || ""}
                        </small>
                      </td>

                      <td>
                        {invoice.sessionId?.sessionReference || "—"}
                      </td>

                      <td>{formatEnergy(invoice.energyConsumedWh)}</td>

                      <td className="fw-semibold">
                        {formatAmount(invoice.totalAmountPaise)}
                      </td>

                      <td className="fw-semibold">
                        {formatAmount(invoice.amountDuePaise)}
                      </td>

                      <td>{getStatusBadge(invoice.status)}</td>

                      <td className="small">
                        {formatDate(invoice.issuedAt)}
                      </td>

                      <td>
                        <button
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => viewInvoice(invoice._id)}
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
      </div>

      {/* Invoice Details Modal */}
      {(selectedInvoice || detailsLoading) && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
          onClick={() => setSelectedInvoice(null)}
        >
          <div
            className="modal-dialog modal-lg modal-dialog-scrollable"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  Invoice Details
                </h5>

                <button
                  className="btn-close"
                  onClick={() => setSelectedInvoice(null)}
                ></button>
              </div>

              <div className="modal-body">
                {detailsLoading ? (
                  <div className="text-center py-5">
                    <div className="spinner-border text-primary"></div>
                  </div>
                ) : selectedInvoice ? (
                  <>
                    <div className="d-flex justify-content-between align-items-center mb-4">
                      <div>
                        <h5 className="fw-bold mb-1">
                          {selectedInvoice.invoiceNumber}
                        </h5>
                        <small className="text-muted">
                          Issued: {formatDate(selectedInvoice.issuedAt)}
                        </small>
                      </div>

                      {getStatusBadge(selectedInvoice.status)}
                    </div>

                    <div className="row g-3">
                      <div className="col-md-6">
                        <div className="border rounded p-3 h-100">
                          <h6 className="fw-bold">Customer</h6>
                          <p className="mb-1">
                            <strong>Name:</strong>{" "}
                            {selectedInvoice.userId?.name || selectedInvoice.guestCustomerId?.name || "—"}
                          </p>
                          <p className="mb-1">
                            <strong>Email:</strong>{" "}
                            {selectedInvoice.userId?.email || selectedInvoice.guestCustomerId?.email || "—"}
                          </p>
                          <p className="mb-0">
                            <strong>Phone:</strong>{" "}
                            {selectedInvoice.userId?.phone || selectedInvoice.guestCustomerId?.phone || "—"}
                          </p>
                        </div>
                      </div>

                      <div className="col-md-6">
                        <div className="border rounded p-3 h-100">
                          <h6 className="fw-bold">Charging Session</h6>
                          <p className="mb-1">
                            <strong>Reference:</strong>{" "}
                            {selectedInvoice.sessionId?.sessionReference || "—"}
                          </p>
                          <p className="mb-1">
                            <strong>Started:</strong>{" "}
                            {formatDate(selectedInvoice.sessionId?.startedAt)}
                          </p>
                          <p className="mb-1">
                            <strong>Completed:</strong>{" "}
                            {formatDate(selectedInvoice.sessionId?.chargingCompletedAt)}
                          </p>
                          <p className="mb-0">
                            <strong>Energy:</strong>{" "}
                            {formatEnergy(selectedInvoice.energyConsumedWh)}
                          </p>
                        </div>
                      </div>

                      <div className="col-12">
                        <div className="border rounded p-3">
                          <h6 className="fw-bold mb-3">Invoice Breakdown</h6>

                          {[
                            ["Energy Charges", selectedInvoice.energyChargePaise],
                            ["Idle Fee", selectedInvoice.idleFeePaise],
                            ["Platform Fee", selectedInvoice.platformFeePaise],
                            ["Tax", selectedInvoice.taxPaise],
                          ].map(([label, amount]) => (
                            <div
                              key={label}
                              className="d-flex justify-content-between mb-2"
                            >
                              <span>{label}</span>
                              <span>{formatAmount(amount)}</span>
                            </div>
                          ))}

                          <hr />

                          <div className="d-flex justify-content-between mb-2">
                            <strong>Total Amount</strong>
                            <strong>
                              {formatAmount(selectedInvoice.totalAmountPaise)}
                            </strong>
                          </div>

                          <div className="d-flex justify-content-between mb-2">
                            <span>Security Deposit Applied</span>
                            <span className="text-success">
                              - {formatAmount(selectedInvoice.securityDepositAppliedPaise)}
                            </span>
                          </div>

                          <div className="d-flex justify-content-between mb-2">
                            <span>Amount Paid</span>
                            <span className="text-success">
                              {formatAmount(
                                selectedInvoice.totalAmountPaise -
                                selectedInvoice.amountDuePaise
                              )}
                            </span>
                          </div>

                          <hr />

                          <div className="d-flex justify-content-between">
                            <strong>Remaining Balance</strong>
                            <strong className="text-danger">
                              {formatAmount(selectedInvoice.amountDuePaise)}
                            </strong>
                          </div>
                        </div>
                      </div>

                      {selectedInvoice.depositRefundPaise > 0 && (
                        <div className="col-12">
                          <div className="alert alert-info mb-0">
                            <strong>Deposit Refund:</strong>{" "}
                            {formatAmount(selectedInvoice.depositRefundPaise)}
                            <br />
                            <strong>Refund Status:</strong>{" "}
                            {selectedInvoice.depositRefundStatus || "—"}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                ) : null}
              </div>

              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={() => setSelectedInvoice(null)}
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

export default AdminInvoices;
