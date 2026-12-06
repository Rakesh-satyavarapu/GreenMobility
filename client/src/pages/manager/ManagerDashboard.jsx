
import { useEffect, useMemo, useState } from "react";
import api from "../../utils/api";

const formatCurrency = (paise = 0) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);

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

const getDateValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getInitialDates = () => {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - 6);

  return {
    startDate: getDateValue(start),
    endDate: getDateValue(end),
  };
};

const statusColors = {
  AVAILABLE: "#16a34a",
  RESERVED: "#f59e0b",
  CHARGING: "#2563eb",
  FAULTY: "#dc2626",
  UNDER_MAINTENANCE: "#9333ea",
  INACTIVE: "#64748b",
};

const statusLabels = {
  AVAILABLE: "Available",
  RESERVED: "Reserved",
  CHARGING: "Charging",
  FAULTY: "Faulty",
  UNDER_MAINTENANCE: "Under Maintenance",
  INACTIVE: "Inactive",
};

function SummaryCard({ title, value, subtitle, icon, color }) {
  return (
    <div className="col-12 col-sm-6 col-xl-3">
      <div className="card border-0 shadow-sm h-100">
        <div className="card-body d-flex justify-content-between align-items-center">
          <div>
            <p className="text-muted mb-2">{title}</p>
            <h3 className="fw-bold mb-1">{value}</h3>
            <small className="text-muted">{subtitle}</small>
          </div>

          <div
            className="rounded-3 d-flex align-items-center justify-content-center"
            style={{
              width: "50px",
              height: "50px",
              backgroundColor: `${color}18`,
              color,
              fontSize: "23px",
            }}
          >
            {icon}
          </div>
        </div>
      </div>
    </div>
  );
}

