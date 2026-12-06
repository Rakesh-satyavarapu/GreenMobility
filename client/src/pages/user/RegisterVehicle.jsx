
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";
import "./css/VehiclePages.css";

function RegisterVehicle() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    vehicleName: "",
    registrationNumber: "",
    manufacturer: "",
    model: "",
    batteryCapacityKWh: "",
    connectorType: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    const batteryCapacity = Number(formData.batteryCapacityKWh);

    if (
      !Number.isFinite(batteryCapacity) ||
      batteryCapacity <= 0 ||
      batteryCapacity > 500
    ) {
      setError(
        "Battery capacity must be greater than 0 and at most 500 kWh."
      );
      return;
    }

    try {
      setLoading(true);

      const vehicleData = {
        ...formData,
        registrationNumber: formData.registrationNumber.trim().toUpperCase(),
        batteryCapacityKWh: batteryCapacity,
      };

      const response = await api.post(
        "/api/vehicles/addVehicle",
        vehicleData
      );

      setSuccess(
        response.data.message || "Vehicle registered successfully!"
      );

      setFormData({
        vehicleName: "",
        registrationNumber: "",
        manufacturer: "",
        model: "",
        batteryCapacityKWh: "",
        connectorType: "",
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to register vehicle. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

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
          >
            <i className="bi bi-arrow-left"></i>
          </button>

          <div>
            <h4 className="fw-bold mb-1">Register Your Vehicle</h4>
            <p className="vehicle-subtitle mb-0">
              Add your EV to manage charging bookings.
            </p>
          </div>
        </div>

        {/* Registration form */}
        <div className="vehicle-card">
          <div className="vehicle-card-body">

            {error && (
              <div className="alert alert-danger vehicle-alert py-2">
                <i className="bi bi-exclamation-circle me-2"></i>
                {error}
              </div>
            )}

            {success && (
              <div className="alert alert-success vehicle-alert py-2">
                <i className="bi bi-check-circle me-2"></i>
                {success}

                <div className="mt-2">
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    onClick={() => navigate("/user/vehicles")}
                  >
                    <i className="bi bi-car-front me-1"></i>
                    View My Vehicles
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="row g-3">

                <div className="col-md-6">
                  <label className="form-label">Vehicle Name</label>
                  <input
                    type="text"
                    name="vehicleName"
                    className="form-control"
                    placeholder="e.g. My Electric Car"
                    value={formData.vehicleName}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Registration Number</label>
                  <input
                    type="text"
                    name="registrationNumber"
                    className="form-control"
                    placeholder="e.g. TS09AB1234"
                    value={formData.registrationNumber}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Manufacturer</label>
                  <input
                    type="text"
                    name="manufacturer"
                    className="form-control"
                    placeholder="e.g. Tata"
                    value={formData.manufacturer}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Model</label>
                  <input
                    type="text"
                    name="model"
                    className="form-control"
                    placeholder="e.g. Nexon EV"
                    value={formData.model}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">
                    Battery Capacity (kWh)
                  </label>
                  <input
                    type="number"
                    name="batteryCapacityKWh"
                    className="form-control"
                    placeholder="e.g. 40.5"
                    min="0.1"
                    max="500"
                    step="0.1"
                    value={formData.batteryCapacityKWh}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Connector Type</label>
                  <select
                    name="connectorType"
                    className="form-select"
                    value={formData.connectorType}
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

              </div>

              {/* Buttons */}
              <div className="vehicle-form-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm px-3"
                  onClick={() => navigate("/user/vehicles")}
                >
                  <i className="bi bi-x-circle me-1"></i>
                  Cancel
                </button>

                <button
                  type="submit"
                  className="btn btn-success px-4 py-2"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>
                      Registering...
                    </>
                  ) : (
                    <>
                      Register Vehicle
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

export default RegisterVehicle;
