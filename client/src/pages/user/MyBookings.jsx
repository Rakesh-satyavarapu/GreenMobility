
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

function MyBookings() {
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState("");

  const fetchBookings = async () => {
    try {
      setLoading(true);
      setCheckingAuth(true);
      setError("");

      await api.get("/api/auth/me");

      const response = await api.get("/api/bookings/my-bookings");

      setBookings(response.data.bookings || []);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.message ||
        "Unable to load your bookings."
      );
    } finally {
      setCheckingAuth(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const formatDate = (date) => {
    if (!date) return "Not available";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const getStatusClass = (status) => {
    const classes = {
      CONFIRMED: "bg-success",
      PENDING_PAYMENT: "bg-warning text-dark",
      CHECKED_IN: "bg-primary",
      COMPLETED: "bg-secondary",
      CANCELLED: "bg-danger",
      EXPIRED: "bg-dark",
    };

    return classes[status] || "bg-secondary";
  };

  // Cancel booking
  const handleCancel = async (booking) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(booking._id);

      await api.patch(`/api/bookings/${booking._id}/cancel`, {
        reason: "Cancelled by EV Owner",
      });

      alert("Booking cancelled successfully.");
      await fetchBookings();
    } catch (err) {
      alert(
        err.response?.data?.message ||
        "Unable to cancel booking."
      );
    } finally {
      setActionLoading("");
    }
  };

  // Check in
  const handleCheckIn = async (booking) => {
    const confirmed = window.confirm(
      "Are you at the charging station and ready to check in?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(booking._id);

      await api.post(
        `/api/bookings/${booking._id}/check-in`
      );

      alert("Check-in successful. You can now start charging.");

      await fetchBookings();
    } catch (err) {
      alert(
        err.response?.data?.message ||
        "Unable to check in."
      );
    } finally {
      setActionLoading("");
    }
  };

  // Start charging session after check-in
  // const handleStartCharging = async (booking) => {
  //   const confirmed = window.confirm(
  //     "Start charging using the vehicle assigned to this booking?"
  //   );

  //   if (!confirmed) return;

  //   try {
  //     setActionLoading(booking._id);

  //     const response = await api.post(
  //       "/api/charging-sessions/start",
  //       {
  //         bookingReference: booking.bookingReference,
  //         chargerId: booking.charger?._id,
  //       }
  //     );

  //     if (response.data.success) {
  //       alert("Charging session started successfully.");

  //       // Navigate to active sessions
  //       navigate("/user/sessions");
  //     } else {
  //       alert(
  //         response.data.message ||
  //         "Unable to start charging."
  //       );
  //     }
  //   } catch (err) {
  //     alert(
  //       err.response?.data?.message ||
  //       "Unable to start charging session."
  //     );
  //   } finally {
  //     setActionLoading("");
  //   }
  // };


const handleStartCharging = async (booking) => {
  const confirmed = window.confirm(
    "Start charging using your reserved charger?"
  );

  if (!confirmed) return;

  try {
    setActionLoading(booking._id);

    // Get charger ID from the booking automatically
    const chargerId =
      booking.charger?._id ||
      booking.chargerId?._id ||
      booking.chargerId ||
      booking.charger;

    if (!chargerId) {
      alert("Reserved charger information is missing.");
      return;
    }

    if (!booking.bookingReference) {
      alert("Booking reference is missing.");
      return;
    }

    await api.post("/api/charging-sessions/start", {
      bookingReference: booking.bookingReference,
      chargerId,
    });

    alert("Charging session started successfully.");

    navigate("/user/sessions");

  } catch (err) {
    alert(
      err.response?.data?.message ||
      "Unable to start charging session."
    );
  } finally {
    setActionLoading("");
  }
};

  if (loading || checkingAuth) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-success"></div>
        <p className="mt-2">Checking your account...</p>
      </div>
    );
  }

  return (
    <div className="container-fluid py-4 px-3 px-md-4">

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold">
            <i className="bi bi-calendar-check-fill text-success me-2"></i>
            My Bookings
          </h3>

          <p className="text-muted mb-0">
            View and manage your charging reservations.
          </p>
        </div>

        <button
          className="btn btn-success"
          onClick={fetchBookings}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">
          {error}
        </div>
      )}

      {!error && bookings.length === 0 && (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center py-5">
            <i className="bi bi-calendar-x text-muted fs-1"></i>

            <h5 className="mt-3">No bookings yet</h5>

            <p className="text-muted">
              Find a charging station and book your first slot.
            </p>

            <button
              className="btn btn-success"
              onClick={() => navigate("/user/stations")}
            >
              Find Charging Stations
            </button>
          </div>
        </div>
      )}

      <div className="row g-4">
        {bookings.map((booking) => {
          const status = booking.status;

          const isUpcoming =
            booking.startAt &&
            new Date(booking.startAt) > new Date();

          const canCancel =
            status === "CONFIRMED" && isUpcoming;

          const canCheckIn =
            status === "CONFIRMED";

          const canStartCharging =
            status === "CHECKED_IN";

          return (
            <div className="col-12" key={booking._id}>
              <div className="card border-0 shadow-sm">
                <div className="card-body p-4">

                  <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                    <div>
                      <h5 className="fw-bold mb-1">
                        {booking.station?.name || "Charging Station"}
                      </h5>

                      <small className="text-muted">
                        Booking Reference:{" "}
                        {booking.bookingReference || "N/A"}
                      </small>
                    </div>

                    <span
                      className={`badge ${getStatusClass(status)} px-3 py-2`}
                    >
                      {status?.replaceAll("_", " ") || "UNKNOWN"}
                    </span>
                  </div>

                  <hr />

                  <div className="row g-3">

                    <div className="col-md-4">
                      <p className="text-muted mb-1">
                        <i className="bi bi-car-front me-2"></i>
                        Vehicle
                      </p>

                      <strong>
                        {booking.vehicle?.vehicleName || "N/A"}
                      </strong>

                      <div className="small text-muted">
                        {booking.vehicle?.registrationNumber || ""}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <p className="text-muted mb-1">
                        <i className="bi bi-ev-station me-2"></i>
                        Charger
                      </p>

                      <strong>
                        {booking.charger?.chargerCode || "N/A"}
                      </strong>

                      <div className="small text-muted">
                        {booking.charger?.connectorType || ""}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <p className="text-muted mb-1">
                        <i className="bi bi-lightning-charge me-2"></i>
                        Charging Power
                      </p>

                      <strong>
                        {booking.charger?.powerKW
                          ? `${booking.charger.powerKW} kW`
                          : "N/A"}
                      </strong>
                    </div>

                    <div className="col-md-6">
                      <p className="text-muted mb-1">
                        <i className="bi bi-calendar-event me-2"></i>
                        Start Time
                      </p>

                      <strong>{formatDate(booking.startAt)}</strong>
                    </div>

                    <div className="col-md-6">
                      <p className="text-muted mb-1">
                        <i className="bi bi-calendar-check me-2"></i>
                        End Time
                      </p>

                      <strong>{formatDate(booking.endAt)}</strong>
                    </div>

                    <div className="col-md-6">
                      <p className="text-muted mb-1">
                        <i className="bi bi-cash me-2"></i>
                        Security Deposit
                      </p>

                      <strong>
                        ₹{(
                          (booking.securityDepositPaise || 20000) / 100
                        ).toFixed(2)}
                      </strong>
                    </div>

                    <div className="col-md-6">
                      <p className="text-muted mb-1">
                        <i className="bi bi-geo-alt me-2"></i>
                        Station Location
                      </p>

                      <strong>
                        {booking.station?.address?.city || "N/A"},{" "}
                        {booking.station?.address?.state || ""}
                      </strong>
                    </div>

                  </div>

                  {(canCancel || canCheckIn || canStartCharging) && (
                    <>
                      <hr />

                      <div className="d-flex flex-wrap gap-2">

                        {canCheckIn && (
                          <button
                            className="btn btn-success"
                            onClick={() => handleCheckIn(booking)}
                            disabled={actionLoading === booking._id}
                          >
                            <i className="bi bi-check-circle me-2"></i>

                            {actionLoading === booking._id
                              ? "Processing..."
                              : "Check In"}
                          </button>
                        )}

                        {canStartCharging && (
                          <button
                            className="btn btn-primary"
                            onClick={() => handleStartCharging(booking)}
                            disabled={actionLoading === booking._id}
                          >
                            <i className="bi bi-lightning-charge-fill me-2"></i>

                            {actionLoading === booking._id
                              ? "Starting..."
                              : "Start Charging"}
                          </button>
                        )}

                        {canCancel && (
                          <button
                            className="btn btn-outline-danger"
                            onClick={() => handleCancel(booking)}
                            disabled={actionLoading === booking._id}
                          >
                            <i className="bi bi-x-circle me-2"></i>
                            Cancel Booking
                          </button>
                        )}

                      </div>
                    </>
                  )}

                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default MyBookings;
