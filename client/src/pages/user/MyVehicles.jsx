
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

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
    <div className="container-fluid py-4 px-3 px-md-4">

      {/* Page heading */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <h2 className="fw-bold">My Vehicles</h2>
          <p className="text-muted mb-0">
            View and manage your registered electric vehicles.
          </p>
        </div>

        <button
          className="btn btn-success"
          onClick={() => navigate("/user/vehicles/register")}
        >
          <i className="bi bi-plus-circle me-2"></i>
          Register Vehicle
        </button>
      </div>

      {/* Messages */}
      {error && (
        <div className="alert alert-danger">
          {error}
        </div>
      )}

      {message && (
        <div className="alert alert-success">
          {message}
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-success"></div>
          <p className="mt-2">Loading vehicles...</p>
        </div>
      ) : vehicles.length === 0 ? (

        /* Empty state */
        <div className="card border-0 shadow-sm text-center p-5">
          <i className="bi bi-car-front display-1 text-secondary"></i>

          <h4 className="mt-3">No Vehicles Registered</h4>

          <p className="text-muted">
            Register your electric vehicle to start booking
            charging slots.
          </p>

          <button
            className="btn btn-success mx-auto"
            onClick={() => navigate("/user/vehicles/register")}
          >
            Register Your First Vehicle
          </button>
        </div>

      ) : (

        /* Vehicle cards */
        <div className="row g-4">
          {vehicles.map((vehicle) => (
            <div className="col-12 col-md-6 col-xl-4" key={vehicle._id}>
              <div className="card h-100 shadow-sm border-0">

                <div className="card-body p-4">

                  <div className="d-flex justify-content-between align-items-start mb-3">
                    <div>
                      <i className="bi bi-car-front-fill fs-1 text-success"></i>
                    </div>

                    <span className="badge bg-success">
                      Registered
                    </span>
                  </div>

                  <h5 className="fw-bold">
                    {vehicle.vehicleName}
                  </h5>

                  <p className="text-muted mb-3">
                    {vehicle.manufacturer} {vehicle.model}
                  </p>

                  <hr />

                  <div className="mb-2">
                    <small className="text-muted">
                      Registration Number
                    </small>
                    <div className="fw-semibold">
                      {vehicle.registrationNumber}
                    </div>
                  </div>

                  <div className="mb-2">
                    <small className="text-muted">
                      Battery Capacity
                    </small>
                    <div className="fw-semibold">
                      {vehicle.batteryCapacityKWh} kWh
                    </div>
                  </div>

                  <div className="mb-3">
                    <small className="text-muted">
                      Connector Type
                    </small>
                    <div className="fw-semibold">
                      {vehicle.connectorType}
                    </div>
                  </div>

                  <button
                    className="btn btn-outline-danger w-100"
                    onClick={() => handleDelete(vehicle._id)}
                    disabled={deletingId === vehicle._id}
                  >
                    {deletingId === vehicle._id ? (
                      "Deleting..."
                    ) : (
                      <>
                        <i className="bi bi-trash me-2"></i>
                        Delete Vehicle
                      </>
                    )}
                  </button>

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
