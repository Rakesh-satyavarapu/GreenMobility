
import { useEffect, useState } from "react";
import {
  History,
  RefreshCw,
  Search,
  CheckCircle,
  Clock,
  Wrench,
  CalendarDays
} from "lucide-react";

import api from "../../utils/api";

function TechnicianRepairHistory() {
  const [tickets, setTickets] = useState([]);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedTicket, setSelectedTicket] = useState(null);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      setError("");

      const statuses =
        status === "ALL" ? ["RESOLVED", "CLOSED"] : [status];

      const responses = await Promise.all(
        statuses.map(value =>
          api.get("/api/maintenance/my-tickets", {
            params: { status: value }
          })
        )
      );

      const allTickets = responses.flatMap(
        response => response.data.tickets || []
      );

      // Remove duplicates if the backend returns overlapping results.
      const uniqueTickets = [
        ...new Map(
          allTickets.map(ticket => [ticket._id, ticket])
        ).values()
      ];

      // Most recently resolved first.
      uniqueTickets.sort(
        (a, b) =>
          new Date(b.resolvedAt || b.reportedAt || 0) -
          new Date(a.resolvedAt || a.reportedAt || 0)
      );

      setTickets(uniqueTickets);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to load repair history"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [status]);

  const getStatusBadge = value => {
    const styles = {
      RESOLVED: "bg-warning-subtle text-warning-emphasis",
      CLOSED: "bg-success-subtle text-success"
    };

    return (
      <span className={`badge ${styles[value] || "bg-secondary"}`}>
        {value?.replaceAll("_", " ")}
      </span>
    );
  };

  const filteredTickets = tickets.filter(ticket => {
    const keyword = search.toLowerCase();

    return (
      ticket.ticketNumber?.toLowerCase().includes(keyword) ||
      ticket.title?.toLowerCase().includes(keyword) ||
      ticket.chargerId?.chargerCode?.toLowerCase().includes(keyword) ||
      ticket.stationId?.name?.toLowerCase().includes(keyword)
    );
  });

  const resolvedCount = tickets.filter(
    ticket => ticket.status === "RESOLVED"
  ).length;

  const closedCount = tickets.filter(
    ticket => ticket.status === "CLOSED"
  ).length;

  return (
    <div className="container-fluid px-0">

      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Repair History</h3>
          <p className="text-muted mb-0">
            Review your completed repairs and verification records.
          </p>
        </div>

        <button
          className="btn btn-outline-primary d-flex align-items-center gap-2"
          onClick={fetchHistory}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="alert alert-danger">
          {error}
          <button
            className="btn-close float-end"
            onClick={() => setError("")}
          />
        </div>
      )}

      {/* Summary Cards */}
      <div className="row g-3 mb-4">

        <div className="col-md-6 col-xl-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-circle bg-primary bg-opacity-10 p-3">
                <History size={23} className="text-primary" />
              </div>
              <div>
                <h4 className="fw-bold mb-0">{tickets.length}</h4>
                <small className="text-muted">Total Repair Records</small>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-6 col-xl-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-circle bg-warning bg-opacity-10 p-3">
                <Clock size={23} className="text-warning" />
              </div>
              <div>
                <h4 className="fw-bold mb-0">{resolvedCount}</h4>
                <small className="text-muted">Awaiting Verification</small>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-6 col-xl-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-circle bg-success bg-opacity-10 p-3">
                <CheckCircle size={23} className="text-success" />
              </div>
              <div>
                <h4 className="fw-bold mb-0">{closedCount}</h4>
                <small className="text-muted">Verified & Closed</small>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Filters */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="row g-3">

            <div className="col-md-4">
              <label className="form-label fw-semibold">
                Repair Status
              </label>

              <select
                className="form-select"
                value={status}
                onChange={e => setStatus(e.target.value)}
              >
                <option value="ALL">All Repair Records</option>
                <option value="RESOLVED">Awaiting Verification</option>
                <option value="CLOSED">Verified & Closed</option>
              </select>
            </div>

            <div className="col-md-8">
              <label className="form-label fw-semibold">
                Search Repairs
              </label>

              <div className="position-relative">
                <Search
                  size={18}
                  className="position-absolute text-muted"
                  style={{
                    left: "13px",
                    top: "50%",
                    transform: "translateY(-50%)"
                  }}
                />

                <input
                  className="form-control ps-5"
                  placeholder="Search ticket, charger or station..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Repair Records */}
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
          <p className="text-muted mt-2">
            Loading repair history...
          </p>
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center py-5">
            <History size={42} className="text-muted" />

            <h5 className="mt-3">No repair records found</h5>

            <p className="text-muted mb-0">
              Your resolved and closed maintenance tickets will appear here.
            </p>
          </div>
        </div>
      ) : (
        <div className="card border-0 shadow-sm">
          <div className="table-responsive">
            <table className="table align-middle mb-0">

              <thead className="table-light">
                <tr>
                  <th>Ticket</th>
                  <th>Station / Charger</th>
                  <th>Repair</th>
                  <th>Resolved Date</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>

              <tbody>
                {filteredTickets.map(ticket => (
                  <tr key={ticket._id}>

                    <td>
                      <div className="fw-semibold">
                        {ticket.ticketNumber}
                      </div>
                      <small className="text-muted">
                        {ticket.priority}
                      </small>
                    </td>

                    <td>
                      <div className="fw-semibold">
                        {ticket.stationId?.name || "N/A"}
                      </div>
                      <small className="text-muted">
                        {ticket.chargerId?.chargerCode || "N/A"}
                      </small>
                    </td>

                    <td>
                      <div className="fw-semibold">
                        {ticket.title}
                      </div>
                    </td>

                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <CalendarDays size={15} className="text-muted" />
                        <span>
                          {ticket.resolvedAt
                            ? new Date(ticket.resolvedAt).toLocaleDateString()
                            : "N/A"}
                        </span>
                      </div>
                    </td>

                    <td>
                      {getStatusBadge(ticket.status)}
                    </td>

                    <td>
                      <button
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => setSelectedTicket(ticket)}
                      >
                        View Details
                      </button>
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>
          </div>
        </div>
      )}

      {/* Ticket Details Modal */}
      {selectedTicket && (
        <div
          className="modal d-block"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content">

              <div className="modal-header">
                <div>
                  <small className="text-primary fw-semibold">
                    {selectedTicket.ticketNumber}
                  </small>

                  <h5 className="modal-title fw-bold">
                    {selectedTicket.title}
                  </h5>
                </div>

                <button
                  className="btn-close"
                  onClick={() => setSelectedTicket(null)}
                />
              </div>

              <div className="modal-body">

                <div className="d-flex flex-wrap gap-2 mb-3">
                  {getStatusBadge(selectedTicket.status)}
                  <span className="badge bg-secondary">
                    {selectedTicket.priority}
                  </span>
                </div>

                <p className="text-muted">
                  {selectedTicket.description}
                </p>

                <hr />

                <h6 className="fw-semibold">
                  Charger Information
                </h6>

                <p className="mb-1">
                  <strong>Charger:</strong>{" "}
                  {selectedTicket.chargerId?.chargerCode || "N/A"}
                </p>

                <p className="mb-3">
                  <strong>Station:</strong>{" "}
                  {selectedTicket.stationId?.name || "N/A"}
                </p>

                <hr />

                <h6 className="fw-semibold mb-2">
                  Repair Resolution Notes
                </h6>

                <div className="bg-light rounded p-3">
                  {selectedTicket.resolutionNotes ||
                    "No resolution notes available."}
                </div>

                <hr />

                <div className="row g-3">
                  <div className="col-md-6">
                    <small className="text-muted">
                      Reported At
                    </small>
                    <div className="fw-semibold">
                      {selectedTicket.reportedAt
                        ? new Date(selectedTicket.reportedAt).toLocaleString()
                        : "N/A"}
                    </div>
                  </div>

                  <div className="col-md-6">
                    <small className="text-muted">
                      Resolved At
                    </small>
                    <div className="fw-semibold">
                      {selectedTicket.resolvedAt
                        ? new Date(selectedTicket.resolvedAt).toLocaleString()
                        : "N/A"}
                    </div>
                  </div>
                </div>

                {selectedTicket.status === "RESOLVED" && (
                  <div className="alert alert-warning mt-3 mb-0">
                    <Clock size={16} className="me-2" />
                    Repair submitted. Waiting for admin verification.
                  </div>
                )}

                {selectedTicket.status === "CLOSED" && (
                  <div className="alert alert-success mt-3 mb-0">
                    <CheckCircle size={16} className="me-2" />
                    Repair verified and ticket closed.
                  </div>
                )}

              </div>

              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={() => setSelectedTicket(null)}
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

export default TechnicianRepairHistory;
