
import { useEffect, useState } from "react";
import api from "../../utils/api";

function AdminPendingStaff() {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState("");
  const [message, setMessage] = useState("");

  const fetchPendingStaff = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/admin/staff/pending");

      setStaff(response.data.staff || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to load pending staff applications"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingStaff();
  }, []);

  const handleAction = async (id, action) => {
    const actionText = action === "approve" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${actionText} this staff application?`
    );

    if (!confirmed) return;

    try {
      setActionLoading(`${id}-${action}`);
      setMessage("");
      setError("");

      await api.patch(`/api/admin/staff/${id}/${action}`);

      setMessage(
        `Staff application ${action === "approve" ? "approved" : "rejected"} successfully`
      );

      // Remove processed application from pending list
      setStaff((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setError(
        err.response?.data?.message ||
        `Failed to ${actionText} staff application`
      );
    } finally {
      setActionLoading("");
    }
  };

  const getRoleLabel = (role) => {
    const labels = {
      STATION_OPERATOR: "Station Operator",
      MAINTENANCE_TECHNICIAN: "Maintenance Technician",
      OPERATIONS_MANAGER: "Operations Manager",
    };

    return labels[role] || role;
  };

  const formatDate = (date) => {
    if (!date) return "Not available";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const renderProfessionalDetails = (details) => {
    if (!details) return null;

    return (
      <div className="bg-light rounded p-3 mt-3">
        <h6 className="fw-bold mb-3">
          <i className="bi bi-briefcase me-2"></i>
          Professional Details
        </h6>

        <div className="row g-3">
          <div className="col-md-6">
            <small className="text-muted">Qualification</small>
            <div className="fw-semibold">
              {details.qualification || "Not provided"}
            </div>
          </div>

          <div className="col-md-6">
            <small className="text-muted">Specialization</small>
            <div className="fw-semibold">
              {details.specialization || "Not provided"}
            </div>
          </div>

          <div className="col-md-6">
            <small className="text-muted">Experience</small>
            <div className="fw-semibold">
              {details.experienceYears ?? 0} years
            </div>
          </div>

          <div className="col-md-6">
            <small className="text-muted">Address</small>
            <div className="fw-semibold">
              {details.address || "Not provided"}
            </div>
          </div>

          <div className="col-12">
            <small className="text-muted">Certifications</small>
            <div className="fw-semibold">
              {details.certifications?.length > 0
                ? details.certifications.join(", ")
                : "No certifications provided"}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const groupedStaff = [
    {
      role: "STATION_OPERATOR",
      title: "Station Operators",
      icon: "bi-person-workspace",
      members: staff.filter(
        (item) => item.role === "STATION_OPERATOR"
      ),
    },
    {
      role: "MAINTENANCE_TECHNICIAN",
      title: "Maintenance Technicians",
      icon: "bi-tools",
      members: staff.filter(
        (item) => item.role === "MAINTENANCE_TECHNICIAN"
      ),
    },
    {
      role: "OPERATIONS_MANAGER",
      title: "Operations Managers",
      icon: "bi-person-gear",
      members: staff.filter(
        (item) => item.role === "OPERATIONS_MANAGER"
      ),
    },
  ];

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center py-5">
        <div className="spinner-border text-success" role="status"></div>
        <span className="ms-3">Loading applications...</span>
      </div>
    );
  }

  return (
    <div>
      {/* Page Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">Pending Staff Approvals</h3>
          <p className="text-muted mb-0">
            Review and manage staff registration applications.
          </p>
        </div>

        <button
          className="btn btn-outline-success"
          onClick={fetchPendingStaff}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {/* Messages */}
      {message && (
        <div className="alert alert-success alert-dismissible fade show">
          {message}
          <button
            type="button"
            className="btn-close"
            onClick={() => setMessage("")}
          ></button>
        </div>
      )}

      {error && (
        <div className="alert alert-danger alert-dismissible fade show">
          {error}
          <button
            type="button"
            className="btn-close"
            onClick={() => setError("")}
          ></button>
        </div>
      )}

      {/* Summary */}
      <div className="row g-3 mb-4">
        {groupedStaff.map((group) => (
          <div className="col-md-4" key={group.role}>
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body d-flex align-items-center">
                <div className="rounded-circle bg-success-subtle text-success p-3 me-3">
                  <i className={`bi ${group.icon} fs-4`}></i>
                </div>

                <div>
                  <h4 className="fw-bold mb-0">
                    {group.members.length}
                  </h4>
                  <small className="text-muted">{group.title}</small>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* No applications */}
      {staff.length === 0 && !error && (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center py-5">
            <i className="bi bi-check-circle text-success display-4"></i>
            <h5 className="fw-bold mt-3">All Caught Up!</h5>
            <p className="text-muted mb-0">
              There are no pending staff applications.
            </p>
          </div>
        </div>
      )}

      {/* Staff Groups */}
      {groupedStaff.map((group) => (
        group.members.length > 0 && (
          <div className="mb-5" key={group.role}>
            <h5 className="fw-bold mb-3">
              <i className={`bi ${group.icon} text-success me-2`}></i>
              {group.title}
              <span className="badge bg-secondary ms-2">
                {group.members.length}
              </span>
            </h5>

            <div className="row g-4">
              {group.members.map((member) => (
                <div className="col-12" key={member._id}>
                  <div className="card border-0 shadow-sm">
                    <div className="card-body p-4">
                      {/* Basic Details */}
                      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
                        <div>
                          <h5 className="fw-bold mb-1">
                            {member.name}
                          </h5>

                          <span className="badge bg-success-subtle text-success">
                            {getRoleLabel(member.role)}
                          </span>

                          <div className="text-muted mt-3">
                            <div className="mb-2">
                              <i className="bi bi-envelope me-2"></i>
                              {member.email}
                            </div>

                            <div className="mb-2">
                              <i className="bi bi-telephone me-2"></i>
                              {member.phone || "Phone not provided"}
                            </div>

                            <div>
                              <i className="bi bi-calendar me-2"></i>
                              Registered: {formatDate(member.createdAt)}
                            </div>
                          </div>
                        </div>

                        <span className="badge bg-warning text-dark">
                          <i className="bi bi-clock me-1"></i>
                          Pending
                        </span>
                      </div>

                      {/* Professional Details */}
                      {member.role !== "STATION_OPERATOR" && (
                        member.professionalDetails ? (
                            renderProfessionalDetails(member.professionalDetails)
                        ) : (
                            <div className="alert alert-warning mt-3 mb-0">
                            Professional details are missing. Review this application carefully.
                            </div>
                        )
                        )}

                      {/* Actions */}
                      <div className="d-flex justify-content-end gap-2 mt-4">
                        <button
                          className="btn btn-outline-danger"
                          disabled={actionLoading !== ""}
                          onClick={() =>
                            handleAction(member._id, "reject")
                          }
                        >
                          {actionLoading === `${member._id}-reject` ? (
                            <span className="spinner-border spinner-border-sm me-2"></span>
                          ) : (
                            <i className="bi bi-x-circle me-2"></i>
                          )}
                          Reject
                        </button>

                        <button
                          className="btn btn-success"
                          disabled={actionLoading !== ""}
                          onClick={() =>
                            handleAction(member._id, "approve")
                          }
                        >
                          {actionLoading === `${member._id}-approve` ? (
                            <span className="spinner-border spinner-border-sm me-2"></span>
                          ) : (
                            <i className="bi bi-check-circle me-2"></i>
                          )}
                          Approve
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      ))}
    </div>
  );
}

export default AdminPendingStaff;
