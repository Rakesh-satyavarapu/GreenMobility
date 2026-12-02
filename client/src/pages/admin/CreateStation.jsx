
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMapEvents,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import api from "../../utils/api";

// Leaflet marker icon configuration
const markerIcon = new L.Icon({
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

const indianStates = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

const initialForm = {
  stationCode: "",
  name: "",
  street: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  latitude: "",
  longitude: "",
  openingTime: "06:00",
  closingTime: "22:00",
};

function MapUpdater({ position }) {
  const map = useMap();

  useEffect(() => {
    if (position) {
      map.setView(position, 16);
    }
  }, [position, map]);

  return null;
}

function LocationPicker({ position, setPosition }) {
  useMapEvents({
    click(event) {
      setPosition([
        event.latlng.lat,
        event.latlng.lng,
      ]);
    },
  });

  return (
    <>
      <MapUpdater position={position} />

      {position && (
        <Marker
          position={position}
          icon={markerIcon}
          draggable={true}
          eventHandlers={{
            dragend(event) {
              const location = event.target.getLatLng();

              setPosition([
                location.lat,
                location.lng,
              ]);
            },
          }}
        />
      )}
    </>
  );
}

function CreateStation() {
  const navigate = useNavigate();

  const [form, setForm] = useState(initialForm);

  const [loading, setLoading] = useState(false);
  const [pinLoading, setPinLoading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pinMessage, setPinMessage] = useState("");

  const position =
    form.latitude && form.longitude
      ? [Number(form.latitude), Number(form.longitude)]
      : null;

  // General form input handling
  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "postalCode") {
      // Allow only six numeric digits
      const cleanedValue = value.replace(/\D/g, "").slice(0, 6);

      setForm((prev) => ({
        ...prev,
        postalCode: cleanedValue,
        city: "",
        state: "",
      }));

      setPinMessage("");
      return;
    }

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Automatic PIN code lookup when six digits are entered
  useEffect(() => {
    if (!/^[0-9]{6}$/.test(form.postalCode)) {
      setPinLoading(false);
      return;
    }

    const controller = new AbortController();

    const lookupPinCode = async () => {
      try {
        setPinLoading(true);
        setPinMessage("Looking up PIN code...");

        const response = await fetch(
          `https://api.postalpincode.in/pincode/${form.postalCode}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error("PIN lookup service is unavailable.");
        }

        const result = await response.json();

        if (
          !result[0] ||
          result[0].Status !== "Success" ||
          !result[0].PostOffice?.length
        ) {
          setPinMessage("No post office found for this PIN code.");
          return;
        }

        const postOffice = result[0].PostOffice[0];

        const city =
          postOffice.Block && postOffice.Block !== "NA"
            ? postOffice.Block
            : postOffice.District;

        setForm((prev) => ({
          ...prev,
          city,
          state: indianStates.includes(postOffice.State)
            ? postOffice.State
            : "",
          country: "India",
        }));

        setPinMessage(
          `Address found: ${postOffice.Name}, ${postOffice.District}, ${postOffice.State}. Please verify the details.`
        );
      } catch (err) {
        if (err.name !== "AbortError") {
          setPinMessage(
            err.message || "Failed to look up PIN code."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setPinLoading(false);
        }
      }
    };

    // Small delay to avoid unnecessary requests
    const timer = setTimeout(() => {
      lookupPinCode();
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [form.postalCode]);

  // Update coordinates from map
  const handleLocationChange = (coordinates) => {
    setForm((prev) => ({
      ...prev,
      latitude: coordinates[0].toFixed(7),
      longitude: coordinates[1].toFixed(7),
    }));
  };

  // Submit station registration
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!form.latitude || !form.longitude) {
      setError("Please select the actual station location on the map.");
      return;
    }

    if (
      !form.stationCode.trim() ||
      !form.name.trim() ||
      !form.street.trim() ||
      !form.city.trim() ||
      !form.state ||
      !form.postalCode.trim()
    ) {
      setError("Please complete all required station details.");
      return;
    }

    if (!/^[0-9]{6}$/.test(form.postalCode)) {
      setError("Please enter a valid 6-digit PIN code.");
      return;
    }

    if (pinLoading) {
      setError("Please wait for PIN code verification to finish.");
      return;
    }

    if (form.openingTime >= form.closingTime) {
      setError("Closing time must be later than opening time.");
      return;
    }

    
const payload = {
  stationCode: form.stationCode.trim().toUpperCase(),
  name: form.name.trim(),

  address: {
    street: form.street.trim(),
    city: form.city.trim(),
    state: form.state,
    postalCode: form.postalCode.trim(),
    country: "India",
  },

  location: {
    latitude: Number(form.latitude),
    longitude: Number(form.longitude),
  },

  operatingHours: {
    openTime: form.openingTime,
    closeTime: form.closingTime,
    is24Hours: false,
  },
};


    try {
      setLoading(true);

      await api.post("/api/stations", payload);

      setSuccess("Charging station registered successfully!");

      setTimeout(() => {
        navigate("/admin/stations");
      }, 1000);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to register charging station."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">
            Register Charging Station
          </h3>

          <p className="text-muted mb-0">
            Add a new EV charging station to your network.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={() => navigate("/admin/stations")}
        >
          <i className="bi bi-arrow-left me-2"></i>
          Back
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">{error}</div>
      )}

      {success && (
        <div className="alert alert-success">{success}</div>
      )}

      <form onSubmit={handleSubmit}>
        {/* Station Information */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-4">
            <h5 className="fw-bold mb-3">
              <i className="bi bi-ev-front me-2 text-success"></i>
              Station Information
            </h5>

            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">
                  Station Name *
                </label>

                <input
                  type="text"
                  className="form-control"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Enter station name"
                  required
                  maxLength={100}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Station Code *
                </label>

                <input
                  type="text"
                  className="form-control"
                  name="stationCode"
                  value={form.stationCode}
                  onChange={handleChange}
                  placeholder="Example: EV-STA-001"
                  required
                  maxLength={20}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Address */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-4">
            <h5 className="fw-bold mb-3">
              <i className="bi bi-geo-alt me-2 text-success"></i>
              Station Address
            </h5>

            <div className="row g-3">
              <div className="col-12">
                <label className="form-label">
                  Street / Building / Landmark *
                </label>

                <input
                  type="text"
                  className="form-control"
                  name="street"
                  value={form.street}
                  onChange={handleChange}
                  placeholder="Enter complete street address"
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label">
                  PIN Code *
                </label>

                <input
                  type="text"
                  className="form-control"
                  name="postalCode"
                  value={form.postalCode}
                  onChange={handleChange}
                  placeholder="Enter 6-digit PIN"
                  maxLength={6}
                  inputMode="numeric"
                  autoComplete="postal-code"
                  required
                />

                {pinLoading && (
                  <small className="text-primary d-block mt-2">
                    <span className="spinner-border spinner-border-sm me-2"></span>
                    Looking up PIN code...
                  </small>
                )}

                {!pinLoading && pinMessage && (
                  <small
                    className={`d-block mt-2 ${
                      pinMessage.startsWith("Address found")
                        ? "text-success"
                        : "text-danger"
                    }`}
                  >
                    {pinMessage}
                  </small>
                )}
              </div>

              <div className="col-md-4">
                <label className="form-label">
                  City / District *
                </label>

                <input
                  type="text"
                  className="form-control"
                  name="city"
                  value={form.city}
                  onChange={handleChange}
                  placeholder="Automatically filled from PIN"
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label">
                  State *
                </label>

                <select
                  className="form-select"
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select State</option>

                  {indianStates.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-4">
                <label className="form-label">
                  Country
                </label>

                <input
                  type="text"
                  className="form-control"
                  value="India"
                  disabled
                />
              </div>
            </div>
          </div>
        </div>

        {/* Map */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-4">
            <h5 className="fw-bold mb-2">
              <i className="bi bi-pin-map me-2 text-success"></i>
              Pin Station Location
            </h5>

            <p className="text-muted">
              Click on the map to place the station marker.
              You can drag the marker to adjust its exact position.
            </p>

            <div
              className="rounded overflow-hidden border"
              style={{ height: "400px" }}
            >
              <MapContainer
                center={[20.5937, 78.9629]}
                zoom={5}
                style={{ height: "100%", width: "100%" }}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <LocationPicker
                  position={position}
                  setPosition={handleLocationChange}
                />
              </MapContainer>
            </div>

            <div className="row g-3 mt-2">
              <div className="col-md-6">
                <label className="form-label">
                  Latitude
                </label>

                <input
                  className="form-control"
                  value={form.latitude}
                  readOnly
                  placeholder="Select location on map"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Longitude
                </label>

                <input
                  className="form-control"
                  value={form.longitude}
                  readOnly
                  placeholder="Select location on map"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Operating Hours */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-4">
            <h5 className="fw-bold mb-3">
              <i className="bi bi-clock me-2 text-success"></i>
              Operating Hours
            </h5>

            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">
                  Opening Time *
                </label>

                <input
                  type="time"
                  className="form-control"
                  name="openingTime"
                  value={form.openingTime}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Closing Time *
                </label>

                <input
                  type="time"
                  className="form-control"
                  name="closingTime"
                  value={form.closingTime}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="d-flex justify-content-end gap-2 mb-4">
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => navigate("/admin/stations")}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="btn btn-success px-4"
            disabled={loading || pinLoading}
          >
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2"></span>
                Registering...
              </>
            ) : (
              <>
                <i className="bi bi-check-circle me-2"></i>
                Register Station
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default CreateStation;
