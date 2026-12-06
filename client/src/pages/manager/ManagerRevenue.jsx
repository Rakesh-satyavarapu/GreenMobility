
import { useEffect, useState } from "react";
import {
  IndianRupee,
  TrendingUp,
  Zap,
  RefreshCw,
  MapPin,
} from "lucide-react";
import api from "../../utils/api";
import "./css/ManagerRevenue.css";

function ManagerRevenue() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchRevenue = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/manager/dashboard");

      setDashboard(response.data.dashboard || {});
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to load revenue information"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRevenue();
  }, []);

  const formatCurrency = (paise) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format((paise || 0) / 100);
  };

  const revenueTrend = dashboard?.revenueTrend || [];
  const stationPerformance = dashboard?.stationPerformance || [];
  const summary = dashboard?.summary || {};

  const maxRevenue = Math.max(
    ...revenueTrend.map((item) => item.revenuePaise || 0),
    1
  );

  if (loading) {
    return (
      <div className="manager-revenue-loading">
        Loading revenue information...
      </div>
    );
  }

  return (
    <div className="manager-revenue-page">
      <div className="manager-revenue-header">
        <div>
          <h2>Revenue Overview</h2>
          <p>
            Monitor billing, collections and station-wise revenue.
          </p>
        </div>

        <button
          className="manager-revenue-refresh"
          onClick={fetchRevenue}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="manager-revenue-error">{error}</div>
      )}

      <div className="manager-revenue-summary">
        <div className="manager-revenue-card">
          <div className="manager-revenue-icon">
            <IndianRupee size={22} />
          </div>
          <div>
            <span>Total Billed</span>
            <h3>{formatCurrency(summary.totalBilledPaise)}</h3>
          </div>
        </div>

        <div className="manager-revenue-card">
          <div className="manager-revenue-icon collected">
            <TrendingUp size={22} />
          </div>
          <div>
            <span>Total Collected</span>
            <h3>{formatCurrency(summary.totalCollectedPaise)}</h3>
          </div>
        </div>

        <div className="manager-revenue-card">
          <div className="manager-revenue-icon energy">
            <Zap size={22} />
          </div>
          <div>
            <span>Energy Consumed</span>
            <h3>
              {(summary.totalEnergyKWh || 0).toFixed(2)} kWh
            </h3>
          </div>
        </div>

        <div className="manager-revenue-card">
          <div className="manager-revenue-icon sessions">
            <TrendingUp size={22} />
          </div>
          <div>
            <span>Completed Sessions</span>
            <h3>{summary.completedSessions || 0}</h3>
          </div>
        </div>
      </div>

      <div className="manager-revenue-section">
        <div className="manager-revenue-section-header">
          <h3>Revenue Trend</h3>
          <span>Daily collected revenue</span>
        </div>

        {revenueTrend.length === 0 ? (
          <div className="manager-revenue-empty">
            No revenue data available.
          </div>
        ) : (
          <div className="manager-revenue-chart">
            {revenueTrend.map((item) => {
              const height = Math.max(
                (item.revenuePaise / maxRevenue) * 100,
                4
              );

              return (
                <div
                  className="manager-revenue-bar-group"
                  key={item._id}
                >
                  <strong>
                    {formatCurrency(item.revenuePaise)}
                  </strong>

                  <div className="manager-revenue-bar-container">
                    <div
                      className="manager-revenue-bar"
                      style={{ height: `${height}%` }}
                    />
                  </div>

                  <span>{item._id}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="manager-revenue-section">
        <div className="manager-revenue-section-header">
          <h3>Station-wise Revenue</h3>
          <span>Performance of assigned stations</span>
        </div>

        {stationPerformance.length === 0 ? (
          <div className="manager-revenue-empty">
            No station revenue information available.
          </div>
        ) : (
          <div className="manager-revenue-table-wrapper">
            <table className="manager-revenue-table">
              <thead>
                <tr>
                  <th>Station</th>
                  <th>Sessions</th>
                  <th>Energy</th>
                  <th>Billed</th>
                  <th>Collected</th>
                </tr>
              </thead>

              <tbody>
                {stationPerformance.map((station) => (
                  <tr key={station.stationId}>
                    <td>
                      <div className="manager-revenue-station">
                        <MapPin size={15} />
                        <div>
                          <strong>{station.stationName}</strong>
                          <small>{station.stationCode}</small>
                        </div>
                      </div>
                    </td>

                    <td>{station.sessions || 0}</td>

                    <td>
                      {(station.energyKWh || 0).toFixed(2)} kWh
                    </td>

                    <td>
                      {formatCurrency(station.billedPaise)}
                    </td>

                    <td>
                      <strong>
                        {formatCurrency(station.collectedPaise)}
                      </strong>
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

export default ManagerRevenue;
