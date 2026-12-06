
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

function AdminStations() {
  const navigate = useNavigate();

  const [stations, setStations] = useState([]);
  const [chargers, setChargers] = useState([]);
  const [staffMembers, setStaffMembers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [expandedStation, setExpandedStation] = useState(null);

  // Fault reporting states
  const [selectedCharger, setSelectedCharger] = useState(null);
  const [reportingFault, setReportingFault] = useState(false);

  const [faultForm, setFaultForm] = useState({
    title: "",
    description: "",
    priority: "MEDIUM",
  });

  const fetchStations = async () => {
    try {
      setLoading(true);
      setError("");

      const [stationResponse, chargerResponse, staffResponse] =
        await Promise.all([
          api.get("/api/stations"),
          api.get("/api/chargers"),
          api.get("/api/admin/staff"),
        ]);

      setStations(
        stationResponse.data.stations ||
        stationResponse.data.data ||
        []
      );

      setChargers(
        chargerResponse.data.chargers ||
        chargerResponse.data.data ||
        []
      );

      setStaffMembers(
        staffResponse.data.staff ||
        staffResponse.data.users ||
        staffResponse.data.data ||
        []
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to load station information."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStations();
  }, []);

  // ==========================================
  // FAULT REPORTING
  // ==========================================

  const openFaultModal = (charger, station) => {
    setError("");
    setSuccess("");

    setSelectedCharger({
      ...charger,
      stationName: station.name,
      stationCode: station.stationCode,
    });

    setFaultForm({
      title: "",
      description: "",
      priority: "MEDIUM",
    });
  };

  const closeFaultModal = () => {
    if (reportingFault) return;

    setSelectedCharger(null);

    setFaultForm({
      title: "",
      description: "",
      priority: "MEDIUM",
    });
  };

  const handleFaultFormChange = (e) => {
    const { name, value } = e.target;

    setFaultForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleReportFault = async (e) => {
    e.preventDefault();

    if (!selectedCharger) return;

    const title = faultForm.title.trim();
    const description = faultForm.description.trim();

    if (!title || !description) {
      setError("Fault title and description are required.");
      return;
    }

    if (title.length > 120) {
      setError("Fault title cannot exceed 120 characters.");
      return;
    }

    if (description.length > 3000) {
      setError("Description cannot exceed 3000 characters.");
      return;
    }

    try {
      setReportingFault(true);
      setError("");
      setSuccess("");

      const response = await api.post(
        "/api/maintenance/report",
        {
          chargerId: selectedCharger._id,
          title,
          description,
          priority: faultForm.priority,
        }
      );

      const ticketNumber =
        response.data.ticket?.ticketNumber;

      setSuccess(
        `${response.data.message || "Fault reported successfully."}${
          ticketNumber ? ` Ticket Number: ${ticketNumber}` : ""
        }`
      );

      setSelectedCharger(null);

      setFaultForm({
        title: "",
        description: "",
        priority: "MEDIUM",
      });

      // Refresh charger status and station information
      await fetchStations();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to report charger fault."
      );
    } finally {
      setReportingFault(false);
    }
  };

  // ==========================================
  // SEARCH
  // ==========================================

  const filteredStations = useMemo(() => {
    const searchText = search.toLowerCase();

    return stations.filter((station) => {
      return (
        station.name?.toLowerCase().includes(searchText) ||
        station.stationCode?.toLowerCase().includes(searchText) ||
        station.address?.city?.toLowerCase().includes(searchText) ||
        station.address?.state?.toLowerCase().includes(searchText) ||
        station.address?.street?.toLowerCase().includes(searchText)
      );
    });
  }, [stations, search]);

  const activeStations = stations.filter(
    (station) => station.isActive
  ).length;

  const inactiveStations = stations.length - activeStations;

  // ==========================================
  // HELPERS
  // ==========================================

  const getAddress = (address) => {
    if (!address) return "—";

    return [
      address.street,
      address.city,
      address.state,
      address.postalCode,
    ].filter(Boolean).join(", ") || "—";
  };

  const getId = (item) => {
    if (!item) return null;

    return typeof item === "object" ? item._id : item;
  };

  const getStaffDetails = (staffReference) => {
    if (!staffReference) return null;

    if (
      typeof staffReference === "object" &&
      staffReference.name
    ) {
      return staffReference;
    }

    const staffId = getId(staffReference);

    return staffMembers.find(
      (member) => String(member._id) === String(staffId)
    ) || null;
  };

  const getStationChargers = (stationId) => {
    return chargers.filter((charger) => {
      const chargerStationId = getId(charger.stationId);

      return String(chargerStationId) === String(stationId);
    });
  };

  const getStatusClass = (status) => {
    const classes = {
      AVAILABLE: "bg-success",
      RESERVED: "bg-info",
      CHARGING: "bg-primary",
      FAULTY: "bg-danger",
      UNDER_MAINTENANCE: "bg-warning text-dark",
      INACTIVE: "bg-secondary",
    };

    return classes[status] || "bg-secondary";
  };

  const renderStaff = (references, emptyMessage) => {
    if (!references || references.length === 0) {
      return (
        <p className="text-muted small mb-0">
          {emptyMessage}
        </p>
      );
    }

    return (
      <div className="d-flex flex-column gap-2">
        {references.map((reference, index) => {
          const member = getStaffDetails(reference);

          return (
            <div
              key={getId(reference) || index}
              className="border rounded p-2"
            >
              <div className="fw-semibold">
                {member?.name || "Staff details unavailable"}
              </div>

              <small className="text-muted d-block">
                {member?.email || "Email unavailable"}
              </small>

              {member?.phone && (
                <small className="text-muted d-block">
                  {member.phone}
                </small>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // ==========================================
  // UI
  // ==========================================

  return (
    <div>
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h3 className="fw-bold mb-1">Charging Stations</h3>
          <p className="text-muted mb-0">
            View stations, chargers and assigned staff.
          </p>
        </div>

        <div className="d-flex gap-2">
          <button
            className="btn btn-outline-success"
            onClick={fetchStations}
            disabled={loading}
          >
            <i className="bi bi-arrow-clockwise me-2"></i>
            Refresh
          </button>

          <button
            className="btn btn-success"
            onClick={() => navigate("/admin/stations/create")}
          >
            <i className="bi bi-plus-lg me-2"></i>
            Add Station
          </button>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="alert alert-danger alert-dismissible">
          {error}
          <button
            type="button"
            className="btn-close"
            onClick={() => setError("")}
          ></button>
        </div>
      )}

      {success && (
        <div className="alert alert-success alert-dismissible">
          <i className="bi bi-check-circle me-2"></i>
          {success}

          <button
            type="button"
            className="btn-close"
            onClick={() => setSuccess("")}
          ></button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1">Total Stations</p>
              <h3 className="fw-bold mb-0">
                {stations.length}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1">Active Stations</p>
              <h3 className="fw-bold text-success mb-0">
                {activeStations}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1">Inactive Stations</p>
              <h3 className="fw-bold text-secondary mb-0">
                {inactiveStations}
              </h3>
            </div>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <input
            type="text"
            className="form-control"
            placeholder="Search station name, code or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Stations */}
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-success"></div>
          <p className="text-muted mt-2">
            Loading station information...
          </p>
        </div>
      ) : filteredStations.length === 0 ? (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center py-5">
            <i className="bi bi-ev-front fs-1 text-muted"></i>
            <h5 className="mt-3">No stations found</h5>
            <p className="text-muted mb-0">
              No stations match your search.
            </p>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {filteredStations.map((station, index) => {
            const staff = station.staff || {};

            const stationChargers =
              getStationChargers(station._id);

            const isExpanded =
              expandedStation === station._id;

            const operators = staff.operators || [];
            const technicians = staff.technicians || [];

            return (
              <div
                className="card border-0 shadow-sm"
                key={station._id}
              >
                <div className="card-body">

                  {/* Station Header */}
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded bg-success bg-opacity-10 text-success d-flex align-items-center justify-content-center"
                        style={{
                          width: "50px",
                          height: "50px",
                          fontSize: "24px",
                        }}
                      >
                        <i className="bi bi-ev-front"></i>
                      </div>

                      <div>
                        <h5 className="fw-bold mb-1">
                          {index + 1}. {station.name}
                        </h5>

                        <div className="text-muted small">
                          {station.stationCode} ·{" "}
                          {station.address?.city || "Unknown city"}
                        </div>
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <span
                        className={`badge ${
                          station.isActive
                            ? "bg-success"
                            : "bg-secondary"
                        }`}
                      >
                        {station.isActive ? "Active" : "Inactive"}
                      </span>

                      <span className="badge bg-light text-dark border">
                        {stationChargers.length} Chargers
                      </span>

                      <button
                        className="btn btn-sm btn-outline-primary"
                        onClick={() =>
                          navigate(
                            `/admin/stations/${station._id}/edit`
                          )
                        }
                      >
                        <i className="bi bi-pencil-square me-1"></i>
                        Manage
                      </button>

                      <button
                        className="btn btn-sm btn-success"
                        onClick={() =>
                          setExpandedStation(
                            isExpanded ? null : station._id
                          )
                        }
                      >
                        {isExpanded ? "Hide Details" : "View Details"}

                        <i
                          className={`bi ms-2 ${
                            isExpanded
                              ? "bi-chevron-up"
                              : "bi-chevron-down"
                          }`}
                        ></i>
                      </button>
                    </div>
                  </div>

                  {/* Expanded Details */}
                  {isExpanded && (
                    <div className="mt-4 pt-3 border-top">

                      {/* Station Information */}
                      <div className="mb-4">
                        <h6 className="fw-bold mb-3">
                          <i className="bi bi-geo-alt text-success me-2"></i>
                          Station Information
                        </h6>

                        <div className="row g-3">
                          <div className="col-md-8">
                            <small className="text-muted">
                              Address
                            </small>

                            <div className="fw-semibold">
                              {getAddress(station.address)}
                            </div>
                          </div>

                          <div className="col-md-4">
                            <small className="text-muted">
                              Country
                            </small>

                            <div className="fw-semibold">
                              {station.address?.country || "—"}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Chargers */}
                      <div className="mb-4">
                        <h6 className="fw-bold mb-3">
                          <i className="bi bi-lightning-charge text-warning me-2"></i>
                          Chargers ({stationChargers.length})
                        </h6>

                        {stationChargers.length === 0 ? (
                          <p className="text-muted small">
                            No chargers registered at this station.
                          </p>
                        ) : (
                          <div className="table-responsive">
                            <table className="table table-sm table-bordered align-middle">
                              <thead className="table-light">
                                <tr>
                                  <th>Charger Code</th>
                                  <th>Connector</th>
                                  <th>Power</th>
                                  <th>Status</th>
                                  <th>Action</th>
                                </tr>
                              </thead>

                              <tbody>
                                {stationChargers.map((charger) => (
                                  <tr key={charger._id}>
                                    <td className="fw-semibold">
                                      {charger.chargerCode}
                                    </td>

                                    <td>
                                      {charger.connectorType?.replaceAll(
                                        "_",
                                        " "
                                      )}
                                    </td>

                                    <td>
                                      {charger.powerKW} kW
                                    </td>

                                    <td>
                                      <span
                                        className={`badge ${getStatusClass(
                                          charger.status
                                        )}`}
                                      >
                                        {charger.status?.replaceAll(
                                          "_",
                                          " "
                                        )}
                                      </span>
                                    </td>

                                    <td>
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-outline-danger"
                                        onClick={() =>
                                          openFaultModal(
                                            charger,
                                            station
                                          )
                                        }
                                        disabled={
                                          !charger.isActive ||
                                          charger.status === "INACTIVE"
                                        }
                                      >
                                        <i className="bi bi-exclamation-triangle me-1"></i>
                                        Report Fault
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      {/* Assigned Staff */}
                      <h6 className="fw-bold mb-3">
                        <i className="bi bi-people text-primary me-2"></i>
                        Assigned Staff
                      </h6>

                      <div className="row g-3">
                        <div className="col-md-4">
                          <div className="border rounded p-3 h-100">
                            <h6 className="fw-bold">
                              <i className="bi bi-person-badge me-2 text-primary"></i>
                              Operators ({operators.length})
                            </h6>

                            {renderStaff(
                              operators,
                              "No operators assigned."
                            )}
                          </div>
                        </div>

                        <div className="col-md-4">
                          <div className="border rounded p-3 h-100">
                            <h6 className="fw-bold">
                              <i className="bi bi-tools me-2 text-warning"></i>
                              Technicians ({technicians.length})
                            </h6>

                            {renderStaff(
                              technicians,
                              "No technicians assigned."
                            )}
                          </div>
                        </div>

                        <div className="col-md-4">
                          <div className="border rounded p-3 h-100">
                            <h6 className="fw-bold">
                              <i className="bi bi-person-workspace me-2 text-success"></i>
                              Operations Manager
                            </h6>

                            {staff.operationsManager ? (
                              renderStaff(
                                [staff.operationsManager],
                                ""
                              )
                            ) : (
                              <p className="text-muted small mb-0">
                                No manager assigned.
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-end mt-3">
                        <button
                          className="btn btn-outline-primary btn-sm"
                          onClick={() =>
                            navigate(
                              `/admin/stations/${station._id}/edit`
                            )
                          }
                        >
                          <i className="bi bi-person-gear me-2"></i>
                          Manage Station & Assign Staff
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =====================================
          REPORT FAULT MODAL
      ===================================== */}

      {selectedCharger && (
        <>
          <div
            className="modal fade show"
            style={{ display: "block" }}
            tabIndex="-1"
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content border-0 shadow">

                <form onSubmit={handleReportFault}>
                  <div className="modal-header bg-danger text-white">
                    <div>
                      <h5 className="modal-title fw-bold">
                        <i className="bi bi-exclamation-triangle me-2"></i>
                        Report Charger Fault
                      </h5>

                      <small>
                        Create a maintenance ticket for this charger.
                      </small>
                    </div>

                    <button
                      type="button"
                      className="btn-close btn-close-white"
                      onClick={closeFaultModal}
                      disabled={reportingFault}
                    ></button>
                  </div>

                  <div className="modal-body">

                    {/* Charger Details */}
                    <div className="bg-light rounded p-3 mb-3">
                      <div className="row g-2">
                        <div className="col-6">
                          <small className="text-muted">
                            Charger Code
                          </small>

                          <div className="fw-bold">
                            {selectedCharger.chargerCode}
                          </div>
                        </div>

                        <div className="col-6">
                          <small className="text-muted">
                            Current Status
                          </small>

                          <div>
                            <span
                              className={`badge ${getStatusClass(
                                selectedCharger.status
                              )}`}
                            >
                              {selectedCharger.status?.replaceAll(
                                "_",
                                " "
                              )}
                            </span>
                          </div>
                        </div>

                        <div className="col-12">
                          <small className="text-muted">
                            Station
                          </small>

                          <div className="fw-semibold">
                            {selectedCharger.stationName}
                          </div>

                          <small className="text-muted">
                            {selectedCharger.stationCode}
                          </small>
                        </div>
                      </div>
                    </div>

                    {/* Fault Title */}
                    <div className="mb-3">
                      <label className="form-label fw-semibold">
                        Fault Title <span className="text-danger">*</span>
                      </label>

                      <input
                        type="text"
                        name="title"
                        className="form-control"
                        placeholder="Example: Charging connector damaged"
                        value={faultForm.title}
                        onChange={handleFaultFormChange}
                        maxLength={120}
                        required
                      />

                      <small className="text-muted">
                        {faultForm.title.length}/120 characters
                      </small>
                    </div>

                    {/* Description */}
                    <div className="mb-3">
                      <label className="form-label fw-semibold">
                        Fault Description <span className="text-danger">*</span>
                      </label>

                      <textarea
                        name="description"
                        className="form-control"
                        rows="4"
                        placeholder="Describe the charger problem..."
                        value={faultForm.description}
                        onChange={handleFaultFormChange}
                        maxLength={3000}
                        required
                      ></textarea>

                      <small className="text-muted">
                        {faultForm.description.length}/3000 characters
                      </small>
                    </div>

                    {/* Priority */}
                    <div className="mb-2">
                      <label className="form-label fw-semibold">
                        Priority
                      </label>

                      <select
                        name="priority"
                        className="form-select"
                        value={faultForm.priority}
                        onChange={handleFaultFormChange}
                      >
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                        <option value="CRITICAL">Critical</option>
                      </select>
                    </div>

                    {error && (
                      <div className="alert alert-danger mt-3 mb-0">
                        {error}
                      </div>
                    )}

                    <div className="alert alert-info small mt-3 mb-0">
                      <i className="bi bi-info-circle me-2"></i>
                      Submitting this form creates a maintenance ticket
                      and automatically updates the charger's status.
                    </div>
                  </div>

                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={closeFaultModal}
                      disabled={reportingFault}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="btn btn-danger"
                      disabled={reportingFault}
                    >
                      {reportingFault ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-2"></span>
                          Creating Ticket...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-send me-2"></i>
                          Report Fault
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>

          <div
            className="modal-backdrop fade show"
            onClick={closeFaultModal}
          ></div>
        </>
      )}
    </div>
  );
}

export default AdminStations;
