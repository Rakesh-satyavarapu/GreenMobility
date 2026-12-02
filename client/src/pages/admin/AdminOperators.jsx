
import { useEffect, useState } from "react";
import api from "../../utils/api";
import StaffEditModal from "../../components/admin/StaffEditModal";

function AdminOperators() {
  const [operators, setOperators] = useState([]);
  const [selectedOperator, setSelectedOperator] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const fetchOperators = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(
        "/api/admin/staff?role=STATION_OPERATOR"
      );

      const data = response.data.data || response.data.staff || [];
      setOperators(data);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load station operators."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOperators();
  }, []);

  const filteredOperators = operators.filter((operator) => {
    const searchText = search.toLowerCase();

    return (
      operator.name?.toLowerCase().includes(searchText) ||
      operator.email?.toLowerCase().includes(searchText) ||
      operator.phone?.includes(searchText)
    );
  });

  const getStatusBadge = (status) => {
    const statusClasses = {
      APPROVED: "bg-success",
      PENDING: "bg-warning text-dark",
      REJECTED: "bg-danger",
      SUSPENDED: "bg-secondary",
    };

    return (
      <span className={`badge ${statusClasses[status] || "bg-secondary"}`}>
        {status || "UNKNOWN"}
      </span>
    );
  };

  return (
    <div>
      {/* Page Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">Station Operators</h3>
          <p className="text-muted mb-0">
            View and manage registered station operators.
          </p>
        </div>

        <button
          className="btn btn-outline-success"
          onClick={fetchOperators}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1">Total Operators</p>
              <h3 className="fw-bold mb-0">{operators.length}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1">Approved</p>
              <h3 className="fw-bold text-success mb-0">
                {
                  operators.filter(
                    (item) => item.accountStatus === "APPROVED"
                  ).length
                }
              </h3>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1">Inactive</p>
              <h3 className="fw-bold text-secondary mb-0">
                {operators.filter((item) => !item.isActive).length}
              </h3>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Operator List */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="row align-items-center mb-3">
            <div className="col-md-6">
              <div className="input-group">
                <span className="input-group-text bg-white">
                  <i className="bi bi-search"></i>
                </span>

                <input
                  type="text"
                  className="form-control"
                  placeholder="Search by name, email or phone..."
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
              <p className="text-muted mt-2">Loading operators...</p>
            </div>
          ) : filteredOperators.length === 0 ? (
            <div className="text-center py-5">
              <i className="bi bi-people fs-1 text-muted"></i>
              <h5 className="mt-3">No operators found</h5>
              <p className="text-muted mb-0">
                No station operators match your search.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Operator</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Account Status</th>
                    <th>Active</th>
                    <th>Registered On</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredOperators.map((operator, index) => (
                    <tr key={operator._id}>
                      <td>{index + 1}</td>

                      <td>
                        <div className="fw-semibold">{operator.name}</div>
                        <small className="text-muted">
                          Station Operator
                        </small>
                      </td>

                      <td>{operator.email}</td>
                      <td>{operator.phone || "—"}</td>

                      <td>{getStatusBadge(operator.accountStatus)}</td>

                      <td>
                        {operator.isActive ? (
                          <span className="text-success">
                            <i className="bi bi-check-circle-fill me-1"></i>
                            Yes
                          </span>
                        ) : (
                          <span className="text-danger">
                            <i className="bi bi-x-circle-fill me-1"></i>
                            No
                          </span>
                        )}
                      </td>

                      <td>
                        {operator.createdAt
                          ? new Date(operator.createdAt).toLocaleDateString(
                              "en-IN"
                            )
                          : "—"}
                      </td>

                      <td>
                        <button
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => setSelectedOperator(operator)}
                        >
                          <i className="bi bi-pencil-square me-1"></i>
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Edit Operator Modal */}
      {selectedOperator && (
        <StaffEditModal
          staff={selectedOperator}
          onClose={() => setSelectedOperator(null)}
          onSaved={fetchOperators}
        />
      )}
    </div>
  );
}

export default AdminOperators;
