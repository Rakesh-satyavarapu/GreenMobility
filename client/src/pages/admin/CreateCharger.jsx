
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

const initialForm = {
  chargerCode: "",
  stationId: "",
  connectorType: "",
  powerKW: "",
};

function CreateCharger() {
  const navigate = useNavigate();

  const [form, setForm] = useState(initialForm);
  const [stations, setStations] = useState([]);

  const [loadingStations, setLoadingStations] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch active stations
  const fetchStations = async () => {
    try {
      setLoadingStations(true);
      setError("");

      const response = await api.get("/api/stations");

      const data =
        response.data.stations ||
        response.data.data ||
        [];

      setStations(data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to load stations."
      );
    } finally {
      setLoadingStations(false);
    }
  };

  useEffect(() => {
    fetchStations();
  }, []);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Submit charger
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    const power = Number(form.powerKW);

    if (
      !form.chargerCode.trim() ||
      !form.stationId ||
      !form.connectorType ||
      !form.powerKW
    ) {
      setError("Please complete all required fields.");
      return;
    }

    if (!Number.isFinite(power) || power <= 0 || power > 1000) {
      setError("Power rating must be between 0 and 1000 kW.");
      return;
    }

    const payload = {
      chargerCode: form.chargerCode.trim().toUpperCase(),
      stationId: form.stationId,
      connectorType: form.connectorType,
      powerKW: power,
    };

    try {
      setSaving(true);

      await api.post("/api/chargers", payload);

      setSuccess("Charger registered successfully!");

      setForm(initialForm);

      setTimeout(() => {
        navigate("/admin/chargers");
      }, 1000);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to register charger."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">
            Register Charger
          </h3>

          <p className="text-muted mb-0">
            Add a new charging unit to an active station.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={() => navigate("/admin/chargers")}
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
        {/* Charger Information */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-4">
            <h5 className="fw-bold mb-3">
              <i className="bi bi-ev-station text-success me-2"></i>
              Charger Information
            </h5>

            <div className="row g-3">
              {/* Charger Code */}
              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Charger Code *
                </label>

                <input
                  type="text"
                  className="form-control"
                  name="chargerCode"
                  value={form.chargerCode}
                  onChange={handleChange}
                  placeholder="Example: CHG-001"
                  maxLength={20}
                  required
                />

                <small className="text-muted">
                  Enter a unique charger identification code.
                </small>
              </div>

              {/* Station */}
              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Select Station *
                </label>

                <select
                  className="form-select"
                  name="stationId"
                  value={form.stationId}
                  onChange={handleChange}
                  required
                  disabled={loadingStations || stations.length === 0}
                >
                  <option value="">
                    {loadingStations
                      ? "Loading stations..."
                      : "Select a station"}
                  </option>

                  {stations.map((station) => (
                    <option
                      key={station._id}
                      value={station._id}
                    >
                      {station.name} ({station.stationCode})
                      {station.address?.city
                        ? ` - ${station.address.city}`
                        : ""}
                    </option>
                  ))}
                </select>

                {!loadingStations && stations.length === 0 && (
                  <small className="text-danger">
                    No active stations available. Register a station first.
                  </small>
                )}
              </div>

              {/* Connector Type */}
              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Connector Type *
                </label>

                <select
                  className="form-select"
                  name="connectorType"
                  value={form.connectorType}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select connector type</option>
                  <option value="CCS2">CCS2</option>
                  <option value="TYPE2">Type 2</option>
                  <option value="CHADEMO">CHAdeMO</option>
                  <option value="GB_T">GB/T</option>
                </select>
              </div>

              {/* Power Rating */}
              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Power Rating (kW) *
                </label>

                <input
                  type="number"
                  className="form-control"
                  name="powerKW"
                  value={form.powerKW}
                  onChange={handleChange}
                  placeholder="Example: 60"
                  min="0.1"
                  max="1000"
                  step="0.1"
                  required
                />

                <small className="text-muted">
                  Enter the charger's maximum power output in kW.
                </small>
              </div>
            </div>
          </div>
        </div>

        {/* Initial Status */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-4">
            <h5 className="fw-bold mb-3">
              <i className="bi bi-info-circle text-success me-2"></i>
              Initial Charger Status
            </h5>

            <div className="d-flex align-items-center gap-3">
              <span className="badge bg-success fs-6">
                AVAILABLE
              </span>

              <span className="text-muted">
                New chargers are automatically registered as available.
              </span>
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div className="d-flex justify-content-end gap-2 mb-4">
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => navigate("/admin/chargers")}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="btn btn-success px-4"
            disabled={saving || loadingStations || stations.length === 0}
          >
            {saving ? (
              <>
                <span className="spinner-border spinner-border-sm me-2"></span>
                Registering...
              </>
            ) : (
              <>
                <i className="bi bi-check-circle me-2"></i>
                Register Charger
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default CreateCharger;
