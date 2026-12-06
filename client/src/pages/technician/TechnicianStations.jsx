
import { useEffect, useState } from "react";
import {
  MapPin,
  Clock,
  Zap,
  RefreshCw,
  Plug,
  AlertTriangle,
  CheckCircle,
  Wrench,
  Search
} from "lucide-react";

import api from "../../utils/api";

function TechnicianStations() {
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedStation, setSelectedStation] = useState(null);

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

  const getChargerCounts = (chargers = []) => ({
    total: chargers.length,
    available: chargers.filter(c => c.status === "AVAILABLE").length,
    charging: chargers.filter(c => c.status === "CHARGING").length,
    faulty: chargers.filter(c => c.status === "FAULTY").length,
    maintenance: chargers.filter(
      c => c.status === "UNDER_MAINTENANCE"
    ).length
  });

  const getStatusBadge = (status) => {
    const styles = {
      AVAILABLE: "bg-success-subtle text-success",
      CHARGING: "bg-primary-subtle text-primary",
      RESERVED: "bg-info-subtle text-info",
      FAULTY: "bg-danger-subtle text-danger",
      UNDER_MAINTENANCE: "bg-warning-subtle text-warning-emphasis",
      INACTIVE: "bg-secondary-subtle text-secondary"
    };

    return (
      <span className={`badge ${styles[status] || "bg-secondary"}`}>
        {status?.replaceAll("_", " ")}
      </span>
    );
  };

  const filteredStations = stations.filter(station => {
    const keyword = search.toLowerCase();

    return (
      station.name?.toLowerCase().includes(keyword) ||
      station.stationCode?.toLowerCase().includes(keyword) ||
      station.address?.city?.toLowerCase().includes(keyword)
    );
  });

  const totalChargers = stations.reduce(
    (sum, station) => sum + (station.chargers?.length || 0),
    0
  );

  const totalFaulty = stations.reduce(
    (sum, station) =>
      sum + (station.chargers || []).filter(
        c => ["FAULTY", "UNDER_MAINTENANCE"].includes(c.status)
      ).length,
    0
  );

  return (
    <div className="container-fluid px-0">

      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Assigned Stations</h3>
          <p className="text-muted mb-0">
            View your assigned EV charging stations and charger conditions.
          </p>
        </div>

        <button
          className="btn btn-outline-primary d-flex align-items-center gap-2"
          onClick={fetchStations}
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

      {/* Summary */}
      <div className="row g-3 mb-4">

        <div className="col-sm-6 col-xl-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-circle bg-primary bg-opacity-10 p-3">
                <MapPin className="text-primary" size={23} />
              </div>
              <div>
                <h4 className="fw-bold mb-0">{stations.length}</h4>
                <small className="text-muted">Assigned Stations</small>
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-circle bg-success bg-opacity-10 p-3">
                <Zap className="text-success" size={23} />
              </div>
              <div>
                <h4 className="fw-bold mb-0">{totalChargers}</h4>
                <small className="text-muted">Total Chargers</small>
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-circle bg-danger bg-opacity-10 p-3">
                <AlertTriangle className="text-danger" size={23} />
              </div>
              <div>
                <h4 className="fw-bold mb-0">{totalFaulty}</h4>
                <small className="text-muted">Faulty / Maintenance</small>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Search */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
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
              type="text"
              className="form-control ps-5"
              placeholder="Search station name, code or city..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Loading */}
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
          <p className="text-muted mt-2">Loading assigned stations...</p>
        </div>
      ) : filteredStations.length === 0 ? (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center py-5">
            <MapPin size={42} className="text-muted" />
            <h5 className="mt-3">
              {stations.length === 0
                ? "No assigned stations"
                : "No matching stations"}
            </h5>
            <p className="text-muted mb-0">
              {stations.length === 0
                ? "Stations assigned to you will appear here."
                : "Try another station name or city."}
            </p>
          </div>
        </div>
      ) : (

        /* Station Cards */
        <div className="row g-3">

          {filteredStations.map(station => {
            const counts = getChargerCounts(station.chargers);

            return (
              <div className="col-12 col-xl-6" key={station._id}>

                <div className="card border-0 shadow-sm h-100">

                  <div className="card-body">

                    {/* Station Header */}
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-3">

                      <div>
                        <small className="text-primary fw-semibold">
                          {station.stationCode}
                        </small>

                        <h5 className="fw-bold mb-1">
                          {station.name}
                        </h5>

                        <div className="text-muted small">
                          <MapPin size={14} className="me-1" />
                          {[
                            station.address?.street,
                            station.address?.city,
                            station.address?.state
                          ].filter(Boolean).join(", ")}
                        </div>
                      </div>

                      <span className="badge bg-success-subtle text-success">
                        Assigned
                      </span>

                    </div>

                    <hr />

                    {/* Operating Hours */}
                    <div className="d-flex align-items-center gap-2 mb-3">
                      <Clock size={17} className="text-muted" />

                      <span className="small text-muted">
                        Operating Hours:{" "}
                        <strong className="text-dark">
                          {station.operatingHours?.is24Hours
                            ? "24 Hours"
                            : `${station.operatingHours?.openTime || "--"} - ${station.operatingHours?.closeTime || "--"}`}
                        </strong>
                      </span>
                    </div>

                    {/* Charger Counts */}
                    <h6 className="fw-semibold mb-3">
                      Charger Overview
                    </h6>

                    <div className="row g-2 mb-3">

                      {[
                        {
                          label: "Total",
                          value: counts.total,
                          color: "secondary"
                        },
                        {
                          label: "Available",
                          value: counts.available,
                          color: "success"
                        },
                        {
                          label: "Charging",
                          value: counts.charging,
                          color: "primary"
                        },
                        {
                          label: "Faulty",
                          value: counts.faulty,
                          color: "danger"
                        },
                        {
                          label: "Maintenance",
                          value: counts.maintenance,
                          color: "warning"
                        }
                      ].map(item => (
                        <div className="col" key={item.label}>
                          <div className="bg-light rounded p-2 text-center h-100">
                            <h5 className={`fw-bold text-${item.color} mb-0`}>
                              {item.value}
                            </h5>
                            <small className="text-muted">
                              {item.label}
                            </small>
                          </div>
                        </div>
                      ))}

                    </div>

                    {/* Charger List */}
                    {station.chargers?.length > 0 ? (
                      <div className="border rounded p-3 mb-3">

                        <div className="d-flex justify-content-between mb-2">
                          <h6 className="fw-semibold mb-0">
                            Chargers
                          </h6>

                          <small className="text-muted">
                            {station.chargers.length} Units
                          </small>
                        </div>

                        {station.chargers.map(charger => (
                          <div
                            key={charger._id}
                            className="d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 border-bottom"
                          >
                            <div>
                              <div className="fw-semibold small">
                                <Plug size={14} className="me-1" />
                                {charger.chargerCode}
                              </div>

                              <small className="text-muted">
                                {charger.connectorType} · {charger.powerKW} kW
                              </small>
                            </div>

                            {getStatusBadge(charger.status)}
                          </div>
                        ))}

                      </div>
                    ) : (
                      <p className="text-muted small">
                        No chargers registered at this station.
                      </p>
                    )}

                    {/* Action */}
                    <button
                      className="btn btn-outline-primary btn-sm w-100"
                      onClick={() => setSelectedStation(station)}
                    >
                      View Station Details
                    </button>

                  </div>
                </div>
              </div>
            );
          })}

        </div>
      )}

      {/* Station Details Modal */}
      {selectedStation && (
        <div
          className="modal d-block"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content">

              <div className="modal-header">
                <div>
                  <small className="text-primary fw-semibold">
                    {selectedStation.stationCode}
                  </small>
                  <h5 className="modal-title fw-bold">
                    {selectedStation.name}
                  </h5>
                </div>

                <button
                  className="btn-close"
                  onClick={() => setSelectedStation(null)}
                />
              </div>

              <div className="modal-body">

                <h6 className="fw-semibold mb-3">Assigned Technicians</h6>

                {selectedStation.staff?.technicians?.length ? (
                  selectedStation.staff.technicians.map(technician => (
                    <div
                      key={technician._id}
                      className="border rounded p-3 mb-2"
                    >
                      <div className="fw-semibold">
                        {technician.name}
                      </div>
                      <small className="text-muted">
                        {technician.email}
                      </small>
                    </div>
                  ))
                ) : (
                  <p className="text-muted">No technician information available.</p>
                )}

                <hr />

                <h6 className="fw-semibold mb-3">Station Address</h6>

                <p className="text-muted">
                  {[
                    selectedStation.address?.street,
                    selectedStation.address?.city,
                    selectedStation.address?.state,
                    selectedStation.address?.postalCode,
                    selectedStation.address?.country
                  ].filter(Boolean).join(", ")}
                </p>

                <hr />

                <h6 className="fw-semibold mb-3">Charger Details</h6>

                {selectedStation.chargers?.map(charger => (
                  <div
                    key={charger._id}
                    className="border rounded p-3 mb-2 d-flex justify-content-between align-items-center"
                  >
                    <div>
                      <strong>{charger.chargerCode}</strong>
                      <div className="small text-muted">
                        {charger.connectorType} · {charger.powerKW} kW
                      </div>
                    </div>

                    {getStatusBadge(charger.status)}
                  </div>
                ))}

              </div>

              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={() => setSelectedStation(null)}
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

export default TechnicianStations;
