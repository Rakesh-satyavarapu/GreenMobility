import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

function MySessions() {
  const navigate = useNavigate();

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [stoppingId, setStoppingId] = useState(null);
  const [success, setSuccess] = useState("");

  // Format date and time.
  const formatDateTime = (date) => {
    if (!date) return "Not available";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // Convert Wh into kWh.
  const formatEnergy = (energyWh) => {
    return `${((energyWh || 0) / 1000).toFixed(2)} kWh`;
  };

  // Format duration.
  const formatDuration = (seconds) => {
    if (!seconds || seconds <= 0) return "In progress";

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (hours > 0) {
      return `${hours} hr ${minutes} min`;
    }

    return `${minutes} min`;
  };

  // Get status badge style.
  const getStatusClass = (status) => {
    switch (status) {
      case "ACTIVE":
        return "bg-success";

      case "COMPLETED":
        return "bg-primary";

      case "INTERRUPTED":
        return "bg-danger";

      default:
        return "bg-secondary";
    }
  };

  // Fetch logged-in user's charging sessions.
  const fetchSessions = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await api.get(
        "/api/charging-sessions/my-sessions"
      );

      if (response.data.success) {
        setSessions(response.data.sessions || []);
      } else {
        setError(
          response.data.message || "Unable to load charging sessions."
        );
      }
    } catch (err) {
      if (err.response?.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.message ||
        "Unable to load charging sessions. Please try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  // Stop an active charging session.
    const handleStopCharging = async (session) => {
    const confirmed = window.confirm(
        `Are you sure you want to stop charging session ${session.sessionReference}?`
    );

    if (!confirmed) return;

    try {
        setStoppingId(session._id);
        setError("");
        setSuccess("");

        // Step 1: Stop charging.
        const stopResponse = await api.patch(
        `/api/charging-sessions/${session._id}/stop`,
        {}
        );

        if (!stopResponse.data.success) {
        throw new Error(
            stopResponse.data.message || "Unable to stop charging."
        );
        }

        // Step 2: Generate invoice after successful stop.
        try {
        const invoiceResponse = await api.post(
            `/api/invoices/generate/${session._id}`
        );

        if (invoiceResponse.data.success) {
            setSuccess(
            "Charging stopped successfully! Your invoice has been generated."
            );
        } else {
            setError(
            "Charging stopped, but invoice generation failed. Please try again from My Invoices."
            );
        }
        } catch (invoiceError) {
        setError(
            invoiceError.response?.data?.message ||
            "Charging stopped, but invoice generation failed."
        );
        }

        // Step 3: Refresh sessions.
        await fetchSessions(true);

    } catch (err) {
        setError(
        err.response?.data?.message ||
        err.message ||
        "Failed to stop charging. Please try again."
        );
    } finally {
        setStoppingId(null);
    }
};

  const activeSessions = sessions.filter(
    (session) => session.status === "ACTIVE"
  );

  const previousSessions = sessions.filter(
    (session) => session.status !== "ACTIVE"
  );

  // Session card.
const renderSessionCard = (session) => {
  const isActive = session.status === "ACTIVE";

  return (
    <div
      className="card border-0 shadow-sm mb-3"
      key={session._id}
    >
      <div className={`card-body ${isActive ? "p-4" : "p-3"}`}>

        {/* Session heading */}
        <div className={`d-flex justify-content-between align-items-start flex-wrap gap-2 ${isActive ? "mb-3" : "mb-2"}`}>

          <div>
            <h5 className={`fw-bold mb-1 ${!isActive ? "fs-6" : ""}`}>
              <i className="bi bi-ev-station-fill text-success me-2"></i>
              {session.stationId?.name || "Charging Station"}
            </h5>

            <small className="text-muted">
              Session: {session.sessionReference || "N/A"}
            </small>
          </div>

          <span
            className={`badge ${getStatusClass(session.status)} px-3 py-2`}
          >
            {session.status}
          </span>

        </div>

        <hr className={isActive ? "" : "my-2"} />

        <div className={`row ${isActive ? "g-3" : "g-2"}`}>

          {/* Vehicle */}
          <div className="col-md-6">
            <div className="d-flex align-items-start">
              <i className="bi bi-car-front-fill fs-4 text-success me-3"></i>

              <div>
                <small className="text-muted">Vehicle</small>

                <div className="fw-semibold">
                  {session.vehicleId?.vehicleName || "N/A"}
                </div>

                <small className="text-muted">
                  {session.vehicleId?.registrationNumber || ""}
                </small>
              </div>
            </div>
          </div>

          {/* Charger */}
          <div className="col-md-6">
            <div className="d-flex align-items-start">
              <i className="bi bi-lightning-charge-fill fs-4 text-warning me-3"></i>

              <div>
                <small className="text-muted">Charger</small>

                <div className="fw-semibold">
                  {session.chargerId?.chargerCode || "N/A"}
                </div>

                <small className="text-muted">
                  {session.chargerId?.connectorType || "N/A"}
                  {" · "}
                  {session.chargerId?.powerKW || 0} kW
                </small>
              </div>
            </div>
          </div>

          {/* Energy */}
          <div className="col-md-6">
            <div className="d-flex align-items-start">
              <i className="bi bi-battery-charging fs-4 text-success me-3"></i>

              <div>
                <small className="text-muted">Energy Consumed</small>

                <div className="fw-semibold">
                  {formatEnergy(session.energyConsumedWh)}
                </div>
              </div>
            </div>
          </div>

          {/* Duration */}
          <div className="col-md-6">
            <div className="d-flex align-items-start">
              <i className="bi bi-stopwatch fs-4 text-primary me-3"></i>

              <div>
                <small className="text-muted">Duration</small>

                <div className="fw-semibold">
                  {formatDuration(session.durationSeconds)}
                </div>
              </div>
            </div>
          </div>

        </div>

        <hr className={isActive ? "" : "my-2"} />

        {/* Station address */}
        <div className={isActive ? "mb-3" : "mb-2"}>
          <small className="text-muted">
            <i className="bi bi-geo-alt-fill me-2"></i>
            Station Location
          </small>

          <p className="mb-0">
            {[
              session.stationId?.address?.street,
              session.stationId?.address?.city,
              session.stationId?.address?.state,
            ]
              .filter(Boolean)
              .join(", ") || "Address not available"}
          </p>
        </div>

        {/* Session dates */}
        <div className={`row ${isActive ? "g-3" : "g-2"}`}>

          <div className="col-md-6">
            <small className="text-muted">Started At</small>

            <div className="fw-semibold">
              {formatDateTime(session.startedAt)}
            </div>
          </div>

          <div className="col-md-6">
            <small className="text-muted">
              {session.status === "ACTIVE"
                ? "Session Status"
                : "Completed At"}
            </small>

            <div className="fw-semibold">
              {session.status === "ACTIVE"
                ? "Charging in progress"
                : formatDateTime(
                    session.chargingCompletedAt ||
                    session.disconnectedAt
                  )}
            </div>
          </div>

        </div>

        {/* Booking reference */}
        {session.bookingId && (
          <div className={isActive ? "mt-3" : "mt-2"}>
            <small className="text-muted">
              Booking Reference:{" "}
            </small>

            <span className="fw-semibold">
              {session.bookingId.bookingReference || "N/A"}
            </span>
          </div>
        )}

        {/* Stop Charging Button - Only for ACTIVE sessions */}
        {isActive && (
          <div className="mt-4 pt-3 border-top">
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => handleStopCharging(session)}
              disabled={stoppingId === session._id}
            >
              <i className="bi bi-stop-circle-fill me-2"></i>

              {stoppingId === session._id
                ? "Stopping Charging..."
                : "Stop Charging"}
            </button>
          </div>
        )}

      </div>
    </div>
  );
};

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-success"></div>
        <p className="text-muted mt-3">
          Loading your charging sessions...
        </p>
      </div>
    );
  }

  return (
    <div className="container-fluid py-4 px-3 px-md-4">

      {/* Heading */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">

        <div>
          <h3 className="fw-bold">
            <i className="bi bi-lightning-charge-fill text-success me-2"></i>
            My Charging Sessions
          </h3>

          <p className="text-muted mb-0">
            Track your active and previous charging sessions.
          </p>
        </div>

        <button
          className="btn btn-outline-success"
          onClick={() => fetchSessions(true)}
          disabled={refreshing}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>

      </div>

      {/* Success */}
      {success && (
        <div className="alert alert-success">
          <i className="bi bi-check-circle-fill me-2"></i>
          {success}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="alert alert-danger">
          <i className="bi bi-exclamation-triangle me-2"></i>
          {error}

          <button
            className="btn btn-sm btn-outline-danger ms-3"
            onClick={() => fetchSessions(true)}
          >
            Try Again
          </button>
        </div>
      )}

      {/* Summary cards */}
      <div className="row g-3 mb-4">

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-muted">Total Sessions</small>
              <h3 className="fw-bold mb-0">{sessions.length}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-muted">Active Sessions</small>
              <h3 className="fw-bold text-success mb-0">
                {activeSessions.length}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-muted">Previous Sessions</small>
              <h3 className="fw-bold text-primary mb-0">
                {previousSessions.length}
              </h3>
            </div>
          </div>
        </div>

      </div>

      {/* Active sessions */}
      {activeSessions.length > 0 && (
        <section className="mb-5">

          <h5 className="fw-bold mb-3">
            <i className="bi bi-broadcast text-success me-2"></i>
            Active Charging
          </h5>

          {activeSessions.map(renderSessionCard)}

        </section>
      )}

      {/* Previous sessions */}
      <section>

        <h5 className="fw-bold mb-3">
          <i className="bi bi-clock-history text-primary me-2"></i>
          Session History
        </h5>

        {previousSessions.length > 0 ? (
          previousSessions.map(renderSessionCard)
        ) : (
          activeSessions.length === 0 && sessions.length === 0 && !error && (
            <div className="card border-0 shadow-sm">
              <div className="card-body text-center py-5">

                <i className="bi bi-ev-station text-muted display-4"></i>

                <h5 className="fw-bold mt-3">
                  No Charging Sessions Yet
                </h5>

                <p className="text-muted">
                  Your charging sessions will appear here after you check in
                  and start charging.
                </p>

                <button
                  className="btn btn-success"
                  onClick={() => navigate("/user/bookings")}
                >
                  View My Bookings
                </button>

              </div>
            </div>
          )
        )}

      </section>

    </div>
  );
}

export default MySessions;
