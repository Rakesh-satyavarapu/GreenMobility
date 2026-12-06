
import { useEffect, useState } from "react";
import {
  Wrench,
  RefreshCw,
  Search,
  MapPin,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import api from "../../utils/api";
import "./css/ManagerMaintenance.css";

function ManagerMaintenance() {
  const [tickets, setTickets] = useState([]);
  const [stations, setStations] = useState([]);

  const [status, setStatus] = useState("ALL");
  const [priority, setPriority] = useState("ALL");
  const [stationId, setStationId] = useState("");
  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalTickets, setTotalTickets] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // Fetch stations assigned to this manager
  useEffect(() => {
    const fetchStations = async () => {
      try {
        const response = await api.get(
          "/api/stations/my-assigned-stations"
        );

        setStations(response.data.stations || []);
      } catch (err) {
        console.error(
          "Failed to fetch assigned stations:",
          err
        );
      }
    };

    fetchStations();
  }, []);

  // Fetch manager maintenance tickets
  useEffect(() => {
    const fetchTickets = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(
          "/api/manager/maintenance",
          {
            params: {
              status,
              priority,
              search: search.trim(),
              stationId: stationId || undefined,
              page,
              limit: 10,
            },
          }
        );

        const data = response.data;

        setTickets(data.tickets || []);
        setTotalTickets(data.totalTickets || 0);
        setTotalPages(data.totalPages || 0);
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Failed to fetch maintenance tickets"
        );

        setTickets([]);
        setTotalTickets(0);
        setTotalPages(0);
      } finally {
        setLoading(false);
      }
    };

    fetchTickets();
  }, [
    status,
    priority,
    stationId,
    search,
    page,
    refreshKey,
  ]);

  const handleFilterChange = (setter, value) => {
    setter(value);
    setPage(1);
  };

  const handleRefresh = () => {
    setRefreshKey((prev) => prev + 1);
  };

  const getStatusClass = (value) => {
    switch (value) {
      case "OPEN":
        return "manager-ticket-open";
      case "IN_PROGRESS":
        return "manager-ticket-progress";
      case "RESOLVED":
        return "manager-ticket-resolved";
      case "CLOSED":
        return "manager-ticket-closed";
      default:
        return "";
    }
  };

  const getPriorityClass = (value) => {
    switch (value) {
      case "LOW":
        return "manager-priority-low";
      case "MEDIUM":
        return "manager-priority-medium";
      case "HIGH":
        return "manager-priority-high";
      case "CRITICAL":
        return "manager-priority-critical";
      default:
        return "";
    }
  };

  const formatDate = (date) => {
    if (!date) return "N/A";

    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="manager-maintenance-page">
      {/* Header */}
      <div className="manager-maintenance-header">
        <div>
          <h2>Maintenance Overview</h2>
          <p>
            Monitor maintenance tickets across your assigned stations.
          </p>
        </div>

        <button
          className="manager-maintenance-refresh"
          onClick={handleRefresh}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Ticket Count */}
      <div className="manager-maintenance-count">
        <div>
          <Wrench size={22} />
        </div>

        <section>
          <span>Total Matching Tickets</span>
          <h3>{totalTickets}</h3>
        </section>
      </div>

      {/* Filters */}
      <div className="manager-maintenance-filters">
        <div className="manager-maintenance-search">
          <Search size={17} />

          <input
            type="text"
            placeholder="Search ticket number or title..."
            value={search}
            onChange={(e) =>
              handleFilterChange(setSearch, e.target.value)
            }
          />
        </div>

        <select
          value={status}
          onChange={(e) =>
            handleFilterChange(setStatus, e.target.value)
          }
        >
          <option value="ALL">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESOLVED">Resolved</option>
          <option value="CLOSED">Closed</option>
        </select>

        <select
          value={priority}
          onChange={(e) =>
            handleFilterChange(setPriority, e.target.value)
          }
        >
          <option value="ALL">All Priorities</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="CRITICAL">Critical</option>
        </select>

        <select
          value={stationId}
          onChange={(e) =>
            handleFilterChange(setStationId, e.target.value)
          }
        >
          <option value="">All Assigned Stations</option>

          {stations.map((station) => (
            <option key={station._id} value={station._id}>
              {station.name}
            </option>
          ))}
        </select>
      </div>

      {/* Error */}
      {error && (
        <div className="manager-maintenance-error">
          {error}
        </div>
      )}

      {/* Tickets */}
      {loading ? (
        <div className="manager-maintenance-loading">
          Loading maintenance tickets...
        </div>
      ) : tickets.length === 0 ? (
        <div className="manager-maintenance-empty">
          <Wrench size={36} />
          <h3>No Maintenance Tickets Found</h3>
          <p>No tickets match your selected filters.</p>
        </div>
      ) : (
        <>
          <div className="manager-maintenance-list">
            {tickets.map((ticket) => (
              <div
                className="manager-maintenance-card"
                key={ticket._id}
              >
                <div className="manager-ticket-header">
                  <div>
                    <span className="manager-ticket-number">
                      {ticket.ticketNumber}
                    </span>

                    <h3>{ticket.title}</h3>
                  </div>

                  <div className="manager-ticket-badges">
                    <span
                      className={`manager-ticket-badge ${getStatusClass(
                        ticket.status
                      )}`}
                    >
                      {ticket.status?.replaceAll("_", " ")}
                    </span>

                    <span
                      className={`manager-ticket-badge ${getPriorityClass(
                        ticket.priority
                      )}`}
                    >
                      {ticket.priority}
                    </span>
                  </div>
                </div>

                <p className="manager-ticket-description">
                  {ticket.description || "No description provided."}
                </p>

                <div className="manager-ticket-details">
                  <div>
                    <MapPin size={15} />
                    <span>
                      <strong>Station:</strong>{" "}
                      {ticket.stationId?.name || "N/A"}
                    </span>
                  </div>

                  <div>
                    <Wrench size={15} />
                    <span>
                      <strong>Charger:</strong>{" "}
                      {ticket.chargerId?.chargerCode || "N/A"}
                    </span>
                  </div>

                  <div>
                    <span>
                      <strong>Technician:</strong>{" "}
                      {ticket.assignedTechnician?.name ||
                        "Not assigned"}
                    </span>
                  </div>

                  <div>
                    <span>
                      <strong>Reported By:</strong>{" "}
                      {ticket.reportedBy?.name || "N/A"}
                    </span>
                  </div>

                  <div>
                    <span>
                      <strong>Reported At:</strong>{" "}
                      {formatDate(ticket.reportedAt)}
                    </span>
                  </div>

                  {ticket.resolvedAt && (
                    <div>
                      <span>
                        <strong>Resolved At:</strong>{" "}
                        {formatDate(ticket.resolvedAt)}
                      </span>
                    </div>
                  )}
                </div>

                {ticket.resolutionNotes && (
                  <div className="manager-ticket-resolution">
                    <strong>Resolution Notes</strong>
                    <p>{ticket.resolutionNotes}</p>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div className="manager-maintenance-pagination">
            <span>
              Page {page} of {totalPages} · {totalTickets} tickets
            </span>

            <div>
              <button
                onClick={() =>
                  setPage((prev) => Math.max(1, prev - 1))
                }
                disabled={page <= 1 || loading}
              >
                <ChevronLeft size={17} />
                Previous
              </button>

              <button
                onClick={() =>
                  setPage((prev) =>
                    Math.min(totalPages, prev + 1)
                  )
                }
                disabled={page >= totalPages || loading}
              >
                Next
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default ManagerMaintenance;
