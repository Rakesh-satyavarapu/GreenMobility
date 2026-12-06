
import { useEffect, useState } from "react";
import {
  Activity,
  RefreshCw,
  Zap,
  MapPin,
  Calendar,
  Clock,
} from "lucide-react";
import api from "../../utils/api";
import "./css/ManagerChargingActivity.css";

function ManagerChargingActivity() {
  const [sessions, setSessions] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchChargingActivity = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/manager/dashboard");

      const dashboard = response.data.dashboard || {};

      setSessions(dashboard.recentSessions || []);
      setSummary(dashboard.summary || {});
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to load charging activity"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChargingActivity();
  }, []);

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

  const formatEnergy = (energyWh) => {
    return `${((energyWh || 0) / 1000).toFixed(2)} kWh`;
  };

  const formatDuration = (seconds) => {
    if (seconds === null || seconds === undefined) return "N/A";

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    return hours > 0
      ? `${hours}h ${minutes}m`
      : `${minutes}m`;
  };

  const formatCustomer = (session) => {
    if (session.userId?.name) {
      return session.userId.name;
    }

    if (session.guestCustomerId?.name) {
      return session.guestCustomerId.name;
    }

    return "Guest Customer";
  };

  const getStatusClass = (status) => {
    switch (status) {
      case "ACTIVE":
        return "activity-status-active";
      case "COMPLETED":
        return "activity-status-completed";
      case "INTERRUPTED":
        return "activity-status-interrupted";
      default:
        return "activity-status-default";
    }
  };

  if (loading) {
    return (
      <div className="manager-activity-loading">
        Loading charging activity...
      </div>
    );
  }

  return (
    <div className="manager-activity-page">
      <div className="manager-activity-header">
        <div>
          <h2>Charging Activity</h2>
          <p>
            Monitor charging sessions across your assigned stations.
          </p>
        </div>

        <button
          className="manager-activity-refresh"
          onClick={fetchChargingActivity}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="manager-activity-error">{error}</div>
      )}

      <div className="manager-activity-summary">
        <div className="manager-activity-stat">
          <Activity size={22} />
          <div>
            <span>Total Sessions</span>
            <h3>{summary.totalSessions || 0}</h3>
          </div>
        </div>

        <div className="manager-activity-stat">
          <Zap size={22} />
          <div>
            <span>Active Sessions</span>
            <h3>{summary.activeSessions || 0}</h3>
          </div>
        </div>

        <div className="manager-activity-stat">
          <Activity size={22} />
          <div>
            <span>Completed Sessions</span>
            <h3>{summary.completedSessions || 0}</h3>
          </div>
        </div>

        <div className="manager-activity-stat">
          <Zap size={22} />
          <div>
            <span>Total Energy</span>
            <h3>
              {(summary.totalEnergyKWh || 0).toFixed(2)} kWh
            </h3>
          </div>
        </div>
      </div>

      <div className="manager-activity-table-card">
        <div className="manager-activity-table-header">
          <h3>Recent Charging Sessions</h3>
          <span>Latest 8 sessions</span>
        </div>

        {sessions.length === 0 ? (
          <div className="manager-activity-empty">
            <Activity size={35} />
            <h3>No Charging Sessions</h3>
            <p>No recent charging activity found.</p>
          </div>
        ) : (
          <div className="manager-activity-table-wrapper">
            <table className="manager-activity-table">
              <thead>
                <tr>
                  <th>Session</th>
                  <th>Customer</th>
                  <th>Station</th>
                  <th>Charger</th>
                  <th>Energy</th>
                  <th>Duration</th>
                  <th>Started At</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {sessions.map((session) => (
                  <tr key={session._id}>
                    <td>
                      <strong>
                        {session.sessionReference || "N/A"}
                      </strong>
                    </td>

                    <td>{formatCustomer(session)}</td>

                    <td>
                      <div className="manager-activity-location">
                        <MapPin size={14} />
                        {session.stationId?.name || "N/A"}
                      </div>
                    </td>

                    <td>
                      {session.chargerId?.chargerCode || "N/A"}
                    </td>

                    <td>
                      {formatEnergy(session.energyConsumedWh)}
                    </td>

                    <td>
                      {formatDuration(session.durationSeconds)}
                    </td>

                    <td>
                      <div className="manager-activity-date">
                        <Calendar size={13} />
                        {formatDate(session.startedAt)}
                      </div>
                    </td>

                    <td>
                      <span
                        className={`manager-activity-status ${getStatusClass(
                          session.status
                        )}`}
                      >
                        {session.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default ManagerChargingActivity;
