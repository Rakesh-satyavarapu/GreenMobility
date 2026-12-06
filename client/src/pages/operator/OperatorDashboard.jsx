
import { useEffect, useMemo, useState } from "react";
import {
  MapPin,
  Zap,
  Activity,
  AlertTriangle,
  CheckCircle,
  Clock,
  RefreshCw,
  Plus,
  X,
  Loader2,
  Gauge,
  Plug,
  Building2,
  CalendarClock,
} from "lucide-react";

import api from "../../utils/api";
import "./css/OperatorDashboard.css";

function OperatorDashboard() {
  const [stations, setStations] = useState([]);
  const [selectedStationId, setSelectedStationId] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [showFaultModal, setShowFaultModal] = useState(false);
  const [selectedCharger, setSelectedCharger] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [formError, setFormError] = useState("");

  const [faultForm, setFaultForm] = useState({
    title: "",
    description: "",
    priority: "MEDIUM",
  });

  // =====================================
  // FETCH ASSIGNED STATIONS
  // =====================================

  const fetchStations = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await api.get(
        "/api/stations/my-assigned-stations"
      );

      const stationList = response.data.stations || [];

      setStations(stationList);

      setSelectedStationId((previousId) => {
        const stillExists = stationList.some(
          (station) => station._id === previousId
        );

        return stillExists
          ? previousId
          : stationList[0]?._id || "";
      });
    } catch (err) {
      console.error("Fetch assigned stations error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load your assigned stations"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStations();
  }, []);

  // =====================================
  // SELECTED STATION
  // =====================================

  const selectedStation = useMemo(() => {
    return stations.find(
      (station) => station._id === selectedStationId
    );
  }, [stations, selectedStationId]);

  const chargers = selectedStation?.chargers || [];

  // =====================================
  // CHARGER STATISTICS
  // =====================================

  const stats = useMemo(() => {
    return {
      total: chargers.length,

      available: chargers.filter(
        (charger) => charger.status === "AVAILABLE"
      ).length,

      charging: chargers.filter(
        (charger) => charger.status === "CHARGING"
      ).length,

      reserved: chargers.filter(
        (charger) => charger.status === "RESERVED"
      ).length,

      faulty: chargers.filter(
        (charger) => charger.status === "FAULTY"
      ).length,

      maintenance: chargers.filter(
        (charger) => charger.status === "UNDER_MAINTENANCE"
      ).length,

      inactive: chargers.filter(
        (charger) => charger.status === "INACTIVE"
      ).length,
    };
  }, [chargers]);

  // =====================================
  // REPORT FAULT MODAL
  // =====================================

  const openFaultModal = (charger) => {
    setSelectedCharger(charger);

    setFaultForm({
      title: "",
      description: "",
      priority: "MEDIUM",
    });

    setFormError("");
    setShowFaultModal(true);
  };

  const closeFaultModal = () => {
    if (submitting) return;

    setShowFaultModal(false);
    setSelectedCharger(null);
    setFormError("");
  };

  const handleFaultChange = (e) => {
    const { name, value } = e.target;

    setFaultForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // =====================================
  // REPORT CHARGER FAULT
  // =====================================

  const handleReportFault = async (e) => {
    e.preventDefault();

    if (!selectedCharger) return;

    if (!faultForm.title.trim() || !faultForm.description.trim()) {
      setFormError("Please enter the fault title and description");
      return;
    }

    try {
      setSubmitting(true);
      setFormError("");

      const response = await api.post(
        "/api/maintenance/report",
        {
          chargerId: selectedCharger._id,
          title: faultForm.title.trim(),
          description: faultForm.description.trim(),
          priority: faultForm.priority,
        }
      );

      setSuccessMessage(
        response.data.message ||
        "Maintenance ticket created successfully"
      );

      setShowFaultModal(false);
      setSelectedCharger(null);

      await fetchStations(true);
    } catch (err) {
      console.error("Report charger fault error:", err);

      setFormError(
        err.response?.data?.message ||
        "Unable to report charger fault"
      );
    } finally {
      setSubmitting(false);
    }
  };

  // =====================================
  // HELPERS
  // =====================================

  const getStatusClass = (status) => {
    const statusClasses = {
      AVAILABLE: "available",
      CHARGING: "charging",
      RESERVED: "reserved",
      FAULTY: "faulty",
      UNDER_MAINTENANCE: "maintenance",
      INACTIVE: "inactive",
    };

    return statusClasses[status] || "inactive";
  };

  const formatStatus = (status) => {
    return status
      ?.replaceAll("_", " ")
      ?.toLowerCase()
      ?.replace(/\b\w/g, (char) => char.toUpperCase());
  };

  // =====================================
  // LOADING
  // =====================================

  if (loading) {
    return (
      <div className="operator-loading">
        <Loader2 className="spin" size={32} />
        <p>Loading your station console...</p>
      </div>
    );
  }

  // =====================================
  // ERROR
  // =====================================

  if (error && stations.length === 0) {
    return (
      <div className="operator-error">
        <AlertTriangle size={32} />
        <h3>Unable to load station console</h3>
        <p>{error}</p>

        <button onClick={() => fetchStations()}>
          <RefreshCw size={16} />
          Try Again
        </button>
      </div>
    );
  }

  // =====================================
  // NO ASSIGNED STATIONS
  // =====================================

  if (stations.length === 0) {
    return (
      <div className="operator-empty">
        <Building2 size={45} />
        <h2>No Assigned Stations</h2>
        <p>
          You are not currently assigned to any active charging station.
          Contact your administrator.
        </p>

        <button onClick={() => fetchStations(true)}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>
    );
  }

  // =====================================
  // MAIN CONSOLE
  // =====================================

  return (
    <div className="operator-dashboard">

      {/* PAGE HEADER */}

      <div className="operator-page-header">
        <div>
          <h1>Station Console</h1>
          <p>
            Monitor your assigned stations and manage charging operations.
          </p>
        </div>

        <button
          className="operator-refresh-button"
          onClick={() => fetchStations(true)}
          disabled={refreshing}
        >
          <RefreshCw
            size={16}
            className={refreshing ? "spin" : ""}
          />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* SUCCESS MESSAGE */}

      {successMessage && (
        <div className="operator-success-message">
          <CheckCircle size={18} />
          <span>{successMessage}</span>

          <button onClick={() => setSuccessMessage("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* STATION SELECTOR */}

      <div className="operator-station-selector">
        <div className="station-selector-heading">
          <Building2 size={20} />
          <div>
            <h3>My Assigned Stations</h3>
            <p>
              {stations.length} station
              {stations.length !== 1 ? "s" : ""} assigned to you
            </p>
          </div>
        </div>

        <select
          value={selectedStationId}
          onChange={(e) => setSelectedStationId(e.target.value)}
        >
          {stations.map((station) => (
            <option key={station._id} value={station._id}>
              {station.name} ({station.stationCode})
            </option>
          ))}
        </select>
      </div>

      {/* STATION INFORMATION */}

      {selectedStation && (
        <>
          <div className="operator-station-card">
            <div className="station-card-main">
              <div className="station-card-icon">
                <Zap size={26} />
              </div>

              <div>
                <span className="station-code">
                  {selectedStation.stationCode}
                </span>

                <h2>{selectedStation.name}</h2>

                <p>
                  <MapPin size={15} />
                  {[
                    selectedStation.address?.street,
                    selectedStation.address?.city,
                    selectedStation.address?.state,
                    selectedStation.address?.postalCode,
                  ]
                    .filter(Boolean)
                    .join(", ") || "Address not available"}
                </p>
              </div>
            </div>

            <div className="station-operating-hours">
              <Clock size={17} />

              <div>
                <span>Operating Hours</span>
                <strong>
                  {selectedStation.operatingHours?.is24Hours
                    ? "24 Hours"
                    : `${selectedStation.operatingHours?.openTime || "--"} - ${
                        selectedStation.operatingHours?.closeTime || "--"
                      }`}
                </strong>
              </div>
            </div>
          </div>

          {/* STATISTICS */}

          <div className="operator-section-heading">
            <div>
              <h2>Charger Overview</h2>
              <p>Current charger status at this station</p>
            </div>
          </div>

          <div className="operator-stats-grid">

            <div className="operator-stat-card">
              <div className="stat-icon total">
                <Plug size={21} />
              </div>
              <div>
                <span>Total Chargers</span>
                <h3>{stats.total}</h3>
              </div>
            </div>

            <div className="operator-stat-card">
              <div className="stat-icon available">
                <CheckCircle size={21} />
              </div>
              <div>
                <span>Available</span>
                <h3>{stats.available}</h3>
              </div>
            </div>

            <div className="operator-stat-card">
              <div className="stat-icon charging">
                <Zap size={21} />
              </div>
              <div>
                <span>Charging</span>
                <h3>{stats.charging}</h3>
              </div>
            </div>

            <div className="operator-stat-card">
              <div className="stat-icon reserved">
                <CalendarClock size={21} />
              </div>
              <div>
                <span>Reserved</span>
                <h3>{stats.reserved}</h3>
              </div>
            </div>

            <div className="operator-stat-card">
              <div className="stat-icon faulty">
                <AlertTriangle size={21} />
              </div>
              <div>
                <span>Faulty</span>
                <h3>{stats.faulty}</h3>
              </div>
            </div>

            <div className="operator-stat-card">
              <div className="stat-icon maintenance">
                <Activity size={21} />
              </div>
              <div>
                <span>Under Maintenance</span>
                <h3>{stats.maintenance}</h3>
              </div>
            </div>

          </div>

          {/* CHARGER LIST */}

          <div className="operator-section-heading charger-heading">
            <div>
              <h2>Station Chargers</h2>
              <p>
                Manage and monitor individual charging points
              </p>
            </div>

            <span className="charger-count">
              {chargers.length} Chargers
            </span>
          </div>

          {chargers.length === 0 ? (
            <div className="operator-no-chargers">
              <Plug size={35} />
              <h3>No Chargers Found</h3>
              <p>This station does not have any active chargers.</p>
            </div>
          ) : (
            <div className="operator-charger-grid">
              {chargers.map((charger) => {
                const canReportFault = [
                  "AVAILABLE",
                  "CHARGING",
                  "RESERVED",
                ].includes(charger.status);

                return (
                  <div className="operator-charger-card" key={charger._id}>

                    <div className="charger-card-top">
                      <div className="charger-icon">
                        <Zap size={22} />
                      </div>

                      <span
                        className={`charger-status ${getStatusClass(
                          charger.status
                        )}`}
                      >
                        {formatStatus(charger.status)}
                      </span>
                    </div>

                    <h3>{charger.chargerCode}</h3>

                    <div className="charger-details">
                      <div>
                        <span>Connector</span>
                        <strong>{charger.connectorType}</strong>
                      </div>

                      <div>
                        <span>Power Output</span>
                        <strong>
                          <Gauge size={14} />
                          {charger.powerKW} kW
                        </strong>
                      </div>
                    </div>

                    {canReportFault ? (
                      <button
                        className="report-fault-button"
                        onClick={() => openFaultModal(charger)}
                      >
                        <AlertTriangle size={16} />
                        Report Fault
                      </button>
                    ) : (
                      <div className="charger-action-disabled">
                        {charger.status === "FAULTY"
                          ? "Fault already reported"
                          : charger.status === "UNDER_MAINTENANCE"
                          ? "Maintenance in progress"
                          : "Charger unavailable"}
                      </div>
                    )}

                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* REPORT FAULT MODAL */}

      {showFaultModal && selectedCharger && (
        <div
          className="operator-modal-overlay"
          onClick={closeFaultModal}
        >
          <div
            className="operator-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="operator-modal-header">
              <div>
                <h2>Report Charger Fault</h2>
                <p>
                  Charger: <strong>{selectedCharger.chargerCode}</strong>
                </p>
              </div>

              <button
                onClick={closeFaultModal}
                disabled={submitting}
                aria-label="Close modal"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleReportFault}>

              <div className="operator-form-group">
                <label>Fault Title *</label>
                <input
                  type="text"
                  name="title"
                  placeholder="Example: Charging connector damaged"
                  value={faultForm.title}
                  onChange={handleFaultChange}
                  maxLength={120}
                  required
                />
              </div>

              <div className="operator-form-group">
                <label>Fault Description *</label>
                <textarea
                  name="description"
                  placeholder="Describe the charger problem..."
                  value={faultForm.description}
                  onChange={handleFaultChange}
                  maxLength={3000}
                  rows={4}
                  required
                />
              </div>

              <div className="operator-form-group">
                <label>Priority</label>
                <select
                  name="priority"
                  value={faultForm.priority}
                  onChange={handleFaultChange}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>

              {formError && (
                <div className="operator-form-error">
                  <AlertTriangle size={16} />
                  {formError}
                </div>
              )}

              <div className="operator-modal-actions">
                <button
                  type="button"
                  className="cancel-fault-button"
                  onClick={closeFaultModal}
                  disabled={submitting}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="submit-fault-button"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="spin" />
                      Reporting...
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={16} />
                      Submit Fault
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default OperatorDashboard;
