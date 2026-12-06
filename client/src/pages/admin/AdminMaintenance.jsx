
import { useEffect, useState } from "react";
import api from "../../utils/api";

function AdminMaintenance() {
  const [tickets, setTickets] = useState([]);
  const [technicians, setTechnicians] = useState([]);

  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [closing, setClosing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [priority, setPriority] = useState("ALL");

  const [selectedTicket, setSelectedTicket] = useState(null);
  const [technicianId, setTechnicianId] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // ==========================================
  // FETCH MAINTENANCE TICKETS
  // ==========================================

  const fetchTickets = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/maintenance", {
        params: {
          search,
          status,
          priority,
          page,
          limit: 10,
        },
      });

      const data = response.data;

      setTickets(data.tickets || []);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to load maintenance tickets"
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // FETCH ALL APPROVED ACTIVE TECHNICIANS
  // ==========================================

  const fetchTechnicians = async () => {
    try {
      const response = await api.get("/api/admin/staff", {
        params: {
          role: "MAINTENANCE_TECHNICIAN",
          accountStatus: "APPROVED",
          isActive: true,
          limit: 100,
        },
      });

      const data = response.data;

      setTechnicians(
        data.staff || data.users || data.data || []
      );
    } catch (err) {
      console.error("Failed to load technicians", err);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, [search, status, priority, page]);

  useEffect(() => {
    fetchTechnicians();
  }, []);

  // ==========================================
  // GET STATION PREFERRED TECHNICIANS FIRST
  // ==========================================

  const getSortedTechnicians = (ticket) => {
    const preferredIds = new Set(
      (ticket?.stationId?.staff?.technicians || []).map(
        (technician) => technician._id.toString()
      )
    );

    return [...technicians].sort((a, b) => {
      const aPreferred = preferredIds.has(a._id.toString());
      const bPreferred = preferredIds.has(b._id.toString());

      return Number(bPreferred) - Number(aPreferred);
    });
  };

  const isPreferredTechnician = (ticket, technician) => {
    return (
      ticket?.stationId?.staff?.technicians || []
    ).some(
      (item) =>
        item._id.toString() === technician._id.toString()
    );
  };

  // ==========================================
  // OPEN TICKET DETAILS
  // ==========================================

  const openTicket = (ticket) => {
    setSelectedTicket(ticket);
    setTechnicianId(
      ticket.assignedTechnician?._id || ""
    );
    setError("");
  };

  const closeModal = () => {
    if (assigning || closing) return;

    setSelectedTicket(null);
    setTechnicianId("");
  };

  // ==========================================
  // ASSIGN / REASSIGN TECHNICIAN
  // ==========================================

  const assignTechnician = async () => {
    if (!selectedTicket || !technicianId) {
      setError("Please select a technician");
      return;
    }

    if (
      selectedTicket.assignedTechnician?._id === technicianId
    ) {
      setError("This technician is already assigned");
      return;
    }

    try {
      setAssigning(true);
      setError("");
      setSuccess("");

      const response = await api.patch(
        `/api/maintenance/${selectedTicket._id}/assign`,
        { technicianId }
      );

      setSuccess(
        response.data.message ||
          "Technician assigned successfully"
      );

      setSelectedTicket(null);
      setTechnicianId("");

      await fetchTickets();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to assign technician"
      );
    } finally {
      setAssigning(false);
    }
  };

  // ==========================================
  // CLOSE RESOLVED TICKET
  // ==========================================

  const closeTicket = async (ticketId) => {
    const confirmed = window.confirm(
      "Have you verified the repair? Close this maintenance ticket?"
    );

    if (!confirmed) return;

    try {
      setClosing(true);
      setError("");
      setSuccess("");

      await api.patch(
        `/api/maintenance/${ticketId}/close`
      );

      setSuccess(
        "Maintenance ticket verified and closed successfully"
      );

      setSelectedTicket(null);

      await fetchTickets();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to close ticket"
      );
    } finally {
      setClosing(false);
    }
  };

  // ==========================================
  // STATUS BADGE
  // ==========================================

  const getStatusBadge = (value) => {
    const colors = {
      OPEN: "bg-danger",
      IN_PROGRESS: "bg-primary",
      RESOLVED: "bg-warning text-dark",
      CLOSED: "bg-success",
    };

    return (
      <span className={`badge ${colors[value] || "bg-secondary"}`}>
        {value?.replace("_", " ")}
      </span>
    );
  };

  // ==========================================
  // PRIORITY BADGE
  // ==========================================

  const getPriorityBadge = (value) => {
    const colors = {
      LOW: "bg-success",
      MEDIUM: "bg-info text-dark",
      HIGH: "bg-warning text-dark",
      CRITICAL: "bg-danger",
    };

    return (
      <span className={`badge ${colors[value] || "bg-secondary"}`}>
        {value}
      </span>
    );
  };

  // ==========================================
  // UI
  // ==========================================

  return (
    <div>
      {/* HEADER */}

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">
            Maintenance Management
          </h3>

          <p className="text-muted mb-0">
            Monitor charger faults and manage repair activities.
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={() => {
            fetchTickets();
            fetchTechnicians();
          }}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {/* ALERTS */}

      {error && (
        <div className="alert alert-danger alert-dismissible">
          {error}

          <button
            className="btn-close"
            onClick={() => setError("")}
          ></button>
        </div>
      )}

      {success && (
        <div className="alert alert-success alert-dismissible">
          {success}

          <button
            className="btn-close"
            onClick={() => setSuccess("")}
          ></button>
        </div>
      )}

      {/* FILTERS */}

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label">
                Search Ticket
              </label>

              <input
                type="text"
                className="form-control"
                placeholder="Enter ticket number..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <div className="col-md-4">
              <label className="form-label">
                Status
              </label>

              <select
                className="form-select"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">All Statuses</option>
                <option value="OPEN">Open</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="RESOLVED">Resolved</option>
                <option value="CLOSED">Closed</option>
              </select>
            </div>

            <div className="col-md-4">
              <label className="form-label">
                Priority
              </label>

              <select
                className="form-select"
                value={priority}
                onChange={(e) => {
                  setPriority(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">All Priorities</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* TICKET TABLE */}

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <h5 className="mb-0 fw-semibold">
            Maintenance Tickets
          </h5>
        </div>

        <div className="card-body p-0">
          {loading ? (
            <div className="text-center p-5">
              <div className="spinner-border text-primary"></div>

              <p className="mt-2 text-muted">
                Loading tickets...
              </p>
            </div>
          ) : tickets.length === 0 ? (
            <div className="text-center p-5 text-muted">
              No maintenance tickets found.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Ticket</th>
                    <th>Charger</th>
                    <th>Station</th>
                    <th>Priority</th>
                    <th>Technician</th>
                    <th>Status</th>
                    <th>Reported</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {tickets.map((ticket) => (
                    <tr key={ticket._id}>
                      <td>
                        <strong>
                          {ticket.ticketNumber}
                        </strong>

                        <div className="small text-muted">
                          {ticket.title}
                        </div>
                      </td>

                      <td>
                        {ticket.chargerId?.chargerCode || "N/A"}
                      </td>

                      <td>
                        {ticket.stationId?.name || "N/A"}
                      </td>

                      <td>
                        {getPriorityBadge(ticket.priority)}
                      </td>

                      <td>
                        {ticket.assignedTechnician?.name || (
                          <span className="text-muted">
                            Not assigned
                          </span>
                        )}
                      </td>

                      <td>
                        {getStatusBadge(ticket.status)}
                      </td>

                      <td>
                        {ticket.reportedAt
                          ? new Date(
                              ticket.reportedAt
                            ).toLocaleDateString()
                          : "N/A"}
                      </td>

                      <td>
                        <div className="d-flex gap-2">
                          <button
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => openTicket(ticket)}
                            title="View details and assign"
                          >
                            <i className="bi bi-eye"></i>
                          </button>

                          {ticket.status === "RESOLVED" && (
                            <button
                              className="btn btn-sm btn-success"
                              onClick={() => closeTicket(ticket._id)}
                              title="Verify and close"
                              disabled={closing}
                            >
                              <i className="bi bi-check-circle"></i>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* PAGINATION */}

        <div className="card-footer bg-white d-flex justify-content-between align-items-center">
          <span className="text-muted small">
            Page {page} of {totalPages}
          </span>

          <div className="d-flex gap-2">
            <button
              className="btn btn-sm btn-outline-secondary"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>

            <button
              className="btn btn-sm btn-outline-primary"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* TICKET DETAILS MODAL */}

      {selectedTicket && (
        <div
          className="modal d-block"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
          tabIndex="-1"
        >
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content border-0 shadow">

              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  {selectedTicket.ticketNumber}
                </h5>

                <button
                  className="btn-close"
                  onClick={closeModal}
                  disabled={assigning || closing}
                ></button>
              </div>

              <div className="modal-body">
                <h6 className="fw-bold">
                  {selectedTicket.title}
                </h6>

                <p className="text-muted">
                  {selectedTicket.description}
                </p>

                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <strong>Charger:</strong>{" "}
                    {selectedTicket.chargerId?.chargerCode || "N/A"}
                  </div>

                  <div className="col-md-6">
                    <strong>Station:</strong>{" "}
                    {selectedTicket.stationId?.name || "N/A"}
                  </div>

                  <div className="col-md-6">
                    <strong>Reported by:</strong>{" "}
                    {selectedTicket.reportedBy?.name || "N/A"}
                  </div>

                  <div className="col-md-6">
                    <strong>Priority:</strong>{" "}
                    {getPriorityBadge(selectedTicket.priority)}
                  </div>

                  <div className="col-md-6">
                    <strong>Status:</strong>{" "}
                    {getStatusBadge(selectedTicket.status)}
                  </div>

                  <div className="col-md-6">
                    <strong>Reported at:</strong>{" "}
                    {selectedTicket.reportedAt
                      ? new Date(
                          selectedTicket.reportedAt
                        ).toLocaleString()
                      : "N/A"}
                  </div>

                  <div className="col-md-6">
                    <strong>Resolved at:</strong>{" "}
                    {selectedTicket.resolvedAt
                      ? new Date(
                          selectedTicket.resolvedAt
                        ).toLocaleString()
                      : "Not resolved"}
                  </div>
                </div>

                <hr />

                <h6 className="fw-bold">
                  Resolution Notes
                </h6>

                <p className="text-muted">
                  {selectedTicket.resolutionNotes ||
                    "No resolution notes yet."}
                </p>

                {/* TECHNICIAN ASSIGNMENT */}

                {selectedTicket.status !== "RESOLVED" &&
                  selectedTicket.status !== "CLOSED" && (
                    <>
                      <hr />

                      <h6 className="fw-bold">
                        Assign Maintenance Technician
                      </h6>

                      {technicians.length === 0 ? (
                        <div className="alert alert-warning">
                          No approved and active technicians found.
                        </div>
                      ) : (
                        <>
                          <select
                            className="form-select"
                            value={technicianId}
                            onChange={(e) =>
                              setTechnicianId(e.target.value)
                            }
                            disabled={assigning}
                          >
                            <option value="">
                              Select technician
                            </option>

                            {getSortedTechnicians(
                              selectedTicket
                            ).map((technician) => {
                              const preferred =
                                isPreferredTechnician(
                                  selectedTicket,
                                  technician
                                );

                              return (
                                <option
                                  key={technician._id}
                                  value={technician._id}
                                >
                                  {technician.name} - {technician.email}
                                  {preferred
                                    ? " (Preferred - Same Station)"
                                    : " (Other Station)"}
                                </option>
                              );
                            })}
                          </select>

                          <div className="small text-muted mt-2">
                            <i className="bi bi-info-circle me-1"></i>
                            Technicians assigned to this station
                            appear first. Other station technicians
                            are available as fallback.
                          </div>

                          <button
                            className="btn btn-primary mt-3"
                            onClick={assignTechnician}
                            disabled={
                              !technicianId ||
                              assigning ||
                              technicianId ===
                                selectedTicket.assignedTechnician?._id
                            }
                          >
                            {assigning ? (
                              <>
                                <span className="spinner-border spinner-border-sm me-2"></span>
                                Assigning...
                              </>
                            ) : (
                              <>
                                <i className="bi bi-person-check me-2"></i>

                                {selectedTicket.assignedTechnician
                                  ? "Reassign Technician"
                                  : "Assign Technician"}
                              </>
                            )}
                          </button>
                        </>
                      )}
                    </>
                  )}

                {selectedTicket.assignedTechnician && (
                  <div className="alert alert-light border mt-3 mb-0">
                    <strong>Currently assigned:</strong>{" "}
                    {selectedTicket.assignedTechnician.name}
                    <div className="small text-muted">
                      {selectedTicket.assignedTechnician.email}
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={closeModal}
                  disabled={assigning || closing}
                >
                  Close
                </button>

                {selectedTicket.status === "RESOLVED" && (
                  <button
                    className="btn btn-success"
                    onClick={() =>
                      closeTicket(selectedTicket._id)
                    }
                    disabled={closing}
                  >
                    {closing ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2"></span>
                        Verifying...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-check-circle me-2"></i>
                        Verify and Close Ticket
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminMaintenance;
