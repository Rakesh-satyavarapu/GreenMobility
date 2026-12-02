
import { useEffect, useState } from "react";
import api from "../../utils/api";
import StaffEditModal from "../../components/admin/StaffEditModal";

function AdminManagers() {
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedManager, setSelectedManager] = useState(null);

  const fetchManagers = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(
        "/api/admin/staff?role=OPERATIONS_MANAGER"
      );

      const data = response.data.data || response.data.staff || [];
      setManagers(data);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load operations managers."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchManagers();
  }, []);

  const filteredManagers = managers.filter((manager) => {
    const searchText = search.toLowerCase();
    const details = manager.professionalDetails || {};

    return (
      manager.name?.toLowerCase().includes(searchText) ||
      manager.email?.toLowerCase().includes(searchText) ||
      manager.phone?.includes(searchText) ||
      details.qualification?.toLowerCase().includes(searchText) ||
      details.specialization?.toLowerCase().includes(searchText)
    );
  });

  const getStatusBadge = (status) => {
    const classes = {
      APPROVED: "bg-success",
      PENDING: "bg-warning text-dark",
      REJECTED: "bg-danger",
      SUSPENDED: "bg-secondary",
    };

    return (
      <span className={`badge ${classes[status] || "bg-secondary"}`}>
        {status || "UNKNOWN"}
      </span>
    );
  };

  return (
    <div>
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">Operations Managers</h3>
          <p className="text-muted mb-0">
            View and manage operations manager profiles.
          </p>
        </div>

        <button
          className="btn btn-outline-success"
          onClick={fetchManagers}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1">Total Managers</p>
              <h3 className="fw-bold mb-0">{managers.length}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1">Approved</p>
              <h3 className="fw-bold text-success mb-0">
                {managers.filter(
                  (item) => item.accountStatus === "APPROVED"
                ).length}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1">Inactive</p>
              <h3 className="fw-bold text-secondary mb-0">
                {managers.filter((item) => !item.isActive).length}
              </h3>
            </div>
          </div>
        </div>
      </div>

      {/* Manager List */}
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
                  placeholder="Search by name, email, qualification..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
          </div>

          {error && <div className="alert alert-danger">{error}</div>}

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-success"></div>
              <p className="text-muted mt-2">Loading managers...</p>
            </div>
          ) : filteredManagers.length === 0 ? (
            <div className="text-center py-5">
              <i className="bi bi-person-badge fs-1 text-muted"></i>
              <h5 className="mt-3">No managers found</h5>
              <p className="text-muted mb-0">
                No operations managers match your search.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Manager</th>
                    <th>Contact</th>
                    <th>Qualification</th>
                    <th>Specialization</th>
                    <th>Experience</th>
                    <th>Status</th>
                    <th>Active</th>
                    <th>Details</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredManagers.map((manager, index) => {
                    const details = manager.professionalDetails || {};

                    return (
                      <tr key={manager._id}>
                        <td>{index + 1}</td>

                        <td>
                          <div className="fw-semibold">{manager.name}</div>
                          <small className="text-muted">
                            {manager.email}
                          </small>
                        </td>

                        <td>{manager.phone || "—"}</td>
                        <td>{details.qualification || "—"}</td>
                        <td>{details.specialization || "—"}</td>
                        <td>{details.experienceYears ?? 0} years</td>

                        <td>{getStatusBadge(manager.accountStatus)}</td>

                        <td>
                          {manager.isActive ? (
                            <span className="text-success">Yes</span>
                          ) : (
                            <span className="text-danger">No</span>
                          )}
                        </td>

                        {/* View Details */}
                        <td>
                          <button
                            className="btn btn-sm btn-outline-primary"
                            data-bs-toggle="modal"
                            data-bs-target={`#manager-${manager._id}`}
                          >
                            View
                          </button>

                          <div
                            className="modal fade"
                            id={`manager-${manager._id}`}
                            tabIndex="-1"
                            aria-hidden="true"
                          >
                            <div className="modal-dialog modal-dialog-centered">
                              <div className="modal-content">
                                <div className="modal-header">
                                  <h5 className="modal-title">
                                    Operations Manager Details
                                  </h5>

                                  <button
                                    type="button"
                                    className="btn-close"
                                    data-bs-dismiss="modal"
                                  ></button>
                                </div>

                                <div className="modal-body">
                                  <h6 className="fw-bold">{manager.name}</h6>
                                  <p className="text-muted">{manager.email}</p>

                                  <hr />

                                  <p>
                                    <strong>Phone:</strong>{" "}
                                    {manager.phone || "—"}
                                  </p>

                                  <p>
                                    <strong>Qualification:</strong>{" "}
                                    {details.qualification || "—"}
                                  </p>

                                  <p>
                                    <strong>Specialization:</strong>{" "}
                                    {details.specialization || "—"}
                                  </p>

                                  <p>
                                    <strong>Experience:</strong>{" "}
                                    {details.experienceYears ?? 0} years
                                  </p>

                                  <p>
                                    <strong>Address:</strong>{" "}
                                    {details.address || "—"}
                                  </p>

                                  <p>
                                    <strong>Certifications:</strong>
                                  </p>

                                  {details.certifications?.length > 0 ? (
                                    <ul>
                                      {details.certifications.map(
                                        (certification, certIndex) => (
                                          <li key={certIndex}>
                                            {certification}
                                          </li>
                                        )
                                      )}
                                    </ul>
                                  ) : (
                                    <p className="text-muted">
                                      No certifications provided.
                                    </p>
                                  )}
                                </div>

                                <div className="modal-footer">
                                  <button
                                    className="btn btn-secondary"
                                    data-bs-dismiss="modal"
                                  >
                                    Close
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Edit Manager */}
                        <td>
                          <button
                            className="btn btn-sm btn-outline-success"
                            onClick={() => setSelectedManager(manager)}
                          >
                            <i className="bi bi-pencil-square me-1"></i>
                            Edit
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

      {/* Reusable Staff Edit Modal */}
      {selectedManager && (
        <StaffEditModal
          staff={selectedManager}
          onClose={() => setSelectedManager(null)}
          onSaved={fetchManagers}
        />
      )}
    </div>
  );
}

export default AdminManagers;
