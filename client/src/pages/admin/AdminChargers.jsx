
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

function AdminChargers() {
  const navigate = useNavigate();

  const [chargers, setChargers] = useState([]);
  const [maintenanceTickets, setMaintenanceTickets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [ticketsLoaded, setTicketsLoaded] = useState(false);

  const [error, setError] = useState("");
  const [ticketLoadError, setTicketLoadError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [statusDrafts, setStatusDrafts] = useState({});
  const [actionLoading, setActionLoading] = useState("");

  // Fault reporting
  const [selectedCharger, setSelectedCharger] = useState(null);
  const [reportingFault, setReportingFault] = useState(false);

  const [faultForm, setFaultForm] = useState({
    title: "",
    description: "",
    priority: "MEDIUM",
  });

  // ==========================================
  // COMMON HELPERS
  // ==========================================

  const getId = (item) => {
    if (!item) return null;
    return typeof item === "object" ? item._id : item;
  };

  // ==========================================
  // FETCH MAINTENANCE TICKETS
  // ==========================================

  const fetchMaintenanceTickets = async () => {
    setTicketsLoaded(false);
    setTicketLoadError("");

    try {
      // Admin maintenance route supports pagination.
      const firstResponse = await api.get("/api/maintenance", {
        params: {
          page: 1,
          limit: 100,
        },
      });

      const firstTickets = firstResponse.data.tickets || [];
      const totalPages = firstResponse.data.totalPages || 1;

      let allTickets = [...firstTickets];

      // Fetch remaining pages if there are more than 100 tickets.
      if (totalPages > 1) {
        const remainingRequests = [];

        for (let page = 2; page <= totalPages; page++) {
          remainingRequests.push(
            api.get("/api/maintenance", {
              params: {
                page,
                limit: 100,
              },
            })
          );
        }

        const remainingResponses = await Promise.all(
          remainingRequests
        );

        remainingResponses.forEach((response) => {
          allTickets = allTickets.concat(
            response.data.tickets || []
          );
        });
      }

      setMaintenanceTickets(allTickets);
      setTicketsLoaded(true);
    } catch (err) {
      setMaintenanceTickets([]);
      setTicketsLoaded(false);

      setTicketLoadError(
        err.response?.data?.message ||
        "Unable to verify existing maintenance tickets."
      );
    }
  };

  // ==========================================
  // FETCH CHARGERS
  // ==========================================

  const fetchChargers = async () => {
    try {
      setLoading(true);
      setError("");

      const [chargerResult] = await Promise.all([
        api.get("/api/chargers"),
        fetchMaintenanceTickets(),
      ]);

      setChargers(
        chargerResult.data.chargers ||
        chargerResult.data.data ||
        []
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to load chargers."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChargers();
  }, []);

  // ==========================================
  // CHECK EXISTING MAINTENANCE TICKET
  // ==========================================

  const getActiveMaintenanceTicket = (chargerId) => {
    return maintenanceTickets.find((ticket) => {
      const ticketChargerId = getId(ticket.chargerId);

      return (
        String(ticketChargerId) === String(chargerId) &&
        ["OPEN", "IN_PROGRESS", "RESOLVED"].includes(
          ticket.status
        )
      );
    });
  };

  const hasActiveMaintenanceTicket = (chargerId) => {
    return Boolean(
      getActiveMaintenanceTicket(chargerId)
    );
  };

  // ==========================================
  // STATUS HELPERS
  // ==========================================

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

  const filteredChargers = useMemo(() => {
    return chargers.filter((charger) => {
      const station = charger.stationId || {};

      const searchText = [
        charger.chargerCode,
        charger.connectorType,
        station.name,
        station.stationCode,
        station.address?.city,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch = searchText.includes(
        search.toLowerCase()
      );

      const matchesStatus =
        statusFilter === "ALL" ||
        charger.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [chargers, search, statusFilter]);

  const counts = {
    total: chargers.length,
    available: chargers.filter(
      (charger) => charger.status === "AVAILABLE"
    ).length,
    faulty: chargers.filter(
      (charger) => charger.status === "FAULTY"
    ).length,
    maintenance: chargers.filter(
      (charger) => charger.status === "UNDER_MAINTENANCE"
    ).length,
  };

  // ==========================================
  // MANUAL STATUS UPDATE
  // ADMIN CAN STILL UPDATE STATUS EVEN IF
  // A MAINTENANCE TICKET ALREADY EXISTS.
  // ==========================================

  const handleStatusChange = (chargerId, status) => {
    setStatusDrafts((prev) => ({
      ...prev,
      [chargerId]: status,
    }));
  };

  const updateStatus = async (charger) => {
    const newStatus = statusDrafts[charger._id];

    if (!newStatus || newStatus === charger.status) {
      return;
    }

    try {
      setActionLoading(charger._id);
      setError("");
      setSuccess("");

      await api.patch(
        `/api/chargers/${charger._id}/status`,
        {
          status: newStatus,
          reason: "Status updated by admin",
        }
      );

      setSuccess(
        `${charger.chargerCode} status updated successfully.`
      );

      setStatusDrafts((prev) => {
        const updated = { ...prev };
        delete updated[charger._id];
        return updated;
      });

      await fetchChargers();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to update charger status."
      );
    } finally {
      setActionLoading("");
    }
  };

  // ==========================================
  // DEACTIVATE CHARGER
  // ==========================================

  const deactivateCharger = async (charger) => {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate ${charger.chargerCode}?`
    );

    if (!confirmed) return;

    try {
      setActionLoading(charger._id);
      setError("");
      setSuccess("");

      await api.delete(`/api/chargers/${charger._id}`);

      setSuccess(
        `${charger.chargerCode} deactivated successfully.`
      );

      await fetchChargers();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to deactivate charger."
      );
    } finally {
      setActionLoading("");
    }
  };

  // ==========================================
  // REPORT FAULT
  // ==========================================

  const openFaultModal = (charger) => {
    if (!ticketsLoaded) {
      setError(
        "Please wait until maintenance tickets are loaded."
      );
      return;
    }

    if (hasActiveMaintenanceTicket(charger._id)) {
      setError(
        "An unresolved maintenance ticket already exists for this charger."
      );
      return;
    }

    setError("");
    setSuccess("");

    setSelectedCharger(charger);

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

  const handleFaultChange = (e) => {
    const { name, value } = e.target;

    setFaultForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleReportFault = async (e) => {
    e.preventDefault();

    if (!selectedCharger) return;

    // Recheck before submitting.
    if (hasActiveMaintenanceTicket(selectedCharger._id)) {
      setError(
        "An unresolved maintenance ticket already exists for this charger."
      );
      return;
    }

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
        `${selectedCharger.chargerCode}: ${
          response.data.message ||
          "Fault reported successfully."
        }${
          ticketNumber
            ? ` Ticket: ${ticketNumber}`
            : ""
        }`
      );

      setSelectedCharger(null);

      setFaultForm({
        title: "",
        description: "",
        priority: "MEDIUM",
      });

      // Refresh both chargers and maintenance tickets.
      await fetchChargers();

    } catch (err) {
      let message =
        err.response?.data?.message ||
        "Failed to report charger fault.";

      if (err.response?.data?.ticketNumber) {
        message += ` Existing ticket: ${err.response.data.ticketNumber}`;
      }

      setError(message);

      // Refresh tickets in case another user reported
      // the same charger fault at the same time.
      await fetchMaintenanceTickets();

    } finally {
      setReportingFault(false);
    }
  };

  // ==========================================
  // OTHER HELPERS
  // ==========================================

  const formatConnector = (connector) => {
    return connector?.replaceAll("_", " ") || "-";
  };

  const savingOrUnchanged = (charger, draft) => {
    return (
      actionLoading === charger._id ||
      draft === charger.status
    );
  };

  // ==========================================
  // UI
  // ==========================================

  return (
    <div>
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">
            Charger Management
          </h3>

          <p className="text-muted mb-0">
            Manage charging equipment across your stations.
          </p>
        </div>

        <button
          className="btn btn-success"
          onClick={() => navigate("/admin/chargers/create")}
        >
          <i className="bi bi-plus-circle me-2"></i>
          Add Charger
        </button>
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

      {ticketLoadError && (
        <div className="alert alert-warning">
          <i className="bi bi-exclamation-circle me-2"></i>
          {ticketLoadError}
          Fault reporting is disabled until existing tickets can be verified.
        </div>
      )}

      {/* Summary Cards */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <small className="text-muted">
                Total Chargers
              </small>

              <h3 className="fw-bold mb-0">
                {counts.total}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <small className="text-muted">Available</small>

              <h3 className="fw-bold text-success mb-0">
                {counts.available}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <small className="text-muted">Faulty</small>

              <h3 className="fw-bold text-danger mb-0">
                {counts.faulty}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <small className="text-muted">
                Under Maintenance
              </small>

              <h3 className="fw-bold text-warning mb-0">
                {counts.maintenance}
              </h3>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-8">
              <input
                type="text"
                className="form-control"
                placeholder="Search charger code, station or city..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="col-md-4">
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value)
                }
              >
                <option value="ALL">All Statuses</option>
                <option value="AVAILABLE">Available</option>
                <option value="RESERVED">Reserved</option>
                <option value="CHARGING">Charging</option>
                <option value="FAULTY">Faulty</option>
                <option value="UNDER_MAINTENANCE">
                  Under Maintenance
                </option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Charger Table */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold mb-0">All Chargers</h5>

            <button
              className="btn btn-outline-success btn-sm"
              onClick={fetchChargers}
              disabled={loading}
            >
              <i className="bi bi-arrow-clockwise me-1"></i>
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-success"></div>

              <p className="text-muted mt-2">
                Loading chargers...
              </p>
            </div>
          ) : filteredChargers.length === 0 ? (
            <div className="text-center py-5">
              <i className="bi bi-ev-station fs-1 text-muted"></i>

              <h6 className="mt-3">No chargers found</h6>

              <p className="text-muted mb-0">
                Register a charger or change your search filters.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Charger</th>
                    <th>Station</th>
                    <th>Connector</th>
                    <th>Power</th>
                    <th style={{ minWidth: "190px" }}>
                      Status / Report
                    </th>
                    <th style={{ minWidth: "230px" }}>
                      Update Status
                    </th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredChargers.map((charger) => {
                    const station = charger.stationId || {};

                    const draft =
                      statusDrafts[charger._id] ||
                      charger.status;

                    const existingTicket =
                      getActiveMaintenanceTicket(charger._id);

                    const reportDisabled =
                      !ticketsLoaded ||
                      Boolean(existingTicket) ||
                      !charger.isActive ||
                      charger.status === "INACTIVE";

                    let reportTooltip = "Report charger fault";

                    if (!ticketsLoaded) {
                      reportTooltip = "Loading maintenance tickets...";
                    } else if (existingTicket) {
                      reportTooltip =
                        `Ticket ${existingTicket.ticketNumber} is already ${existingTicket.status}`;
                    } else if (
                      !charger.isActive ||
                      charger.status === "INACTIVE"
                    ) {
                      reportTooltip = "Inactive chargers cannot be reported";
                    }

                    return (
                      <tr key={charger._id}>
                        <td>
                          <strong>{charger.chargerCode}</strong>
                        </td>

                        <td>
                          <div className="fw-semibold">
                            {station.name || "Unknown station"}
                          </div>

                          <small className="text-muted">
                            {station.stationCode || "-"}
                            {station.address?.city
                              ? ` · ${station.address.city}`
                              : ""}
                          </small>
                        </td>

                        <td>
                          {formatConnector(charger.connectorType)}
                        </td>

                        <td>{charger.powerKW} kW</td>

                        {/* Status + Report Fault Icon */}
                        <td>
                          <div
                            className="d-flex align-items-center gap-2"
                            style={{ minWidth: "175px" }}
                          >
                            <span
                              className={`badge ${getStatusClass(
                                charger.status
                              )}`}
                              style={{
                                minWidth: "125px",
                                textAlign: "center",
                                padding: "7px 8px",
                              }}
                            >
                              {charger.status?.replaceAll(
                                "_",
                                " "
                              )}
                            </span>

                            <button
                              type="button"
                              className={`btn btn-sm ${
                                existingTicket
                                  ? "btn-outline-secondary"
                                  : "btn-outline-danger"
                              }`}
                              style={{
                                width: "34px",
                                height: "32px",
                                padding: "0",
                                flexShrink: 0,
                              }}
                              title={reportTooltip}
                              disabled={reportDisabled}
                              onClick={() =>
                                openFaultModal(charger)
                              }
                            >
                              <i className="bi bi-exclamation-triangle"></i>
                            </button>
                          </div>

                          {existingTicket && (
                            <small className="text-muted d-block mt-1">
                              Ticket: {existingTicket.ticketNumber}
                            </small>
                          )}
                        </td>

                        {/* Manual Status Update - Admin Only */}
                        <td>
                          <div className="d-flex gap-2 align-items-center">
                            <select
                              className="form-select form-select-sm"
                              style={{ minWidth: "155px" }}
                              value={draft}
                              disabled={
                                actionLoading === charger._id
                              }
                              onChange={(e) =>
                                handleStatusChange(
                                  charger._id,
                                  e.target.value
                                )
                              }
                            >
                              {![
                                "AVAILABLE",
                                "FAULTY",
                                "UNDER_MAINTENANCE",
                              ].includes(charger.status) && (
                                <option value={charger.status}>
                                  {charger.status}
                                </option>
                              )}

                              <option value="AVAILABLE">
                                Available
                              </option>

                              <option value="FAULTY">
                                Faulty
                              </option>

                              <option value="UNDER_MAINTENANCE">
                                Under Maintenance
                              </option>
                            </select>

                            <button
                              className="btn btn-sm btn-outline-success"
                              disabled={savingOrUnchanged(
                                charger,
                                draft
                              )}
                              onClick={() => updateStatus(charger)}
                              title="Save status"
                            >
                              {actionLoading === charger._id ? (
                                <span className="spinner-border spinner-border-sm"></span>
                              ) : (
                                <i className="bi bi-check-lg"></i>
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Actions */}
                        <td>
                          <div className="d-flex gap-2">
                            <button
                              className="btn btn-sm btn-outline-primary"
                              disabled={
                                actionLoading === charger._id
                              }
                              onClick={() =>
                                navigate(
                                  `/admin/chargers/${charger._id}/edit`
                                )
                              }
                              title="Edit charger"
                            >
                              <i className="bi bi-pencil-square"></i>
                            </button>

                            <button
                              className="btn btn-sm btn-outline-danger"
                              disabled={
                                actionLoading === charger._id
                              }
                              onClick={() =>
                                deactivateCharger(charger)
                              }
                              title="Deactivate charger"
                            >
                              <i className="bi bi-trash"></i>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <small className="text-muted">
            Showing {filteredChargers.length} of {chargers.length} chargers.
          </small>
        </div>
      </div>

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
                        Create a maintenance ticket.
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
                            {selectedCharger.stationId?.name ||
                              "Unknown station"}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Title */}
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
                        onChange={handleFaultChange}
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
                        Description <span className="text-danger">*</span>
                      </label>

                      <textarea
                        name="description"
                        className="form-control"
                        rows="4"
                        placeholder="Describe the charger problem..."
                        value={faultForm.description}
                        onChange={handleFaultChange}
                        maxLength={3000}
                        required
                      ></textarea>

                      <small className="text-muted">
                        {faultForm.description.length}/3000 characters
                      </small>
                    </div>

                    {/* Priority */}
                    <div className="mb-3">
                      <label className="form-label fw-semibold">
                        Priority
                      </label>

                      <select
                        name="priority"
                        className="form-select"
                        value={faultForm.priority}
                        onChange={handleFaultChange}
                      >
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                        <option value="CRITICAL">Critical</option>
                      </select>
                    </div>

                    <div className="alert alert-info small mb-0">
                      <i className="bi bi-info-circle me-2"></i>
                      Reporting a fault automatically creates a
                      maintenance ticket and updates the charger status.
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
                          Reporting...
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

export default AdminChargers;
