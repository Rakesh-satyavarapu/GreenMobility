
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../utils/api";
import "./css/VehiclePages.css";

function EditVehicle() {
  const navigate = useNavigate();
  const { vehicleId } = useParams();

  const [formData, setFormData] = useState({
    vehicleName: "",
    registrationNumber: "",
    manufacturer: "",
    model: "",
    batteryCapacityKWh: "",
    connectorType: "",
  });

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Fetch vehicle details
  useEffect(() => {
    const fetchVehicle = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/api/vehicles/my-vehicles");

        const vehicles = response.data.vehicles || [];

        const selectedVehicle = vehicles.find(
          (vehicle) => vehicle._id === vehicleId
        );

        if (!selectedVehicle) {
          setError("Vehicle not found.");
          return;
        }

        setFormData({
          vehicleName: selectedVehicle.vehicleName || "",
          registrationNumber: selectedVehicle.registrationNumber || "",
          manufacturer: selectedVehicle.manufacturer || "",
          model: selectedVehicle.model || "",
          batteryCapacityKWh:
            selectedVehicle.batteryCapacityKWh ?? "",
          connectorType: selectedVehicle.connectorType || "",
        });
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "Unable to load vehicle details."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchVehicle();
  }, [vehicleId]);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  };

  // Update vehicle
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setUpdating(true);
      setError("");
      setMessage("");

      const response = await api.put(
        `/api/vehicles/${vehicleId}`,
        {
          ...formData,
          batteryCapacityKWh: Number(formData.batteryCapacityKWh),
        }
      );

      setMessage(
        response.data.message || "Vehicle updated successfully."
      );

      setTimeout(() => {
        navigate("/user/vehicles");
      }, 1000);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to update vehicle."
      );
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="vehicle-page">
        <div className="text-center py-5 vehicle-loading">
          <div className="spinner-border spinner-border-sm text-success"></div>
          <p className="mt-2 mb-0">Loading vehicle details...</p>
        </div>
      </div>
    );
  }

  if (error && !formData.vehicleName) {
    return (
      <div className="vehicle-page">
        <div className="vehicle-form-card">
          <div className="alert alert-danger vehicle-alert">
            <i className="bi bi-exclamation-circle me-2"></i>
            {error}
          </div>

          <button
            className="btn btn-outline-secondary btn-sm"
            onClick={() => navigate("/user/vehicles")}
          >
            <i className="bi bi-arrow-left me-2"></i>
            Back to My Vehicles
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="vehicle-page">
      <div className="vehicle-form-card">

        {/* Page heading */}
        <div className="vehicle-form-header">
          <button
            type="button"
            className="btn btn-outline-secondary vehicle-back-btn"
            onClick={() => navigate("/user/vehicles")}
            title="Back to My Vehicles"
            disabled={updating}
          >
            <i className="bi bi-arrow-left"></i>
          </button>

          <div>
            <h4 className="fw-bold mb-1">Edit Vehicle</h4>
            <p className="vehicle-subtitle mb-0">
              Update your registered electric vehicle details.
            </p>
          </div>
        </div>

        <div className="vehicle-card">
          <div className="vehicle-card-body">

            {error && (
              <div className="alert alert-danger vehicle-alert py-2">
                <i className="bi bi-exclamation-circle me-2"></i>
                {error}
              </div>
            )}

            {message && (
              <div className="alert alert-success vehicle-alert py-2">
                <i className="bi bi-check-circle me-2"></i>
                {message}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="row g-3">

                {/* Vehicle Name */}
                <div className="col-12 col-md-6">
                  <label className="form-label">Vehicle Name</label>
                  <input
                    type="text"
                    className="form-control"
                    name="vehicleName"
                    value={formData.vehicleName}
                    onChange={handleChange}
                    required
                    minLength="2"
                    maxLength="50"
                  />
                </div>

                {/* Manufacturer */}
                <div className="col-12 col-md-6">
                  <label className="form-label">Manufacturer</label>
                  <input
                    type="text"
                    className="form-control"
                    name="manufacturer"
                    value={formData.manufacturer}
                    onChange={handleChange}
                    required
                    minLength="2"
                    maxLength="50"
                  />
                </div>

                {/* Model */}
                <div className="col-12 col-md-6">
                  <label className="form-label">Model</label>
                  <input
                    type="text"
                    className="form-control"
                    name="model"
                    value={formData.model}
                    onChange={handleChange}
                    required
                    maxLength="50"
                  />
                </div>

                {/* Registration Number */}
                <div className="col-12 col-md-6">
                  <label className="form-label">Registration Number</label>
                  <input
                    type="text"
                    className="form-control"
                    name="registrationNumber"
                    value={formData.registrationNumber}
                    onChange={handleChange}
                    required
                    minLength="3"
                    maxLength="20"
                  />
                </div>

                {/* Battery Capacity */}
                <div className="col-12 col-md-6">
                  <label className="form-label">
                    Battery Capacity (kWh)
                  </label>
                  <input
                    type="number"
                    className="form-control"
                    name="batteryCapacityKWh"
                    value={formData.batteryCapacityKWh}
                    onChange={handleChange}
                    min="0.01"
                    max="500"
                    step="any"
                    required
                  />
                </div>

                {/* Connector Type */}
                <div className="col-12 col-md-6">
                  <label className="form-label">Connector Type</label>
                  <select
                    className="form-select"
                    name="connectorType"
                    value={formData.connectorType}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select Connector Type</option>
                    <option value="CCS2">CCS2</option>
                    <option value="TYPE2">TYPE2</option>
                    <option value="CHADEMO">CHADEMO</option>
                    <option value="GB_T">GB_T</option>
                  </select>
                </div>

              </div>

              <hr className="vehicle-divider my-4" />

              {/* Buttons */}
              <div className="vehicle-form-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm px-3"
                  onClick={() => navigate("/user/vehicles")}
                  disabled={updating}
                >
                  <i className="bi bi-x-circle me-1"></i>
                  Cancel
                </button>

                <button
                  type="submit"
                  className="btn btn-success px-4 py-2"
                  disabled={updating}
                >
                  {updating ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>
                      Updating...
                    </>
                  ) : (
                    <>
                      Save Changes
                      <i className="bi bi-arrow-right ms-2"></i>
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default EditVehicle;
