
import { useEffect, useState } from "react";
import api from "../../utils/api";

function TechnicianMaintenance() {
  const [tickets, setTickets] = useState([]);
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedTicket, setSelectedTicket] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchTickets = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/maintenance/my-tickets", {
        params: { status },
      });

      setTickets(response.data.tickets || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load assigned tickets"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, [status]);

  const startWork = async (ticketId) => {
    try {
      setError("");
      setSuccess("");

      await api.patch(`/api/maintenance/${ticketId}/start`);

      setSuccess("Maintenance work started successfully.");
      await fetchTickets();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to start maintenance work"
      );
    }
  };

  const resolveTicket = async () => {
    if (!selectedTicket) return;

    if (!resolutionNotes.trim()) {
      setError("Please enter resolution notes.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      await api.patch(
        `/api/maintenance/${selectedTicket._id}/resolve`,
        { resolutionNotes }
      );

      setSuccess("Repair submitted successfully. Waiting for admin verification.");

      setSelectedTicket(null);
      setResolutionNotes("");

      await fetchTickets();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to resolve maintenance ticket"
      );
    } finally {
      setSubmitting(false);
    }
  };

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

  const counts = {
    total: tickets.length,
    open: tickets.filter((t) => t.status === "OPEN").length,
    inProgress: tickets.filter((t) => t.status === "IN_PROGRESS").length,
    resolved: tickets.filter((t) => t.status === "RESOLVED").length,
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">My Maintenance Tasks</h3>
          <p className="text-muted mb-0">
            Manage your assigned charger repair tasks.
          </p>
        </div>

        <button className="btn btn-outline-primary" onClick={fetchTickets}>
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">
          {error}
          <button
            className="btn-close float-end"
            onClick={() => setError("")}
          ></button>
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          {success}
          <button
            className="btn-close float-end"
            onClick={() => setSuccess("")}
          ></button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="row g-3 mb-4">
        {[
          { label: "Total Tasks", value: counts.total, icon: "bi-clipboard-data", color: "primary" },
          { label: "Open", value: counts.open, icon: "bi-exclamation-circle", color: "danger" },
          { label: "In Progress", value: counts.inProgress, icon: "bi-tools", color: "primary" },
          { label: "Resolved", value: counts.resolved, icon: "bi-check-circle", color: "success" },
        ].map((item) => (
          <div className="col-md-3" key={item.label}>
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body d-flex align-items-center gap-3">
                <div
                  className={`rounded-circle bg-${item.color} bg-opacity-10 p-3`}
                >
                  <i className={`bi ${item.icon} fs-4 text-${item.color}`}></i>
                </div>
                <div>
                  <h4 className="fw-bold mb-0">{item.value}</h4>
                  <small className="text-muted">{item.label}</small>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Status Filter */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <label className="form-label fw-semibold">Filter by Status</label>
          <select
            className="form-select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="ALL">All Assigned Tasks</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>
        </div>
      </div>

      {/* Tickets */}
      {loading ? (
        <div className="text-center p-5">
          <div className="spinner-border text-primary"></div>
          <p className="text-muted mt-2">Loading your tasks...</p>
        </div>
      ) : tickets.length === 0 ? (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center p-5">
            <i className="bi bi-clipboard-check fs-1 text-muted"></i>
            <h5 className="mt-3">No assigned maintenance tasks</h5>
            <p className="text-muted mb-0">
              New tasks assigned by admin will appear here.
            </p>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          {tickets.map((ticket) => (
            <div className="col-lg-6" key={ticket._id}>
              <div className="card border-0 shadow-sm h-100">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start mb-3">
                    <div>
                      <h5 className="fw-bold mb-1">{ticket.ticketNumber}</h5>
                      <small className="text-muted">
                        {ticket.title}
                      </small>
                    </div>
                    {getStatusBadge(ticket.status)}
                  </div>

                  <p className="text-muted">{ticket.description}</p>

                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <small className="text-muted">Charger</small>
                      <div className="fw-semibold">
                        {ticket.chargerId?.chargerCode || "N/A"}
                      </div>
                    </div>

                    <div className="col-6">
                      <small className="text-muted">Priority</small>
                      <div>{getPriorityBadge(ticket.priority)}</div>
                    </div>

                    <div className="col-12">
                      <small className="text-muted">Station</small>
                      <div className="fw-semibold">
                        {ticket.stationId?.name || "N/A"}
                      </div>
                    </div>

                    <div className="col-12">
                      <small className="text-muted">Reported</small>
                      <div>
                        {ticket.reportedAt
                          ? new Date(ticket.reportedAt).toLocaleString()
                          : "N/A"}
                      </div>
                    </div>
                  </div>

                  {ticket.status === "RESOLVED" && (
                    <div className="alert alert-warning py-2">
                      <i className="bi bi-hourglass-split me-2"></i>
                      Awaiting admin verification
                    </div>
                  )}

                  {ticket.status === "CLOSED" && (
                    <div className="alert alert-success py-2">
                      <i className="bi bi-check-circle me-2"></i>
                      Repair verified and ticket closed
                    </div>
                  )}

                  <div className="d-flex gap-2">
                    <button
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => setSelectedTicket(ticket)}
                    >
                      View Details
                    </button>

                    {ticket.status === "OPEN" && (
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => startWork(ticket._id)}
                      >
                        <i className="bi bi-play-fill me-1"></i>
                        Start Work
                      </button>
                    )}

                    {ticket.status === "IN_PROGRESS" && (
                      <button
                        className="btn btn-success btn-sm"
                        onClick={() => {
                          setSelectedTicket(ticket);
                          setResolutionNotes("");
                        }}
                      >
                        <i className="bi bi-check-circle me-1"></i>
                        Complete Repair
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Details and Resolution Modal */}
      {selectedTicket && (
        <div
          className="modal d-block"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  {selectedTicket.ticketNumber}
                </h5>
                <button
                  className="btn-close"
                  onClick={() => setSelectedTicket(null)}
                ></button>
              </div>

              <div className="modal-body">
                <h6>{selectedTicket.title}</h6>
                <p className="text-muted">{selectedTicket.description}</p>

                <p>
                  <strong>Charger:</strong>{" "}
                  {selectedTicket.chargerId?.chargerCode || "N/A"}
                </p>

                <p>
                  <strong>Station:</strong>{" "}
                  {selectedTicket.stationId?.name || "N/A"}
                </p>

                <p>
                  <strong>Priority:</strong>{" "}
                  {getPriorityBadge(selectedTicket.priority)}
                </p>

                <p>
                  <strong>Status:</strong>{" "}
                  {getStatusBadge(selectedTicket.status)}
                </p>

                {selectedTicket.resolutionNotes && (
                  <div className="alert alert-info">
                    <strong>Resolution Notes:</strong>
                    <p className="mb-0">{selectedTicket.resolutionNotes}</p>
                  </div>
                )}

                {selectedTicket.status === "IN_PROGRESS" && (
                  <>
                    <hr />
                    <label className="form-label fw-semibold">
                      Repair Resolution Notes
                    </label>
                    <textarea
                      className="form-control"
                      rows="4"
                      placeholder="Describe the fault found, repair performed and test results..."
                      value={resolutionNotes}
                      onChange={(e) => setResolutionNotes(e.target.value)}
                    ></textarea>
                    <small className="text-muted">
                      These notes will be submitted to admin for verification.
                    </small>
                  </>
                )}
              </div>

              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={() => setSelectedTicket(null)}
                >
                  Close
                </button>

                {selectedTicket.status === "IN_PROGRESS" && (
                  <button
                    className="btn btn-success"
                    disabled={submitting || !resolutionNotes.trim()}
                    onClick={resolveTicket}
                  >
                    {submitting ? "Submitting..." : "Submit Repair"}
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

export default TechnicianMaintenance;