function ManagerDashboard() {
  const initialDates = useMemo(() => getInitialDates(), []);

  const [dashboard, setDashboard] = useState(null);
  const [dates, setDates] = useState(initialDates);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboard = async (selectedDates = dates) => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/manager/dashboard", {
        params: {
          startDate: selectedDates.startDate,
          endDate: selectedDates.endDate,
        },
      });

      if (response.data.success) {
        setDashboard(response.data.dashboard);
      } else {
        setError("Unable to load dashboard data.");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to load dashboard. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard(initialDates);
  }, []);

  const handleDateSubmit = (e) => {
    e.preventDefault();

    if (dates.startDate > dates.endDate) {
      setError("Start date cannot be after end date.");
      return;
    }

    fetchDashboard(dates);
  };

  if (loading && !dashboard) {
    return (
      <div className="container-fluid py-5 text-center">
        <div className="spinner-border text-primary" />
        <p className="mt-3 text-muted">Loading manager dashboard...</p>
      </div>
    );
  }

  if (error && !dashboard) {
    return (
      <div className="container-fluid py-4">
        <div className="alert alert-danger">{error}</div>
        <button
          className="btn btn-primary"
          onClick={() => fetchDashboard()}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!dashboard) return null;

  const { summary, chargerStatus, revenueTrend, energyTrend,
    stationPerformance, recentSessions, recentMaintenance } = dashboard;

  const maxRevenue = Math.max(
    ...revenueTrend.map((item) => item.revenuePaise),
    1
  );

  const maxEnergy = Math.max(
    ...energyTrend.map((item) => item.energyKWh),
    1
  );

  const totalChargers = chargerStatus.reduce(
    (sum, item) => sum + item.count,
    0
  );

  return (
    <div className="container-fluid py-4 manager-dashboard">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">Operations Dashboard</h2>
          <p className="text-muted mb-0">
            Monitor your assigned EV charging stations and operations.
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={() => fetchDashboard()}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "↻ Refresh"}
        </button>
      </div>

      {/* Date Filter */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <form
            onSubmit={handleDateSubmit}
            className="row align-items-end g-3"
          >
            <div className="col-12 col-md-4">
              <label className="form-label fw-semibold">Start Date</label>
              <input
                type="date"
                className="form-control"
                value={dates.startDate}
                max={dates.endDate}
                onChange={(e) =>
                  setDates({ ...dates, startDate: e.target.value })
                }
                required
              />
            </div>

            <div className="col-12 col-md-4">
              <label className="form-label fw-semibold">End Date</label>
              <input
                type="date"
                className="form-control"
                value={dates.endDate}
                min={dates.startDate}
                max={getDateValue(new Date())}
                onChange={(e) =>
                  setDates({ ...dates, endDate: e.target.value })
                }
                required
              />
            </div>

            <div className="col-12 col-md-4">
              <button
                type="submit"
                className="btn btn-primary w-100"
                disabled={loading}
              >
                Apply Date Filter
              </button>
            </div>
          </form>

          {error && (
            <div className="alert alert-warning mt-3 mb-0">{error}</div>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="row g-3 mb-4">
        <SummaryCard
          title="Assigned Stations"
          value={summary.totalStations}
          subtitle="Active assigned stations"
          icon="📍"
          color="#2563eb"
        />

        <SummaryCard
          title="Total Chargers"
          value={summary.totalChargers}
          subtitle={`${summary.availableChargers} currently available`}
          icon="🔌"
          color="#16a34a"
        />

        <SummaryCard
          title="Total Sessions"
          value={summary.totalSessions}
          subtitle={`${summary.activeSessions} active sessions`}
          icon="⚡"
          color="#d97706"
        />

        <SummaryCard
          title="Energy Consumed"
          value={`${summary.totalEnergyKWh.toFixed(2)} kWh`}
          subtitle="Selected date range"
          icon="🔋"
          color="#9333ea"
        />

        <SummaryCard
          title="Total Revenue Collected"
          value={formatCurrency(summary.totalCollectedPaise)}
          subtitle="Including applied deposits"
          icon="₹"
          color="#059669"
        />

        <SummaryCard
          title="Total Billed"
          value={formatCurrency(summary.totalBilledPaise)}
          subtitle="Generated invoice amounts"
          icon="🧾"
          color="#0891b2"
        />

        <SummaryCard
          title="Faulty Chargers"
          value={summary.faultyChargers}
          subtitle="Chargers requiring attention"
          icon="⚠️"
          color="#dc2626"
        />

        <SummaryCard
          title="Open Maintenance"
          value={
            summary.openMaintenanceTickets +
            summary.inProgressMaintenanceTickets
          }
          subtitle={`${summary.openMaintenanceTickets} open · ${summary.inProgressMaintenanceTickets} in progress`}
          icon="🛠️"
          color="#ea580c"
        />
      </div>

      {/* Charger Status and Revenue */}
      <div className="row g-4 mb-4">
        <div className="col-12 col-lg-5">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <h5 className="fw-bold mb-4">Charger Status</h5>

              {totalChargers === 0 ? (
                <p className="text-muted">No chargers available.</p>
              ) : (
                <>
                  <div className="d-flex rounded overflow-hidden mb-4"
                    style={{ height: "18px" }}>
                    {chargerStatus.map((item) =>
                      item.count > 0 ? (
                        <div
                          key={item.status}
                          title={`${statusLabels[item.status]}: ${item.count}`}
                          style={{
                            width: `${(item.count / totalChargers) * 100}%`,
                            backgroundColor:
                              statusColors[item.status] || "#64748b",
                          }}
                        />
                      ) : null
                    )}
                  </div>

                  <div className="row g-3">
                    {chargerStatus.map((item) => (
                      <div className="col-6" key={item.status}>
                        <div className="d-flex align-items-center gap-2">
                          <span
                            className="rounded-circle"
                            style={{
                              width: "10px",
                              height: "10px",
                              backgroundColor:
                                statusColors[item.status] || "#64748b",
                            }}
                          />
                          <div>
                            <small className="text-muted">
                              {statusLabels[item.status] || item.status}
                            </small>
                            <div className="fw-bold">{item.count}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-7">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <h5 className="fw-bold mb-4">Daily Revenue Trend</h5>

              {revenueTrend.length === 0 ? (
                <p className="text-muted">No revenue recorded in this period.</p>
              ) : (
                <div className="d-flex align-items-end gap-3"
                  style={{ height: "220px", overflowX: "auto" }}>
                  {revenueTrend.map((item) => (
                    <div
                      key={item._id}
                      className="d-flex flex-column align-items-center justify-content-end"
                      style={{ minWidth: "65px", height: "100%", flex: 1 }}
                    >
                      <small className="fw-semibold mb-2 text-nowrap">
                        {formatCurrency(item.revenuePaise)}
                      </small>

                      <div
                        className="w-100 rounded-top"
                        style={{
                          height: `${Math.max(
                            (item.revenuePaise / maxRevenue) * 140,
                            5
                          )}px`,
                          background: "#2563eb",
                          minWidth: "25px",
                        }}
                        title={formatCurrency(item.revenuePaise)}
                      />

                      <small className="text-muted mt-2">
                        {new Date(`${item._id}T00:00:00`).toLocaleDateString(
                          "en-IN",
                          { day: "2-digit", month: "short" }
                        )}
                      </small>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Energy Trend */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <h5 className="fw-bold mb-4">Daily Energy Consumption</h5>

          {energyTrend.length === 0 ? (
            <p className="text-muted">No energy consumption recorded.</p>
          ) : (
            <div className="d-flex align-items-end gap-3"
              style={{ height: "220px", overflowX: "auto" }}>
              {energyTrend.map((item) => (
                <div
                  key={item.date}
                  className="d-flex flex-column align-items-center justify-content-end"
                  style={{ minWidth: "65px", height: "100%", flex: 1 }}
                >
                  <small className="fw-semibold mb-2">
                    {item.energyKWh.toFixed(2)} kWh
                  </small>

                  <div
                    className="w-100 rounded-top"
                    style={{
                      height: `${Math.max(
                        (item.energyKWh / maxEnergy) * 140,
                        5
                      )}px`,
                      background: "#16a34a",
                      minWidth: "25px",
                    }}
                  />

                  <small className="text-muted mt-2">
                    {new Date(`${item.date}T00:00:00`).toLocaleDateString(
                      "en-IN",
                      { day: "2-digit", month: "short" }
                    )}
                  </small>

                  <small className="text-muted">
                    {item.sessions} sessions
                  </small>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Station Performance */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <h5 className="fw-bold mb-3">Station Performance</h5>

          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th>Station</th>
                  <th>Location</th>
                  <th>Chargers</th>
                  <th>Available</th>
                  <th>Faulty</th>
                  <th>Sessions</th>
                  <th>Energy</th>
                  <th>Revenue</th>
                </tr>
              </thead>

              <tbody>
                {stationPerformance.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center text-muted py-4">
                      No assigned stations found.
                    </td>
                  </tr>
                ) : (
                  stationPerformance.map((station) => (
                    <tr key={station._id}>
                      <td>
                        <div className="fw-semibold">{station.name}</div>
                        <small className="text-muted">
                          {station.stationCode}
                        </small>
                      </td>
                      <td>{station.city || "N/A"}</td>
                      <td>{station.totalChargers}</td>
                      <td>
                        <span className="badge bg-success">
                          {station.availableChargers}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            station.faultyChargers > 0
                              ? "bg-danger"
                              : "bg-secondary"
                          }`}
                        >
                          {station.faultyChargers}
                        </span>
                      </td>
                      <td>{station.totalSessions}</td>
                      <td>{station.energyKWh.toFixed(2)} kWh</td>
                      <td className="fw-semibold">
                        {formatCurrency(station.collectedPaise)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Charging Sessions */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <h5 className="fw-bold mb-3">Recent Charging Sessions</h5>

          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th>Session</th>
                  <th>Customer</th>
                  <th>Station</th>
                  <th>Charger</th>
                  <th>Energy</th>
                  <th>Started At</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {recentSessions.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center text-muted py-4">
                      No charging sessions found.
                    </td>
                  </tr>
                ) : (
                  recentSessions.map((session) => (
                    <tr key={session._id}>
                      <td className="fw-semibold">
                        {session.sessionReference}
                      </td>
                      <td>
                        {session.userId?.name ||
                          (session.guestCustomerId ? "Guest Customer" : "N/A")}
                      </td>
                      <td>
                        {session.stationId?.stationCode || "N/A"}
                      </td>
                      <td>
                        {session.chargerId?.chargerCode || "N/A"}
                      </td>
                      <td>
                        {(session.energyConsumedWh / 1000).toFixed(2)} kWh
                      </td>
                      <td>{formatDate(session.startedAt)}</td>
                      <td>
                        <span
                          className={`badge ${
                            session.status === "COMPLETED"
                              ? "bg-success"
                              : session.status === "ACTIVE"
                              ? "bg-primary"
                              : "bg-secondary"
                          }`}
                        >
                          {session.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Maintenance */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <h5 className="fw-bold mb-3">Recent Maintenance Activity</h5>

          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th>Ticket</th>
                  <th>Station</th>
                  <th>Charger</th>
                  <th>Issue</th>
                  <th>Technician</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Reported At</th>
                </tr>
              </thead>

              <tbody>
                {recentMaintenance.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center text-muted py-4">
                      No maintenance tickets found.
                    </td>
                  </tr>
                ) : (
                  recentMaintenance.map((ticket) => (
                    <tr key={ticket._id}>
                      <td className="fw-semibold">{ticket.ticketNumber}</td>
                      <td>{ticket.stationId?.stationCode || "N/A"}</td>
                      <td>{ticket.chargerId?.chargerCode || "N/A"}</td>
                      <td>
                        <div className="fw-semibold">{ticket.title}</div>
                        <small className="text-muted">
                          {ticket.description}
                        </small>
                      </td>
                      <td>
                        {ticket.assignedTechnician?.name || "Not assigned"}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            ticket.priority === "CRITICAL"
                              ? "bg-danger"
                              : ticket.priority === "HIGH"
                              ? "bg-warning text-dark"
                              : "bg-secondary"
                          }`}
                        >
                          {ticket.priority}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            ticket.status === "RESOLVED" ||
                            ticket.status === "CLOSED"
                              ? "bg-success"
                              : ticket.status === "IN_PROGRESS"
                              ? "bg-primary"
                              : "bg-warning text-dark"
                          }`}
                        >
                          {ticket.status}
                        </span>
                      </td>
                      <td>{formatDate(ticket.reportedAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ManagerDashboard;
