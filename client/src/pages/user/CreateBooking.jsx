
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../utils/api";
import DepositPayment from "../../components/payment/DepositPayment";

function CreateBooking() {
  const location = useLocation();
  const navigate = useNavigate();

  const { vehicle, station, charger } = location.state || {};

  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [checking, setChecking] = useState(false);
  const [creating, setCreating] = useState(false);
  const [available, setAvailable] = useState(false);
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Convert current date to local datetime-local format.
  const getLocalDateTime = (date) => {
    const offset = date.getTimezoneOffset() * 60000;

    return new Date(date.getTime() - offset)
      .toISOString()
      .slice(0, 16);
  };

  const minimumDateTime = getLocalDateTime(new Date());

  // Validate selected charging period.
  const validateSlot = () => {
    if (!startAt || !endAt) {
      setError("Please select charging start and end times.");
      return false;
    }

    const start = new Date(startAt);
    const end = new Date(endAt);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setError("Please select valid charging times.");
      return false;
    }

    if (start <= new Date()) {
      setError("Charging start time must be in the future.");
      return false;
    }

    if (end <= start) {
      setError("End time must be later than start time.");
      return false;
    }

    return true;
  };

  // Check charger availability.
  const handleCheckAvailability = async () => {
    setError("");
    setMessage("");
    setAvailable(false);

    if (!validateSlot()) return;

    try {
      setChecking(true);

      const response = await api.get("/api/bookings/availability", {
        params: {
          chargerId: charger._id,
          startAt: new Date(startAt).toISOString(),
          endAt: new Date(endAt).toISOString(),
        },
      });

      if (response.data.success && response.data.available) {
        setAvailable(true);
        setMessage("Great! This charging slot is available.");
      } else {
        setAvailable(false);
        setMessage(
          response.data.message || "This charging slot is not available."
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to check charger availability."
      );
    } finally {
      setChecking(false);
    }
  };

  // Create booking after availability check.
  const handleCreateBooking = async () => {
    setError("");
    setMessage("");

    if (!available) {
      setError("Please check slot availability first.");
      return;
    }

    if (!vehicle?._id || !station?._id || !charger?._id) {
      setError("Booking details are missing. Please select a station again.");
      return;
    }

    try {
      setCreating(true);

      const response = await api.post("/api/bookings", {
        vehicleId: vehicle._id,
        stationId: station._id,
        chargerId: charger._id,
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
      });

      if (!response.data.success || !response.data.booking) {
        throw new Error(
          response.data.message || "Unable to create booking."
        );
      }

      setBooking(response.data.booking);
      setAvailable(false);

      setMessage(
        "Booking created. Complete the ₹200 security deposit payment to confirm your booking."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to create booking."
      );
    } finally {
      setCreating(false);
    }
  };

  // Called after successful Razorpay payment verification.
  const handlePaymentVerified = () => {
    navigate("/user/bookings");
  };

  // Handle direct access without selecting a vehicle or charger.
  if (!vehicle || !station || !charger) {
    return (
      <div className="container py-5 text-center">
        <i className="bi bi-exclamation-circle text-warning fs-1"></i>

        <h4 className="mt-3">Booking details not found</h4>

        <p className="text-muted">
          Please select your vehicle and charging station first.
        </p>

        <button
          className="btn btn-success"
          onClick={() => navigate("/user/stations")}
        >
          Find Charging Stations
        </button>
      </div>
    );
  }

  return (
    <div className="container-fluid py-4 px-3 px-md-4">

      {/* Page heading */}
      <div className="mb-4">
        <h3 className="fw-bold">
          <i className="bi bi-calendar-check text-success me-2"></i>
          Book Charging Slot
        </h3>

        <p className="text-muted">
          Review your selections and choose a charging time.
        </p>
      </div>

      <div className="row g-4">

        {/* Selected vehicle and station */}
        <div className="col-lg-5">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body p-4">

              <h5 className="fw-bold mb-3">
                <i className="bi bi-car-front-fill text-success me-2"></i>
                Your Vehicle
              </h5>

              <h6>{vehicle.vehicleName}</h6>

              <p className="text-muted mb-1">
                {vehicle.manufacturer} {vehicle.model}
              </p>

              <p className="mb-1">
                Registration: {vehicle.registrationNumber}
              </p>

              <p className="mb-3">
                Connector:{" "}
                <span className="badge bg-success">
                  {vehicle.connectorType}
                </span>
              </p>

              <hr />

              <h5 className="fw-bold mb-3">
                <i className="bi bi-ev-station-fill text-success me-2"></i>
                Charging Station
              </h5>

              <h6>{station.name}</h6>

              <p className="text-muted mb-3">
                {station.address?.street},{" "}
                {station.address?.city},{" "}
                {station.address?.state}
              </p>

              <div className="bg-light rounded p-3">
                <p className="mb-1">
                  <strong>Charger:</strong> {charger.chargerCode}
                </p>

                <p className="mb-1">
                  <strong>Connector:</strong> {charger.connectorType}
                </p>

                <p className="mb-0">
                  <strong>Power:</strong> {charger.powerKW} kW
                </p>
              </div>

            </div>
          </div>
        </div>

        {/* Charging time selection */}
        <div className="col-lg-7">
          <div className="card border-0 shadow-sm">
            <div className="card-body p-4">

              <h5 className="fw-bold mb-4">
                <i className="bi bi-clock text-success me-2"></i>
                Select Charging Time
              </h5>

              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Charging Start Time
                </label>

                <input
                  type="datetime-local"
                  className="form-control"
                  min={minimumDateTime}
                  value={startAt}
                  disabled={!!booking}
                  onChange={(e) => {
                    setStartAt(e.target.value);
                    setAvailable(false);
                    setMessage("");
                    setError("");
                  }}
                />
              </div>

              <div className="mb-4">
                <label className="form-label fw-semibold">
                  Charging End Time
                </label>

                <input
                  type="datetime-local"
                  className="form-control"
                  min={startAt || minimumDateTime}
                  value={endAt}
                  disabled={!!booking}
                  onChange={(e) => {
                    setEndAt(e.target.value);
                    setAvailable(false);
                    setMessage("");
                    setError("");
                  }}
                />
              </div>

              {/* Error message */}
              {error && (
                <div className="alert alert-danger">
                  <i className="bi bi-exclamation-triangle me-2"></i>
                  {error}
                </div>
              )}

              {/* Success or information message */}
              {message && (
                <div
                  className={`alert ${
                    available || booking
                      ? "alert-success"
                      : "alert-info"
                  }`}
                >
                  {message}
                </div>
              )}

              {/* Availability and booking buttons */}
              {!booking && (
                <>
                  <button
                    type="button"
                    className="btn btn-outline-success w-100 mb-3"
                    onClick={handleCheckAvailability}
                    disabled={checking || creating}
                  >
                    {checking
                      ? "Checking Availability..."
                      : "Check Slot Availability"}
                  </button>

                  {available && (
                    <button
                      type="button"
                      className="btn btn-success w-100"
                      onClick={handleCreateBooking}
                      disabled={creating}
                    >
                      {creating
                        ? "Creating Booking..."
                        : "Confirm Slot & Continue to Payment"}
                    </button>
                  )}
                </>
              )}

            </div>
          </div>

          {/* Security deposit payment */}
          {booking && (
            <div className="card border-0 shadow-sm mt-4">
              <div className="card-body p-4">

                <h5 className="fw-bold text-success mb-3">
                  <i className="bi bi-shield-check me-2"></i>
                  Complete Your Booking
                </h5>

                <p className="text-muted">
                  Pay the ₹200 security deposit to confirm your charging slot.
                </p>

                <DepositPayment
                  booking={booking}
                  onVerified={handlePaymentVerified}
                />

              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default CreateBooking;
