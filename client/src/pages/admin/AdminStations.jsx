
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

function AdminStations() {
  const navigate = useNavigate();

  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const fetchStations = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/stations");

      const data =
        response.data.data ||
        response.data.stations ||
        [];

      setStations(data);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load stations."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStations();
  }, []);

  const filteredStations = stations.filter((station) => {
    const searchText = search.toLowerCase();

    return (
      station.name?.toLowerCase().includes(searchText) ||
      station.stationCode?.toLowerCase().includes(searchText) ||
      station.address?.city?.toLowerCase().includes(searchText) ||
      station.address?.state?.toLowerCase().includes(searchText) ||
      station.address?.street?.toLowerCase().includes(searchText)
    );
  });

  const activeStations = stations.filter(
    (station) => station.isActive
  ).length;

  const inactiveStations = stations.length - activeStations;

  const getAddress = (address) => {
    if (!address) return "—";

    return [
      address.street,
      address.city,
      address.state,
      address.postalCode,
    ]
      .filter(Boolean)
      .join(", ") || "—";
  };

  return (
    <div>
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">Charging Stations</h3>
          <p className="text-muted mb-0">
            Manage charging stations and their assigned staff.
          </p>
        </div>

        <div className="d-flex gap-2">
          <button
            className="btn btn-outline-success"
            onClick={fetchStations}
            disabled={loading}
          >
            <i className="bi bi-arrow-clockwise me-2"></i>
            Refresh
          </button>

          <button
            className="btn btn-success"
            onClick={() => navigate("/admin/stations/create")}
          >
            <i className="bi bi-plus-lg me-2"></i>
            Add Station
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1">Total Stations</p>
              <h3 className="fw-bold mb-0">{stations.length}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1">Active Stations</p>
              <h3 className="fw-bold text-success mb-0">
                {activeStations}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1">Inactive Stations</p>
              <h3 className="fw-bold text-secondary mb-0">
                {inactiveStations}
              </h3>
            </div>
          </div>
        </div>
      </div>

      {/* Station Table */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="row mb-3">
            <div className="col-md-6">
              <div className="input-group">
                <span className="input-group-text bg-white">
                  <i className="bi bi-search"></i>
                </span>

                <input
                  type="text"
                  className="form-control"
                  placeholder="Search by station name, code or city..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="alert alert-danger">{error}</div>
          )}

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-success"></div>
              <p className="text-muted mt-2">Loading stations...</p>
            </div>
          ) : filteredStations.length === 0 ? (
            <div className="text-center py-5">
              <i className="bi bi-ev-front fs-1 text-muted"></i>
              <h5 className="mt-3">No stations found</h5>
              <p className="text-muted mb-0">
                No charging stations match your search.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Station</th>
                    <th>Station Code</th>
                    <th>Address</th>
                    <th>Status</th>
                    <th>Staff</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStations.map((station, index) => {
                    const staff = station.staff || {};

                    const operatorCount =
                      staff.operators?.length || 0;

                    const technicianCount =
                      staff.technicians?.length || 0;

                    const managerAssigned =
                      Boolean(staff.operationsManager);

                    return (
                      <tr key={station._id}>
                        <td>{index + 1}</td>

                        <td>
                          <div className="fw-semibold">
                            {station.name}
                          </div>
                        </td>

                        <td>
                          <span className="badge bg-light text-dark border">
                            {station.stationCode}
                          </span>
                        </td>

                        <td>{getAddress(station.address)}</td>

                        <td>
                          {station.isActive ? (
                            <span className="badge bg-success">
                              Active
                            </span>
                          ) : (
                            <span className="badge bg-secondary">
                              Inactive
                            </span>
                          )}
                        </td>

                        <td>
                          <small className="d-block">
                            Operators: {operatorCount}
                          </small>
                          <small className="d-block">
                            Technicians: {technicianCount}
                          </small>
                          <small className="d-block">
                            Manager: {managerAssigned ? "Assigned" : "Not assigned"}
                          </small>
                        </td>

                        <td>
                          <button
                            className="btn btn-sm btn-outline-primary"
                            onClick={() =>
                              navigate(`/admin/stations/${station._id}/edit`)
                            }
                          >
                            <i className="bi bi-pencil-square me-1"></i>
                            Manage
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminStations;
