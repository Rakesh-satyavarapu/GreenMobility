
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";
import "./css/VehiclePages.css";

function MyVehicles() {
  const navigate = useNavigate();

  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  // Fetch logged-in user's vehicles
  const fetchVehicles = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/vehicles/my-vehicles");

      setVehicles(response.data.vehicles || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load your vehicles."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVehicles();
  }, []);

  // Edit vehicle
  const handleEdit = (vehicleId) => {
    navigate(`/user/vehicles/edit/${vehicleId}`);
  };

  // Delete vehicle
  const handleDelete = async (vehicleId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this vehicle?"
    );

    if (!confirmed) return;

    try {
      setDeletingId(vehicleId);
      setError("");
      setMessage("");

      const response = await api.delete(
        `/api/vehicles/${vehicleId}`
      );

      setVehicles((previousVehicles) =>
        previousVehicles.filter(
          (vehicle) => vehicle._id !== vehicleId
        )
      );

      setMessage(
        response.data.message || "Vehicle deleted successfully."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to delete vehicle."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="vehicle-page">

      {/* Page heading */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <h4 className="fw-bold mb-1">My Vehicles</h4>
          <p className="vehicle-subtitle mb-0">
            View and manage your registered electric vehicles.
          </p>
        </div>

        <button
          className="btn btn-success px-4 py-2"
          onClick={() => navigate("/user/vehicles/register")}
        >
          Register Vehicle
          <i className="bi bi-arrow-right ms-2"></i>
        </button>
      </div>

      {/* Messages */}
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

      {/* Loading */}
      {loading ? (
        <div className="text-center py-5 vehicle-loading">
          <div className="spinner-border spinner-border-sm text-success"></div>
          <p className="mt-2 mb-0">Loading vehicles...</p>
        </div>
      ) : vehicles.length === 0 ? (

        /* Empty state */
        <div className="vehicle-card text-center p-4 p-md-5">
          <i className="bi bi-car-front vehicle-empty-icon"></i>

          <h5 className="fw-bold mt-3 mb-2">
            No Vehicles Registered
          </h5>

          <p className="vehicle-subtitle mb-3">
            Register your electric vehicle to start booking
            charging slots.
          </p>

          <button
           className="btn btn-success mx-auto px-4 py-2"
            onClick={() => navigate("/user/vehicles/register")}
          >
            <i className="bi bi-plus-circle me-2"></i>
            Register Your First Vehicle
          </button>
        </div>

      ) : (

        /* Vehicle cards */
        <div className="row g-3">
          {vehicles.map((vehicle) => (
            <div
              className="col-12 col-md-6 col-xl-4"
              key={vehicle._id}
            >
              <div className="vehicle-card h-100">

                <div className="vehicle-card-body">

                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <div className="vehicle-icon">
                      <i className="bi bi-car-front-fill"></i>
                    </div>

                    <span className="vehicle-badge">
                      <i className="bi bi-check-circle-fill me-1"></i>
                      Registered
                    </span>
                  </div>

                  <h6 className="fw-bold mb-1">
                    {vehicle.vehicleName}
                  </h6>

                  <p className="vehicle-subtitle mb-3">
                    {vehicle.manufacturer} {vehicle.model}
                  </p>

                  <hr className="vehicle-divider my-3" />

                  <div className="mb-3">
                    <span className="vehicle-label">
                      Registration Number
                    </span>
                    <div className="vehicle-value">
                      {vehicle.registrationNumber}
                    </div>
                  </div>

                  <div className="mb-3">
                    <span className="vehicle-label">
                      Battery Capacity
                    </span>
                    <div className="vehicle-value">
                      {vehicle.batteryCapacityKWh} kWh
                    </div>
                  </div>

                  <div className="mb-3">
                    <span className="vehicle-label">
                      Connector Type
                    </span>
                    <div className="vehicle-value">
                      {vehicle.connectorType}
                    </div>
                  </div>

                  <hr className="vehicle-divider my-3" />

                  {/* Edit and Delete buttons */}
                  <div className="d-flex gap-2 justify-content-end">
                    <button
                      className="btn btn-outline-primary btn-sm vehicle-action-btn"
                      onClick={() => handleEdit(vehicle._id)}
                      title="Edit Vehicle"
                      aria-label="Edit Vehicle"
                    >
                      <i className="bi bi-pencil-square me-1"></i>
                      Edit
                    </button>

                    <button
                      className="btn btn-outline-danger btn-sm vehicle-action-btn"
                      onClick={() => handleDelete(vehicle._id)}
                      disabled={deletingId === vehicle._id}
                      title="Delete Vehicle"
                      aria-label="Delete Vehicle"
                    >
                      {deletingId === vehicle._id ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-1"></span>
                          Deleting
                        </>
                      ) : (
                        <>
                          <i className="bi bi-trash me-1"></i>
                          Delete
                        </>
                      )}
                    </button>
                  </div>

                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default MyVehicles;
