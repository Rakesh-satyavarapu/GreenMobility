
import { Fragment, useEffect, useState } from "react";
import api from "../../utils/api";

const STATUSES = ["ALL", "ACTIVE", "COMPLETED", "INTERRUPTED"];

const statusColors = {
  ACTIVE: "primary",
  COMPLETED: "success",
  INTERRUPTED: "danger",
};

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatEnergy(value) {
  return `${((Number(value) || 0) / 1000).toFixed(3)} kWh`;
}

function formatDuration(seconds) {
  const total = Number(seconds) || 0;

  if (total <= 0) return "—";

  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainingSeconds = total % 60;

  return [
    hours > 0 ? `${hours}h` : null,
    minutes > 0 ? `${minutes}m` : null,
    remainingSeconds > 0 ? `${remainingSeconds}s` : null,
  ].filter(Boolean).join(" ");
}

function AdminChargingSessions() {
  const [sessions, setSessions] = useState([]);
  const [status, setStatus] = useState("ALL");

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalSessions, setTotalSessions] = useState(0);

  const [expandedSession, setExpandedSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSessions = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/charging-sessions", {
        params: {
          status,
          search,
          page,
          limit: 10,
        },
      });

      const data = response.data;

      setSessions(data.sessions || []);
      setTotalSessions(data.totalSessions || 0);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      console.error("Fetch charging sessions error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load charging sessions."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [status, search, page]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
    setExpandedSession(null);
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setSearch("");
    setPage(1);
    setExpandedSession(null);
  };

  const toggleDetails = (sessionId) => {
    setExpandedSession((previous) =>
      previous === sessionId ? null : sessionId
    );
  };

  return (
    <div>
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Charging Sessions</h3>
          <p className="text-muted mb-0">
            Monitor EV charging activity and energy consumption.
          </p>
        </div>

        <button
          className="btn btn-outline-secondary"
          onClick={fetchSessions}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body d-flex justify-content-between align-items-center">
          <div>
            <p className="text-muted mb-1">Total Matching Sessions</p>
            <h3 className="fw-bold mb-0">{totalSessions}</h3>
          </div>

          <div className="bg-primary-subtle text-primary rounded-3 p-3">
            <i className="bi bi-lightning-charge fs-3"></i>
          </div>
        </div>
      </div>

      {/* Search and Status Filter */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-7">
              <form onSubmit={handleSearch}>
                <label className="form-label fw-semibold">
                  Search by Session Reference
                </label>

                <div className="input-group">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Example: EVS-123ABC..."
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
                    onClick={handleClearSearch}
                  >
                    Clear
                  </button>
                </div>
              </form>
            </div>

            <div className="col-md-5">
              <label className="form-label fw-semibold">
                Filter by Session Status
              </label>

              <select
                className="form-select"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                  setExpandedSession(null);
                }}
              >
                {STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {item}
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

      {/* Sessions Table */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary"></div>
              <p className="text-muted mt-2">
                Loading charging sessions...
              </p>
            </div>
          ) : sessions.length === 0 ? (
            <div className="text-center py-5">
              <i className="bi bi-lightning fs-1 text-muted"></i>
              <h5 className="mt-3">No charging sessions found</h5>
              <p className="text-muted mb-0">
                Try changing the search or status filter.
              </p>
            </div>
          ) : (
            <>
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Session Reference</th>
                      <th>EV Owner</th>
                      <th>Station</th>
                      <th>Charger</th>
                      <th>Energy</th>
                      <th>Started At</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {sessions.map((session) => (
                      <Fragment key={session._id}>
                        <tr>
                          <td>
                            <span className="fw-semibold">
                              {session.sessionReference}
                            </span>
                          </td>

                          <td>
                            <div className="fw-semibold">
                              {session.userId?.name || "—"}
                            </div>
                            <small className="text-muted">
                              {session.userId?.email || ""}
                            </small>
                          </td>

                          <td>
                            {session.stationId?.name || "—"}
                          </td>

                          <td>
                            <div className="fw-semibold">
                              {session.chargerId?.chargerCode || "—"}
                            </div>
                            <small className="text-muted">
                              {session.chargerId?.powerKW
                                ? `${session.chargerId.powerKW} kW`
                                : ""}
                            </small>
                          </td>

                          <td className="fw-semibold">
                            {formatEnergy(session.energyConsumedWh)}
                          </td>

                          <td>{formatDate(session.startedAt)}</td>

                          <td>
                            <span
                              className={`badge text-bg-${
                                statusColors[session.status] || "secondary"
                              }`}
                            >
                              {session.status || "UNKNOWN"}
                            </span>
                          </td>

                          <td>
                            <button
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => toggleDetails(session._id)}
                            >
                              {expandedSession === session._id
                                ? "Hide"
                                : "Details"}

                              <i
                                className={`bi ms-1 ${
                                  expandedSession === session._id
                                    ? "bi-chevron-up"
                                    : "bi-chevron-down"
                                }`}
                              ></i>
                            </button>
                          </td>
                        </tr>

                        {expandedSession === session._id && (
                          <tr>
                            <td colSpan="8" className="bg-light p-4">
                              <div className="row g-4">
                                {/* Owner and Vehicle */}
                                <div className="col-lg-4">
                                  <h6 className="fw-bold mb-3">
                                    <i className="bi bi-person me-2"></i>
                                    EV Owner & Vehicle
                                  </h6>

                                  <p className="mb-1">
                                    <strong>Name:</strong>{" "}
                                    {session.userId?.name || "—"}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Email:</strong>{" "}
                                    {session.userId?.email || "—"}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Phone:</strong>{" "}
                                    {session.userId?.phone || "—"}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Vehicle:</strong>{" "}
                                    {session.vehicleId?.vehicleName || "—"}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Registration:</strong>{" "}
                                    {session.vehicleId?.registrationNumber || "—"}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Connector:</strong>{" "}
                                    {session.vehicleId?.connectorType || "—"}
                                  </p>
                                </div>

                                {/* Station and Charger */}
                                <div className="col-lg-4">
                                  <h6 className="fw-bold mb-3">
                                    <i className="bi bi-ev-front me-2"></i>
                                    Station & Charger
                                  </h6>

                                  <p className="mb-1">
                                    <strong>Station:</strong>{" "}
                                    {session.stationId?.name || "—"}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Station Code:</strong>{" "}
                                    {session.stationId?.stationCode || "—"}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Charger:</strong>{" "}
                                    {session.chargerId?.chargerCode || "—"}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Charger Power:</strong>{" "}
                                    {session.chargerId?.powerKW
                                      ? `${session.chargerId.powerKW} kW`
                                      : "—"}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Connector:</strong>{" "}
                                    {session.chargerId?.connectorType || "—"}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Booking:</strong>{" "}
                                    {session.bookingId?.bookingReference ||
                                      "Walk-in"}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Tariff:</strong>{" "}
                                    {session.tariffId?.name || "—"}
                                  </p>
                                </div>

                                {/* Session Information */}
                                <div className="col-lg-4">
                                  <h6 className="fw-bold mb-3">
                                    <i className="bi bi-activity me-2"></i>
                                    Session Information
                                  </h6>

                                  <p className="mb-1">
                                    <strong>Reference:</strong>{" "}
                                    {session.sessionReference}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Started:</strong>{" "}
                                    {formatDate(session.startedAt)}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Charging Completed:</strong>{" "}
                                    {formatDate(session.chargingCompletedAt)}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Disconnected:</strong>{" "}
                                    {formatDate(session.disconnectedAt)}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Duration:</strong>{" "}
                                    {formatDuration(session.durationSeconds)}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Total Energy:</strong>{" "}
                                    {formatEnergy(session.energyConsumedWh)}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Normal Energy:</strong>{" "}
                                    {formatEnergy(session.normalEnergyWh)}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Peak Energy:</strong>{" "}
                                    {formatEnergy(session.peakEnergyWh)}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Idle Fee:</strong>{" "}
                                    ₹{(
                                      (Number(session.idleFeePaise) || 0) / 100
                                    ).toFixed(2)}
                                  </p>

                                  <p className="mb-1">
                                    <strong>Invoice:</strong>{" "}
                                    {session.invoiceId
                                      ? "Generated"
                                      : "Not generated"}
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
                  Page {page} of {totalPages} · {totalSessions} sessions
                </small>

                <div className="d-flex gap-2">
                  <button
                    className="btn btn-outline-primary btn-sm"
                    disabled={page <= 1}
                    onClick={() => {
                      setPage((previous) => previous - 1);
                      setExpandedSession(null);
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
                      setExpandedSession(null);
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

export default AdminChargingSessions;
