
import { useEffect, useState } from "react";
import api from "../../utils/api";
import "./css/ManagerReports.css";

function ManagerReports() {
  const [report, setReport] = useState(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchReports = async () => {
    try {
      setLoading(true);
      setError("");

      const params = {};

      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const { data } = await api.get("/api/manager/dashboard", {
        params,
      });

      setReport(data.dashboard);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load reports"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const formatCurrency = (paise = 0) => {
    return `₹${(Number(paise) / 100).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const formatNumber = (value = 0) => {
    return Number(value || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    });
  };

  const getStationName = (station) => {
    return (
      station.stationName ||
      station.name ||
      station.station?.name ||
      station.stationId?.name ||
      "Unknown Station"
    );
  };

  const getStationCode = (station) => {
    return (
      station.stationCode ||
      station.station?.stationCode ||
      station.stationId?.stationCode ||
      "-"
    );
  };

  const downloadCSV = () => {
    if (!report) return;

    const rows = [
      ["Operations Manager Report"],
      ["Start Date", report.dateRange?.startDate || startDate || "-"],
      ["End Date", report.dateRange?.endDate || endDate || "-"],
      [],
      ["Overall Summary"],
      ["Total Stations", report.summary?.totalStations || 0],
      ["Total Chargers", report.summary?.totalChargers || 0],
      ["Completed Sessions", report.summary?.completedSessions || 0],
      ["Total Energy (kWh)", report.summary?.totalEnergyKWh || 0],
      ["Total Billed", formatCurrency(report.summary?.totalBilledPaise)],
      ["Total Collected", formatCurrency(report.summary?.totalCollectedPaise)],
      [],
      ["Station Performance"],
      [
        "Station Name",
        "Station Code",
        "Chargers",
        "Sessions",
        "Energy (kWh)",
        "Billed",
        "Collected",
      ],
      ...(report.stationPerformance || []).map((station) => [
        getStationName(station),
        getStationCode(station),
        station.totalChargers ?? station.chargers ?? 0,
        station.totalSessions ?? station.sessions ?? 0,
        station.totalEnergyKWh ?? station.energyKWh ?? 0,
        formatCurrency(station.totalBilledPaise ?? station.billedPaise),
        formatCurrency(station.totalCollectedPaise ?? station.collectedPaise),
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "manager-report.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="manager-reports-loading">Loading reports...</div>;
  }

  if (error) {
    return (
      <div className="manager-reports-page">
        <div className="manager-reports-error">{error}</div>
        <button onClick={fetchReports}>Retry</button>
      </div>
    );
  }

  const summary = report?.summary || {};
  const stations = report?.stationPerformance || [];

  return (
    <div className="manager-reports-page">
      <div className="manager-reports-header">
        <div>
          <h2>Reports & Analytics</h2>
          <p>Performance reports for your assigned stations</p>
        </div>

        <button
          className="manager-report-download"
          onClick={downloadCSV}
        >
          Download CSV
        </button>
      </div>

      {/* Date Filters */}
      <div className="manager-report-filters">
        <div>
          <label>Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>

        <div>
          <label>End Date</label>
          <input
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>

        <button onClick={fetchReports}>Apply Filter</button>

        <button
          className="manager-report-reset"
          onClick={() => {
            setStartDate("");
            setEndDate("");
            setTimeout(fetchReports, 0);
          }}
        >
          Reset
        </button>
      </div>

      {/* Overall Summary */}
      <h3 className="manager-report-section-title">Overall Summary</h3>

      <div className="manager-report-summary">
        <div className="manager-report-card">
          <span>Total Stations</span>
          <h2>{summary.totalStations || 0}</h2>
        </div>

        <div className="manager-report-card">
          <span>Total Chargers</span>
          <h2>{summary.totalChargers || 0}</h2>
        </div>

        <div className="manager-report-card">
          <span>Completed Sessions</span>
          <h2>{summary.completedSessions || 0}</h2>
        </div>

        <div className="manager-report-card">
          <span>Total Energy</span>
          <h2>{formatNumber(summary.totalEnergyKWh)} kWh</h2>
        </div>

        <div className="manager-report-card">
          <span>Total Billed</span>
          <h2>{formatCurrency(summary.totalBilledPaise)}</h2>
        </div>

        <div className="manager-report-card">
          <span>Total Collected</span>
          <h2>{formatCurrency(summary.totalCollectedPaise)}</h2>
        </div>
      </div>

      {/* Station Performance */}
      <div className="manager-report-table-section">
        <h3 className="manager-report-section-title">
          Station-wise Performance
        </h3>

        {stations.length === 0 ? (
          <p className="manager-report-empty">
            No station performance data available.
          </p>
        ) : (
          <div className="manager-report-table-wrapper">
            <table className="manager-report-table">
              <thead>
                <tr>
                  <th>Station</th>
                  <th>Station Code</th>
                  <th>Chargers</th>
                  <th>Sessions</th>
                  <th>Energy (kWh)</th>
                  <th>Billed</th>
                  <th>Collected</th>
                </tr>
              </thead>

              <tbody>
                {stations.map((station, index) => (
                  <tr key={station.stationId?._id || station.stationId || index}>
                    <td>{getStationName(station)}</td>
                    <td>{getStationCode(station)}</td>
                    <td>
                      {station.totalChargers ?? station.chargers ?? 0}
                    </td>
                    <td>
                      {station.totalSessions ?? station.sessions ?? 0}
                    </td>
                    <td>
                      {formatNumber(
                        station.totalEnergyKWh ?? station.energyKWh
                      )}
                    </td>
                    <td>
                      {formatCurrency(
                        station.totalBilledPaise ?? station.billedPaise
                      )}
                    </td>
                    <td>
                      {formatCurrency(
                        station.totalCollectedPaise ?? station.collectedPaise
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Revenue Trend */}
      <div className="manager-report-table-section">
        <h3 className="manager-report-section-title">Daily Revenue Report</h3>

        {(report?.revenueTrend || []).length === 0 ? (
          <p className="manager-report-empty">No revenue data available.</p>
        ) : (
          <div className="manager-report-table-wrapper">
            <table className="manager-report-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Revenue</th>
                </tr>
              </thead>

              <tbody>
                {report.revenueTrend.map((item, index) => (
                  <tr key={item._id || index}>
                    <td>{item._id || "-"}</td>
                    <td>{formatCurrency(item.revenuePaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Energy Trend */}
      <div className="manager-report-table-section">
        <h3 className="manager-report-section-title">Daily Energy Report</h3>

        {(report?.energyTrend || []).length === 0 ? (
          <p className="manager-report-empty">No energy data available.</p>
        ) : (
          <div className="manager-report-table-wrapper">
            <table className="manager-report-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Energy Consumed</th>
                  <th>Sessions</th>
                </tr>
              </thead>

              <tbody>
                {report.energyTrend.map((item, index) => (
                  <tr key={item.date || index}>
                    <td>{item.date || "-"}</td>
                    <td>{formatNumber(item.energyKWh)} kWh</td>
                    <td>{item.sessions || 0}</td>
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

export default ManagerReports;
