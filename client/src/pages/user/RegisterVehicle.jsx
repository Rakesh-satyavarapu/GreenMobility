
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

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

    if (!Number.isFinite(batteryCapacity) ||
        batteryCapacity <= 0 ||
        batteryCapacity > 500) {
      setError("Battery capacity must be greater than 0 and at most 500 kWh.");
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

      setSuccess(response.data.message || "Vehicle registered successfully!");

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
    <div className="container py-4">
      <div className="row justify-content-center">
        <div className="col-lg-8 col-xl-7">

          <div className="d-flex align-items-center mb-4">
            <button
              className="btn btn-outline-secondary me-3"
              onClick={() => navigate("/user/vehicles")}
            >
              <i className="bi bi-arrow-left"></i>
            </button>

            <div>
              <h3 className="fw-bold mb-1">Register Your Vehicle</h3>
              <p className="text-muted mb-0">
                Add your EV to manage charging bookings.
              </p>
            </div>
          </div>

          <div className="card border-0 shadow-sm">
            <div className="card-body p-4">

              {error && (
                <div className="alert alert-danger">{error}</div>
              )}

              {success && (
                <div className="alert alert-success">
                  {success}
                  <div className="mt-2">
                    <button
                      className="btn btn-success btn-sm"
                      onClick={() => navigate("/user/vehicles")}
                    >
                      View My Vehicles
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="row">

                  <div className="col-md-6 mb-3">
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

                  <div className="col-md-6 mb-3">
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

                  <div className="col-md-6 mb-3">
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

                  <div className="col-md-6 mb-3">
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

                  <div className="col-md-6 mb-3">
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

                  <div className="col-md-6 mb-3">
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

                <div className="d-flex justify-content-end gap-2 mt-3">
                  <button
                    type="button"
                    className="btn btn-light"
                    onClick={() => navigate("/user/vehicles")}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="btn btn-success px-4"
                    disabled={loading}
                  >
                    {loading ? "Registering..." : "Register Vehicle"}
                  </button>
                </div>
              </form>

            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

export default RegisterVehicle;
