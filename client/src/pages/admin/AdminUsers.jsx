
import { useEffect, useState } from "react";
import api from "../../utils/api";

const ROLES = [
  "ALL",
  "EV_OWNER",
  "STATION_OPERATOR",
  "MAINTENANCE_TECHNICIAN",
  "OPERATIONS_MANAGER",
  "ADMIN",
];

const STATUSES = ["ALL", "APPROVED", "PENDING", "REJECTED", "SUSPENDED"];

const statusColors = {
  APPROVED: "success",
  PENDING: "warning",
  REJECTED: "danger",
  SUSPENDED: "secondary",
};

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("ALL");
  const [accountStatus, setAccountStatus] = useState("ALL");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);

  const [selectedUser, setSelectedUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/admin/users", {
        params: {
          search,
          role,
          accountStatus,
          page,
          limit: 10,
        },
      });

      const data = response.data;

      setUsers(data.users || []);
      setTotalPages(data.totalPages || 1);
      setTotalUsers(data.totalUsers ?? data.total ?? 0);
    } catch (err) {
      console.error("Fetch users error:", err);
      setError(err.response?.data?.message || "Unable to load users.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [search, role, accountStatus, page]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };


const updateStatus = async (user, newStatus) => {
  const isApproving = newStatus === "APPROVED";

  const newIsActive = isApproving;

  const message = isApproving
    ? `Approve ${user.name}?\n\nAccount Status: APPROVED\nIs Active: true\n\nThis user will be able to access the platform.`
    : `Suspend ${user.name}?\n\nAccount Status: SUSPENDED\nIs Active: false\n\nThis user will no longer be able to access the platform.`;

  const confirmed = window.confirm(message);

  if (!confirmed) return;

  try {
    setActionLoading(true);

    await api.patch(`/api/admin/users/${user._id}/status`, {
      accountStatus: newStatus,
      isActive: newIsActive,
    });

    if (selectedUser?._id === user._id) {
      setSelectedUser((previous) => ({
        ...previous,
        accountStatus: newStatus,
        isActive: newIsActive,
      }));
    }

    await fetchUsers();
    alert(`User account ${newStatus.toLowerCase()} successfully.`);
  } catch (err) {
    alert(err.response?.data?.message || "Unable to update user status.");
  } finally {
    setActionLoading(false);
  }
};


  const viewUser = async (userId) => {
    try {
      const response = await api.get(`/api/admin/users/${userId}`);
      setSelectedUser(response.data.user || response.data.data || response.data);
    } catch (err) {
      alert(err.response?.data?.message || "Unable to load user details.");
    }
  };

  const getStatusBadge = (status) => (
    <span className={`badge text-bg-${statusColors[status] || "secondary"}`}>
      {status || "UNKNOWN"}
    </span>
  );

  const getRoleLabel = (value) =>
    value?.replaceAll("_", " ") || "—";

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">User Management</h3>
          <p className="text-muted mb-0">
            Manage EV owners, staff and account statuses.
          </p>
        </div>

        <button
          className="btn btn-outline-secondary"
          onClick={fetchUsers}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-4">
              <h6 className="text-muted mb-1">Total Matching Users</h6>
              <h3 className="fw-bold mb-0">{totalUsers}</h3>
            </div>
            <div className="col-md-4">
              <h6 className="text-muted mb-1">Current Page</h6>
              <h3 className="fw-bold mb-0">{page} / {totalPages}</h3>
            </div>
            <div className="col-md-4">
              <h6 className="text-muted mb-1">Users Displayed</h6>
              <h3 className="fw-bold mb-0">{users.length}</h3>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <form onSubmit={handleSearch}>
            <div className="row g-3">
              <div className="col-lg-5">
                <label className="form-label fw-semibold">Search Users</label>
                <div className="input-group">
                  <input
                    className="form-control"
                    placeholder="Name, email or phone..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                  <button className="btn btn-primary" type="submit">
                    <i className="bi bi-search me-1"></i> Search
                  </button>
                </div>
              </div>

              <div className="col-lg-3">
                <label className="form-label fw-semibold">Role</label>
                <select
                  className="form-select"
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value);
                    setPage(1);
                  }}
                >
                  {ROLES.map((item) => (
                    <option key={item} value={item}>
                      {getRoleLabel(item)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-lg-3">
                <label className="form-label fw-semibold">Account Status</label>
                <select
                  className="form-select"
                  value={accountStatus}
                  onChange={(e) => {
                    setAccountStatus(e.target.value);
                    setPage(1);
                  }}
                >
                  {STATUSES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-lg-1 d-flex align-items-end">
                <button
                  type="button"
                  className="btn btn-outline-secondary w-100"
                  onClick={() => {
                    setSearchInput("");
                    setSearch("");
                    setRole("ALL");
                    setAccountStatus("ALL");
                    setPage(1);
                  }}
                  title="Clear filters"
                >
                  <i className="bi bi-x-lg"></i>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card border-0 shadow-sm">
        <div className="card-body">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary"></div>
              <p className="text-muted mt-2">Loading users...</p>
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-5">
              <i className="bi bi-people fs-1 text-muted"></i>
              <h5 className="mt-3">No users found</h5>
              <p className="text-muted mb-0">
                Try changing your filters.
              </p>
            </div>
          ) : (
            <>
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>User</th>
                      <th>Phone</th>
                      <th>Role</th>
                      <th>Account Status</th>
                      <th>Active</th>
                      <th>Registered</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {users.map((user) => (
                      <tr key={user._id}>
                        <td>
                          <div className="fw-semibold">{user.name}</div>
                          <small className="text-muted">{user.email}</small>
                        </td>
                        <td>{user.phone || "—"}</td>
                        <td>
                          <span className="badge text-bg-light border">
                            {getRoleLabel(user.role)}
                          </span>
                        </td>
                        <td>{getStatusBadge(user.accountStatus)}</td>
                        <td>
                          {user.isActive ? (
                            <span className="text-success fw-semibold">Yes</span>
                          ) : (
                            <span className="text-danger fw-semibold">No</span>
                          )}
                        </td>
                        <td>{formatDate(user.createdAt)}</td>
                        <td>
                          <div className="d-flex gap-2">
                            <button
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => viewUser(user._id)}
                            >
                              Details
                            </button>

                            {user.role !== "ADMIN" && (
                              <>
                                {user.accountStatus !== "APPROVED" && (
                                  <button
                                    className="btn btn-sm btn-outline-success"
                                    disabled={actionLoading}
                                    onClick={() => updateStatus(user, "APPROVED")}
                                  >
                                    Approve
                                  </button>
                                )}

                                {user.accountStatus !== "SUSPENDED" && (
                                  <button
                                    className="btn btn-sm btn-outline-danger"
                                    disabled={actionLoading}
                                    onClick={() => updateStatus(user, "SUSPENDED")}
                                  >
                                    Suspend
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mt-3">
                <small className="text-muted">
                  Page {page} of {totalPages} · {totalUsers} users
                </small>

                <div className="d-flex gap-2">
                  <button
                    className="btn btn-outline-primary btn-sm"
                    disabled={page <= 1}
                    onClick={() => setPage((previous) => previous - 1)}
                  >
                    Previous
                  </button>
                  <button
                    className="btn btn-outline-primary btn-sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((previous) => previous + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {selectedUser && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ background: "rgba(0,0,0,0.5)" }}
          onClick={() => setSelectedUser(null)}
        >
          <div
            className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">User Details</h5>
                <button
                  className="btn-close"
                  onClick={() => setSelectedUser(null)}
                ></button>
              </div>

              <div className="modal-body">
                <div className="row g-3">
                  <div className="col-md-6">
                    <strong>Name</strong>
                    <p>{selectedUser.name || "—"}</p>
                  </div>
                  <div className="col-md-6">
                    <strong>Email</strong>
                    <p>{selectedUser.email || "—"}</p>
                  </div>
                  <div className="col-md-6">
                    <strong>Phone</strong>
                    <p>{selectedUser.phone || "—"}</p>
                  </div>
                  <div className="col-md-6">
                    <strong>Role</strong>
                    <p>{getRoleLabel(selectedUser.role)}</p>
                  </div>
                  <div className="col-md-6">
                    <strong>Account Status</strong>
                    <p>{getStatusBadge(selectedUser.accountStatus)}</p>
                  </div>
                  <div className="col-md-6">
                    <strong>Email Verified</strong>
                    <p>{selectedUser.isEmailVerified ? "Yes" : "No"}</p>
                  </div>
                  <div className="col-md-6">
                    <strong>Active</strong>
                    <p>{selectedUser.isActive ? "Yes" : "No"}</p>
                  </div>
                  <div className="col-md-6">
                    <strong>Registered</strong>
                    <p>{formatDate(selectedUser.createdAt)}</p>
                  </div>
                </div>

                {["MAINTENANCE_TECHNICIAN", "OPERATIONS_MANAGER"].includes(
                  selectedUser.role
                ) && (
                  <div className="mt-3 border-top pt-3">
                    <h6 className="fw-bold mb-3">Professional Details</h6>
                    <p>
                      <strong>Qualification:</strong>{" "}
                      {selectedUser.professionalDetails?.qualification || "—"}
                    </p>
                    <p>
                      <strong>Specialization:</strong>{" "}
                      {selectedUser.professionalDetails?.specialization || "—"}
                    </p>
                    <p>
                      <strong>Experience:</strong>{" "}
                      {selectedUser.professionalDetails?.experienceYears ?? 0} years
                    </p>
                    <p>
                      <strong>Address:</strong>{" "}
                      {selectedUser.professionalDetails?.address || "—"}
                    </p>
                    <p>
                      <strong>Certifications:</strong>{" "}
                      {selectedUser.professionalDetails?.certifications?.join(", ") || "—"}
                    </p>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={() => setSelectedUser(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminUsers;
