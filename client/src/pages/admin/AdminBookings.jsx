import { Fragment, useEffect, useState } from "react";
import api from "../../utils/api";

const STATUSES = [
  "ALL",
  "PENDING_PAYMENT",
  "CONFIRMED",
  "CHECKED_IN",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
];

const statusColors = {
  PENDING_PAYMENT: "warning",
  CONFIRMED: "success",
  CHECKED_IN: "primary",
  COMPLETED: "success",
  CANCELLED: "danger",
  NO_SHOW: "secondary",
};

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatAmount(paise) {
  return `₹${((Number(paise) || 0) / 100).toFixed(2)}`;
}

function getStatusBadge(status) {
  return (
    <span className={`badge text-bg-${statusColors[status] || "secondary"}`}>
      {status?.replaceAll("_", " ") || "UNKNOWN"}
    </span>
  );
}

function AdminBookings() {
  const [bookings, setBookings] = useState([]);
  const [status, setStatus] = useState("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalBookings, setTotalBookings] = useState(0);

  const [expandedBooking, setExpandedBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchBookings = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/bookings", {
        params: {
          status,
          search,
          page,
          limit: 10,
        },
      });

      const data = response.data;

      setBookings(data.bookings || []);
      setTotalPages(data.totalPages || 1);
      setTotalBookings(data.totalBookings || 0);
    } catch (err) {
      console.error("Fetch bookings error:", err);

      setError(
        err.response?.data?.message || "Unable to load bookings."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [status, search, page]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleStatusChange = (value) => {
    setStatus(value);
    setPage(1);
  };

  const toggleDetails = (bookingId) => {
    setExpandedBooking((previous) =>
      previous === bookingId ? null : bookingId
    );
  };

  return (
    <div>
      {/* Page Header */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Bookings Management</h3>
          <p className="text-muted mb-0">
            Monitor EV charging reservations and deposit payments.
          </p>
        </div>

        <button
          className="btn btn-outline-secondary"
          onClick={fetchBookings}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="d-flex align-items-center justify-content-between">
            <div>
              <p className="text-muted mb-1">Total Matching Bookings</p>
              <h3 className="fw-bold mb-0">{totalBookings}</h3>
            </div>
            <div className="bg-primary-subtle text-primary rounded-3 p-3">
              <i className="bi bi-calendar-check fs-3"></i>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-7">
              <form onSubmit={handleSearch}>
                <label className="form-label fw-semibold">
                  Search by Booking Reference
                </label>

                <div className="input-group">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Example: EVB-123ABC..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />

                  <button className="btn btn-primary" type="submit">
                    <i className="bi bi-search me-1"></i>
                    Search
                  </button>

                  <button
                    className="btn btn-outline-secondary"
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setSearch("");
                      setPage(1);
                    }}
                  >
                    Clear
                  </button>
                </div>
              </form>
            </div>

            <div className="col-md-5">
              <label className="form-label fw-semibold">
                Filter by Booking Status
              </label>

              <select
                className="form-select"
                value={status}
                onChange={(e) => handleStatusChange(e.target.value)}
              >
                {STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {item.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="alert alert-danger">
          {error}
        </div>
      )}

      {/* Bookings Table */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary"></div>
              <p className="text-muted mt-2 mb-0">
                Loading bookings...
              </p>
            </div>
          ) : bookings.length === 0 ? (
            <div className="text-center py-5">
              <i className="bi bi-calendar-x fs-1 text-muted"></i>
              <h5 className="mt-3">No bookings found</h5>
              <p className="text-muted mb-0">
                Try changing your search or status filter.
              </p>
            </div>
          ) : (
            <>
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Booking Reference</th>
                      <th>EV Owner</th>
                      <th>Station</th>
                      <th>Charger</th>
                      <th>Start Time</th>
                      <th>Status</th>
                      <th>Deposit</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {bookings.map((booking) => (
                      <Fragment key={booking._id}>
                        <tr key={booking._id}>
                          <td>
                            <span className="fw-semibold">
                              {booking.bookingReference}
                            </span>
                          </td>

                          <td>
                            <div className="fw-semibold">
                              {booking.userId?.name || "—"}
                            </div>
                            <small className="text-muted">
                              {booking.userId?.email || ""}
                            </small>
                          </td>

                          <td>
                            {booking.stationId?.name || "—"}
                          </td>

                          <td>
                            <div className="fw-semibold">
                              {booking.chargerId?.chargerCode || "—"}
                            </div>
                            <small className="text-muted">
                              {booking.chargerId?.powerKW
                                ? `${booking.chargerId.powerKW} kW`
                                : ""}
                            </small>
                          </td>

                          <td>{formatDate(booking.startAt)}</td>

                          <td>{getStatusBadge(booking.status)}</td>

                          <td>
                            <div className="fw-semibold">
                              {formatAmount(booking.securityDepositPaise)}
                            </div>
                            <small className="text-muted">
                              {booking.depositStatus || "—"}
                            </small>
                          </td>

                          <td>
                            <button
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => toggleDetails(booking._id)}
                            >
                              {expandedBooking === booking._id
                                ? "Hide"
                                : "Details"}
                              <i
                                className={`bi ms-1 ${
                                  expandedBooking === booking._id
                                    ? "bi-chevron-up"
                                    : "bi-chevron-down"
                                }`}
                              ></i>
                            </button>
                          </td>
                        </tr>

                        {expandedBooking === booking._id && (
                          <tr key={`${booking._id}-details`}>
                            <td colSpan="8" className="bg-light p-4">
                              <div className="row g-4">
                                <div className="col-lg-4">
                                  <h6 className="fw-bold mb-3">
                                    <i className="bi bi-person me-2"></i>
                                    EV Owner Details
                                  </h6>

                                  <p className="mb-1">
                                    <strong>Name:</strong>{" "}
                                    {booking.userId?.name || "—"}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Email:</strong>{" "}
                                    {booking.userId?.email || "—"}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Phone:</strong>{" "}
                                    {booking.userId?.phone || "—"}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Vehicle:</strong>{" "}
                                    {booking.vehicleId?.vehicleName || "—"}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Registration:</strong>{" "}
                                    {booking.vehicleId?.registrationNumber || "—"}
                                  </p>
                                </div>

                                <div className="col-lg-4">
                                  <h6 className="fw-bold mb-3">
                                    <i className="bi bi-ev-front me-2"></i>
                                    Charging Details
                                  </h6>

                                  <p className="mb-1">
                                    <strong>Station:</strong>{" "}
                                    {booking.stationId?.name || "—"}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Station Code:</strong>{" "}
                                    {booking.stationId?.stationCode || "—"}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Charger:</strong>{" "}
                                    {booking.chargerId?.chargerCode || "—"}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Connector:</strong>{" "}
                                    {booking.chargerId?.connectorType || "—"}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Tariff:</strong>{" "}
                                    {booking.tariffId?.name || "—"}
                                  </p>
                                </div>

                                <div className="col-lg-4">
                                  <h6 className="fw-bold mb-3">
                                    <i className="bi bi-credit-card me-2"></i>
                                    Booking & Payment Details
                                  </h6>

                                  <p className="mb-1">
                                    <strong>Start:</strong>{" "}
                                    {formatDate(booking.startAt)}
                                  </p>
                                  <p className="mb-1">
                                    <strong>End:</strong>{" "}
                                    {formatDate(booking.endAt)}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Created:</strong>{" "}
                                    {formatDate(booking.createdAt)}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Deposit:</strong>{" "}
                                    {formatAmount(booking.securityDepositPaise)}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Deposit Status:</strong>{" "}
                                    {booking.depositStatus || "—"}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Refund:</strong>{" "}
                                    {formatAmount(booking.depositRefundPaise)}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Cancellation Fee:</strong>{" "}
                                    {formatAmount(booking.cancellationFeePaise)}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Payment Expires:</strong>{" "}
                                    {formatDate(booking.paymentExpiresAt)}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Checked In:</strong>{" "}
                                    {formatDate(booking.checkedInAt)}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Cancelled:</strong>{" "}
                                    {formatDate(booking.cancelledAt)}
                                  </p>
                                  <p className="mb-1">
                                    <strong>Cancellation Reason:</strong>{" "}
                                    {booking.cancellationReason || "—"}
                                  </p>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mt-3">
                <small className="text-muted">
                  Page {page} of {totalPages} · {totalBookings} bookings
                </small>

                <div className="d-flex gap-2">
                  <button
                    className="btn btn-outline-primary btn-sm"
                    disabled={page <= 1}
                    onClick={() => {
                      setPage((previous) => previous - 1);
                      setExpandedBooking(null);
                    }}
                  >
                    <i className="bi bi-chevron-left me-1"></i>
                    Previous
                  </button>

                  <button
                    className="btn btn-outline-primary btn-sm"
                    disabled={page >= totalPages}
                    onClick={() => {
                      setPage((previous) => previous + 1);
                      setExpandedBooking(null);
                    }}
                  >
                    Next
                    <i className="bi bi-chevron-right ms-1"></i>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminBookings;
