
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../utils/api";

function EditCharger() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [stations, setStations] = useState([]);
  const [form, setForm] = useState({
    chargerCode: "",
    stationId: "",
    connectorType: "",
    powerKW: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        setLoading(true);
        setError("");

        const [chargerResponse, stationResponse] = await Promise.all([
          api.get(`/api/chargers/${id}`),
          api.get("/api/stations"),
        ]);

        const charger =
          chargerResponse.data.charger ||
          chargerResponse.data.data;

        const stationList =
          stationResponse.data.stations ||
          stationResponse.data.data ||
          [];

        if (!charger) {
          throw new Error("Charger details not found.");
        }

        setStations(stationList);

        setForm({
          chargerCode: charger.chargerCode || "",
          stationId:
            typeof charger.stationId === "object"
              ? charger.stationId?._id || ""
              : charger.stationId || "",
          connectorType: charger.connectorType || "",
          powerKW: charger.powerKW ?? "",
        });
      } catch (err) {
        setError(
          err.response?.data?.message ||
          err.message ||
          "Failed to load charger details."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [id]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const code = form.chargerCode.trim().toUpperCase();
    const power = Number(form.powerKW);

    if (!code || !form.stationId || !form.connectorType || !form.powerKW) {
      setError("Please fill in all fields.");
      return;
    }

    if (code.length < 2 || code.length > 30) {
      setError("Charger code must contain 2 to 30 characters.");
      return;
    }

    if (!Number.isFinite(power) || power <= 0 || power > 1000) {
      setError("Power must be greater than 0 and at most 1000 kW.");
      return;
    }

    try {
      setSaving(true);

      await api.put(`/api/chargers/${id}`, {
        chargerCode: code,
        stationId: form.stationId,
        connectorType: form.connectorType,
        powerKW: power,
      });

      setSuccess("Charger updated successfully.");

      setTimeout(() => {
        navigate("/admin/chargers");
      }, 1000);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to update charger."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-success" />
        <p className="mt-2">Loading charger details...</p>
      </div>
    );
  }

  return (
    <div className="container-fluid">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">Edit Charger</h3>
          <p className="text-muted mb-0">
            Update charger information.
          </p>
        </div>

        <button
          className="btn btn-outline-secondary"
          onClick={() => navigate("/admin/chargers")}
        >
          <i className="bi bi-arrow-left me-2" />
          Back
        </button>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-body p-4">
          {error && (
            <div className="alert alert-danger">{error}</div>
          )}

          {success && (
            <div className="alert alert-success">{success}</div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Charger Code
                </label>
                <input
                  type="text"
                  className="form-control"
                  name="chargerCode"
                  value={form.chargerCode}
                  onChange={handleChange}
                  maxLength={30}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Charging Station
                </label>
                <select
                  className="form-select"
                  name="stationId"
                  value={form.stationId}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select station</option>
                  {stations.map((station) => (
                    <option key={station._id} value={station._id}>
                      {station.name} ({station.stationCode})
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Connector Type
                </label>
                <select
                  className="form-select"
                  name="connectorType"
                  value={form.connectorType}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select connector</option>
                  <option value="CCS2">CCS2</option>
                  <option value="TYPE2">Type 2</option>
                  <option value="CHADEMO">CHAdeMO</option>
                  <option value="GB_T">GB/T</option>
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Power (kW)
                </label>
                <input
                  type="number"
                  className="form-control"
                  name="powerKW"
                  value={form.powerKW}
                  onChange={handleChange}
                  min="0.1"
                  max="1000"
                  step="0.1"
                  required
                />
              </div>
            </div>

            <div className="d-flex gap-2 mt-4">
              <button
                type="submit"
                className="btn btn-success"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" />
                    Saving...
                  </>
                ) : (
                  <>
                    <i className="bi bi-check-circle me-2" />
                    Save Changes
                  </>
                )}
              </button>

              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => navigate("/admin/chargers")}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default EditCharger;
