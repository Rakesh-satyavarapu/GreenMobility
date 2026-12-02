
import { useState } from "react";
import api from "../utils/api";

function VehicleForm() {
  const [formData, setFormData] = useState({
    vehicleName: "",
    registrationNumber: "",
    manufacturer: "",
    model: "",
    batteryCapacityKWh: "",
    connectorType: "CCS2",
  });

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/api/vehicles", {
        ...formData,
        batteryCapacityKWh: Number(formData.batteryCapacityKWh),
      });

      setMessage(response.data.message || "Vehicle registered successfully!");

      setFormData({
        vehicleName: "",
        registrationNumber: "",
        manufacturer: "",
        model: "",
        batteryCapacityKWh: "",
        connectorType: "CCS2",
      });
    } catch (err) {
  console.error("Vehicle Registration Error:", err);

  console.log("Status:", err.response?.status);
  console.log("Backend response:", err.response?.data);

  setError(
    err.response?.data?.message ||
    err.message ||
    "Unable to register vehicle."
  );
} finally {
  setLoading(false);
}
  };

  return (
    <div className="form-container">
      <h2>Register Your Vehicle</h2>

      <form onSubmit={handleSubmit}>
        <label>Vehicle Name</label>
        <input
          name="vehicleName"
          value={formData.vehicleName}
          onChange={handleChange}
          placeholder="e.g. My Electric Car"
          required
        />

        <label>Registration Number</label>
        <input
          name="registrationNumber"
          value={formData.registrationNumber}
          onChange={handleChange}
          placeholder="e.g. AP39AB1234"
          required
        />

        <label>Manufacturer</label>
        <input
          name="manufacturer"
          value={formData.manufacturer}
          onChange={handleChange}
          placeholder="e.g. Tata"
          required
        />

        <label>Model</label>
        <input
          name="model"
          value={formData.model}
          onChange={handleChange}
          placeholder="e.g. Nexon EV"
          required
        />

        <label>Battery Capacity (kWh)</label>
        <input
          type="number"
          name="batteryCapacityKWh"
          value={formData.batteryCapacityKWh}
          onChange={handleChange}
          min="0.1"
          step="0.1"
          required
        />

        <label>Connector Type</label>
        <select
          name="connectorType"
          value={formData.connectorType}
          onChange={handleChange}
        >
          <option value="CCS2">CCS2</option>
          <option value="TYPE2">Type 2</option>
          <option value="CHADEMO">CHAdeMO</option>
          <option value="GB_T">GB/T</option>
        </select>

        {error && <p className="error-message">{error}</p>}
        {message && <p className="success-message">{message}</p>}

        <button type="submit" disabled={loading}>
          {loading ? "Registering..." : "Register Vehicle"}
        </button>
      </form>
    </div>
  );
}

export default VehicleForm;
