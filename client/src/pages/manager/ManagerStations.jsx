import { useEffect, useState } from "react";
import { MapPin, Zap, Users, Clock, RefreshCw } from "lucide-react";
import "./css/ManagerStations.css";
import api from "../../utils/api";

function ManagerStations() {
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchStations = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(
        "/api/stations/my-assigned-stations"
      );

      setStations(response.data.stations || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to load assigned stations"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStations();
  }, []);

  const getStatusClass = (status) => {
    switch (status) {
      case "AVAILABLE":
        return "status-available";
      case "CHARGING":
        return "status-charging";
      case "RESERVED":
        return "status-reserved";
      case "FAULTY":
        return "status-faulty";
      case "UNDER_MAINTENANCE":
        return "status-maintenance";
      default:
        return "status-inactive";
    }
  };

  if (loading) {
    return (
      <div className="manager-loading">
        Loading assigned stations...
      </div>
    );
  }

  return (
    <div className="manager-stations-page">
      <div className="manager-page-header">
        <div>
          <h2>My Assigned Stations</h2>
          <p>Monitor stations assigned to you.</p>
        </div>

        <button
          className="manager-refresh-btn"
          onClick={fetchStations}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="manager-error">
          {error}
        </div>
      )}

      {!error && stations.length === 0 ? (
        <div className="manager-empty">
          <MapPin size={35} />
          <h3>No Assigned Stations</h3>
          <p>
            No stations have been assigned to your account yet.
          </p>
        </div>
      ) : (
        <div className="manager-station-grid">
          {stations.map((station) => (
            <div className="manager-station-card" key={station._id}>
              <div className="manager-station-header">
                <div>
                  <h3>{station.name}</h3>
                  <span>{station.stationCode}</span>
                </div>

                <span className="manager-station-active">
                  {station.isActive ? "ACTIVE" : "INACTIVE"}
                </span>
              </div>

              <div className="manager-station-info">
                <p>
                  <MapPin size={16} />
                  {[
                    station.address?.street,
                    station.address?.area,
                    station.address?.city,
                    station.address?.state,
                  ]
                    .filter(Boolean)
                    .join(", ") || "Address not available"}
                </p>

                <p>
                  <Clock size={16} />
                  {station.operatingHours?.openTime || "--"} -{" "}
                  {station.operatingHours?.closeTime || "--"}
                </p>
              </div>

              <div className="manager-station-section">
                <h4>
                  <Zap size={17} />
                  Chargers ({station.chargers?.length || 0})
                </h4>

                {station.chargers?.length > 0 ? (
                  <div className="manager-charger-list">
                    {station.chargers.map((charger) => (
                      <div
                        className="manager-charger-item"
                        key={charger._id}
                      >
                        <div>
                          <strong>{charger.chargerCode}</strong>
                          <small>
                            {charger.connectorType} ·{" "}
                            {charger.powerKW} kW
                          </small>
                        </div>

                        <span
                          className={`manager-status ${getStatusClass(
                            charger.status
                          )}`}
                        >
                          {charger.status?.replaceAll("_", " ")}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="manager-muted">
                    No chargers available.
                  </p>
                )}
              </div>
            <div className="manager-station-section">
            <h4>
                <Users size={17} />
                Assigned Staff
            </h4>

            <div className="manager-staff-group">
                <strong>Station Operators</strong>

                {station.staff?.operators?.length > 0 ? (
                station.staff.operators.map((operator) => (
                    <div className="manager-staff-person" key={operator._id}>
                    <span>{operator.name}--{operator.email}</span>
                    </div>
                ))
                ) : (
                <p> No operators assigned</p>
                )}
            </div>

            <div className="manager-staff-group">
                <strong>Maintenance Technicians</strong>

                {station.staff?.technicians?.length > 0 ? (
                station.staff.technicians.map((technician) => (
                    <div className="manager-staff-person" key={technician._id}>
                    <span>{technician.name}--{technician.email}</span>
                    </div>
                ))
                ) : (
                <p>No technicians assigned</p>
                )}
            </div>
            </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ManagerStations;
