
import { useCallback, useEffect, useState } from "react";
import api from "../../utils/api";
import socket from "../../utils/socket";
import "./css/OperatorBookings.css";

const STATUSES = [
  "ALL",
  "PENDING_PAYMENT",
  "CONFIRMED",
  "CHECKED_IN",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
];

function formatDate(date) {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatMoney(paise) {
  return `₹${((paise || 0) / 100).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

function getStatusClass(status) {
  return status?.toLowerCase().replaceAll("_", "-") || "unknown";
}

function OperatorBookings() {
  const [bookings, setBookings] = useState([]);
  const [stations, setStations] = useState([]);

  // Local fallback for sessions started during this page visit
  const [activeSessions, setActiveSessions] = useState({});

  const [stoppingId, setStoppingId] = useState(null);
  const [startingId, setStartingId] = useState(null);

  const [stationId, setStationId] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalBookings, setTotalBookings] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch bookings
  const fetchBookings = useCallback(
    async (showLoader = true) => {
      try {
        if (showLoader) {
          setLoading(true);
        }

        setError("");

        const response = await api.get("/api/bookings/operator", {
          params: {
            status,
            search: search.trim(),
            stationId: stationId === "ALL" ? "" : stationId,
            page,
            limit: 10,
          },
        });

        const data = response.data;

        setBookings(data.bookings || []);
        setStations(data.stations || []);
        setTotalBookings(data.totalBookings || 0);
        setTotalPages(data.totalPages || 1);
      } catch (err) {
        setError(
          err.response?.data?.message || "Failed to load bookings"
        );
      } finally {
        if (showLoader) {
          setLoading(false);
        }
      }
    },
    [status, search, stationId, page]
  );

  // Initial fetch and filter changes
  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  // Socket.IO live updates
  useEffect(() => {
    const handleLiveUpdate = () => {
      fetchBookings(false);
    };

    socket.on("booking:created", handleLiveUpdate);
    socket.on("booking:updated", handleLiveUpdate);
    socket.on("session:updated", handleLiveUpdate);

    return () => {
      socket.off("booking:created", handleLiveUpdate);
      socket.off("booking:updated", handleLiveUpdate);
      socket.off("session:updated", handleLiveUpdate);
    };
  }, [fetchBookings]);

  const handleStatusChange = (value) => {
    setStatus(value);
    setPage(1);
  };

  const handleStationChange = (value) => {
    setStationId(value);
    setPage(1);
  };

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
  };

  // Start charging
  const startCharging = async (booking) => {
    const confirmed = window.confirm(
      `Start charging for booking ${booking.bookingReference}?`
    );

    if (!confirmed) return;

    try {
      setStartingId(booking._id);
      setError("");
      setSuccess("");

      const response = await api.post("/api/charging-sessions/start", {
        bookingReference: booking.bookingReference,
        chargerId: booking.chargerId?._id,
        stationId: booking.stationId?._id,
      });

      const session = response.data.chargingSession;

      if (!session?._id) {
        throw new Error(
          "Charging started, but session details were not returned."
        );
      }

      // Store session locally immediately
      setActiveSessions((prev) => ({
        ...prev,
        [booking._id]: session,
      }));

      // Fetch updated booking and active session from backend
      await fetchBookings(false);

      setSuccess(`Charging started for ${booking.bookingReference}`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to start charging"
      );
    } finally {
      setStartingId(null);
    }
  };

  // Stop charging
  const stopCharging = async (booking) => {
    // Prefer the active session returned by the backend
    const session =
      booking.activeSession || activeSessions[booking._id];

    if (!session?._id) {
      setError("Active charging session not found. Please refresh.");
      return;
    }

    const confirmed = window.confirm(
      `Stop charging for booking ${booking.bookingReference}?`
    );

    if (!confirmed) return;

    try {
      setStoppingId(booking._id);
      setError("");
      setSuccess("");

      await api.patch(
        `/api/charging-sessions/${session._id}/stop`,
        {}
      );

      // Remove the locally stored session
      setActiveSessions((prev) => {
        const updated = { ...prev };
        delete updated[booking._id];
        return updated;
      });

      // Backend will now return activeSession: null
      await fetchBookings(false);

      setSuccess(
        `Charging stopped successfully for ${booking.bookingReference}`
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to stop charging"
      );
    } finally {
      setStoppingId(null);
    }
  };

  return (
    <div className="operator-bookings">
      <div className="operator-bookings-header">
        <div>
          <h2>Customer Bookings</h2>
          <p>Manage bookings at your assigned charging stations.</p>
        </div>

        <button
          className="booking-refresh-btn"
          onClick={() => fetchBookings()}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise"></i>
          Refresh
        </button>
      </div>

      {error && (
        <div className="booking-alert booking-alert-error">
          {error}
        </div>
      )}

      {success && (
        <div className="booking-alert booking-alert-success">
          {success}
        </div>
      )}

      {/* Filters */}
      <div className="booking-filter-card">
        <div className="booking-filter-group">
          <label>Station</label>

          <select
            value={stationId}
            onChange={(e) => handleStationChange(e.target.value)}
          >
            <option value="ALL">All Assigned Stations</option>

            {stations.map((station) => (
              <option key={station._id} value={station._id}>
                {station.name} ({station.stationCode})
              </option>
            ))}
          </select>
        </div>

        <div className="booking-filter-group booking-search-group">
          <label>Search Booking</label>

          <input
            type="text"
            placeholder="Enter booking reference..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>
      </div>

      {/* Status filters */}
      <div className="booking-status-tabs">
        {STATUSES.map((item) => (
          <button
            key={item}
            className={status === item ? "active" : ""}
            onClick={() => handleStatusChange(item)}
          >
            {item.replaceAll("_", " ")}
          </button>
        ))}
      </div>

      {/* Summary */}
      <div className="booking-results-summary">
        <span>
          Showing <strong>{bookings.length}</strong> of{" "}
          <strong>{totalBookings}</strong> bookings
        </span>
      </div>

      {/* Booking list */}
      {loading ? (
        <div className="booking-loading">
          <div className="booking-spinner"></div>
          <p>Loading bookings...</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="booking-empty">
          <i className="bi bi-calendar-x"></i>
          <h4>No bookings found</h4>
          <p>
            There are no bookings matching your selected filters.
          </p>
        </div>
      ) : (
        <div className="booking-list">
          {bookings.map((booking) => {
            // Backend active session is the primary source.
            // Local state is a fallback immediately after starting.
            const activeSession =
              booking.activeSession || activeSessions[booking._id];

            const canStart =
              !activeSession &&
              booking.status === "CHECKED_IN" &&
              booking.depositStatus === "PAID" &&
              booking.chargerId?._id &&
              booking.stationId?._id;

            return (
              <div className="booking-card" key={booking._id}>
                <div className="booking-card-top">
                  <div>
                    <span className="booking-reference-label">
                      BOOKING REFERENCE
                    </span>

                    <h3>{booking.bookingReference}</h3>
                  </div>

                  <span
                    className={`booking-status-badge ${getStatusClass(
                      booking.status
                    )}`}
                  >
                    {booking.status?.replaceAll("_", " ")}
                  </span>
                </div>

                <div className="booking-card-grid">
                  <div className="booking-info-item">
                    <span>Customer</span>
                    <strong>{booking.userId?.name || "—"}</strong>
                    <small>{booking.userId?.email || "—"}</small>

                    {booking.userId?.phone && (
                      <small>{booking.userId.phone}</small>
                    )}
                  </div>

                  <div className="booking-info-item">
                    <span>Vehicle</span>

                    <strong>
                      {booking.vehicleId?.vehicleName || "—"}
                    </strong>

                    <small>
                      {booking.vehicleId?.registrationNumber || "—"}
                    </small>

                    <small>
                      {booking.vehicleId?.connectorType || "—"}
                    </small>
                  </div>

                  <div className="booking-info-item">
                    <span>Station</span>
                    <strong>{booking.stationId?.name || "—"}</strong>

                    <small>
                      {booking.stationId?.stationCode || "—"}
                    </small>
                  </div>

                  <div className="booking-info-item">
                    <span>Charger</span>

                    <strong>
                      {booking.chargerId?.chargerCode || "—"}
                    </strong>

                    <small>
                      {booking.chargerId?.powerKW
                        ? `${booking.chargerId.powerKW} kW`
                        : "—"}
                    </small>

                    <small>
                      {booking.chargerId?.connectorType || "—"}
                    </small>
                  </div>
                </div>

                <div className="booking-card-bottom">
                  <div className="booking-time-details">
                    <div>
                      <span>Start time</span>
                      <strong>{formatDate(booking.startAt)}</strong>
                    </div>

                    <div>
                      <span>End time</span>
                      <strong>{formatDate(booking.endAt)}</strong>
                    </div>

                    <div>
                      <span>Security deposit</span>

                      <strong>
                        {formatMoney(booking.securityDepositPaise)}
                      </strong>

                      <small>
                        {booking.depositStatus?.replaceAll("_", " ") ||
                          "—"}
                      </small>
                    </div>
                  </div>

                  <div className="booking-actions">
                    {activeSession ? (
                      <button
                        className="booking-stop-btn"
                        onClick={() => stopCharging(booking)}
                        disabled={stoppingId === booking._id}
                      >
                        {stoppingId === booking._id ? (
                          "Stopping..."
                        ) : (
                          <>
                            <i className="bi bi-stop-circle-fill"></i>
                            Stop Charging
                          </>
                        )}
                      </button>
                    ) : canStart ? (
                      <button
                        className="booking-start-btn"
                        onClick={() => startCharging(booking)}
                        disabled={startingId === booking._id}
                      >
                        {startingId === booking._id ? (
                          "Starting..."
                        ) : (
                          <>
                            <i className="bi bi-lightning-charge-fill"></i>
                            Start Charging
                          </>
                        )}
                      </button>
                    ) : booking.status === "CHECKED_IN" &&
                      booking.depositStatus !== "PAID" ? (
                      <span className="booking-action-note">
                        Deposit payment pending
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {!loading && totalBookings > 0 && (
        <div className="booking-pagination">
          <button
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
          >
            <i className="bi bi-chevron-left"></i> Previous
          </button>

          <span>
            Page {page} of {Math.max(totalPages, 1)}
          </span>

          <button
            disabled={page >= totalPages}
            onClick={() => setPage((current) => current + 1)}
          >
            Next <i className="bi bi-chevron-right"></i>
          </button>
        </div>
      )}
    </div>
  );
}

export default OperatorBookings;
