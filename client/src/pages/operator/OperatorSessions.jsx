import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../utils/api";
import "./css/OperatorSessions.css";

function formatDate(date) {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatEnergy(wh) {
  return `${((wh || 0) / 1000).toFixed(2)} kWh`;
}

function getArray(data, keys) {
  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
    if (Array.isArray(data?.data?.[key])) return data.data[key];
  }

  if (Array.isArray(data)) return data;
  return [];
}

const initialGuest = {
  name: "",
  phone: "",
  vehicleName: "",
  registrationNumber: "",
  manufacturer: "",
  model: "",
  connectorType: "CCS2",
  batteryCapacityKWh: "",
};

function OperatorSessions() {
  const [sessions, setSessions] = useState([]);
  const [assignedStations, setAssignedStations] = useState([]);

  const [stationId, setStationId] = useState("ALL");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [energyInput, setEnergyInput] = useState("");
  const [savingEnergyId, setSavingEnergyId] = useState(null);
  const [stoppingId, setStoppingId] = useState(null);

  // Walk-in modal
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [walkInLoading, setWalkInLoading] = useState(false);
  const [customerType, setCustomerType] = useState("EXISTING");

  const [walkInStationId, setWalkInStationId] = useState("");
  const [walkInChargerId, setWalkInChargerId] = useState("");
  const [chargers, setChargers] = useState([]);
  const [chargersLoading, setChargersLoading] = useState(false);

  // Existing customer
  const [customerSearch, setCustomerSearch] = useState("");
  const [customers, setCustomers] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const [vehicles, setVehicles] = useState([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);
  const [vehicleId, setVehicleId] = useState("");

  // Guest customer
  const [guest, setGuest] = useState(initialGuest);

  const fetchSessions = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/charging-sessions/active");
      setSessions(response.data.sessions || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to fetch active charging sessions"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAssignedStations = useCallback(async () => {
    try {
      const response = await api.get(
        "/api/stations/my-assigned-stations"
      );

      const list = getArray(response.data, [
        "stations",
        "assignedStations",
      ]);

      setAssignedStations(list);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to load assigned stations"
      );
    }
  }, []);

  useEffect(() => {
    fetchSessions();
    fetchAssignedStations();
  }, [fetchSessions, fetchAssignedStations]);

  // Available stations for the existing active-session filter
  const stations = useMemo(() => {
    const uniqueStations = new Map();

    assignedStations.forEach((station) => {
      if (station?._id) {
        uniqueStations.set(station._id, station);
      }
    });

    sessions.forEach((session) => {
      const station = session.stationId;

      if (station?._id) {
        uniqueStations.set(station._id, station);
      }
    });

    return Array.from(uniqueStations.values());
  }, [sessions, assignedStations]);

  const filteredSessions = useMemo(() => {
    return sessions.filter((session) => {
      const matchesStation =
        stationId === "ALL" ||
        session.stationId?._id === stationId;

      const searchText = search.trim().toLowerCase();

      const customerName =
        session.userId?.name ||
        session.guestCustomerId?.name ||
        "";

      const customerPhone =
        session.userId?.phone ||
        session.guestCustomerId?.phone ||
        "";

      const vehicleName =
        session.vehicleId?.vehicleName ||
        session.guestCustomerId?.vehicleName ||
        "";

      const registrationNumber =
        session.vehicleId?.registrationNumber ||
        session.guestCustomerId?.registrationNumber ||
        "";

      const matchesSearch =
        !searchText ||
        session.sessionReference?.toLowerCase().includes(searchText) ||
        customerName.toLowerCase().includes(searchText) ||
        customerPhone.toLowerCase().includes(searchText) ||
        vehicleName.toLowerCase().includes(searchText) ||
        registrationNumber.toLowerCase().includes(searchText) ||
        session.chargerId?.chargerCode?.toLowerCase().includes(searchText) ||
        session.bookingId?.bookingReference?.toLowerCase().includes(searchText);

      return matchesStation && matchesSearch;
    });
  }, [sessions, stationId, search]);

  const totalEnergy = filteredSessions.reduce(
    (total, session) => total + (session.energyConsumedWh || 0),
    0
  );

  // Load chargers whenever the walk-in station changes
  const fetchStationChargers = async (selectedStationId) => {
    if (!selectedStationId) {
      setChargers([]);
      setWalkInChargerId("");
      return;
    }

    try {
      setChargersLoading(true);
      setChargers([]);
      setWalkInChargerId("");

      const response = await api.get(
        `/api/chargers/station/${selectedStationId}`
      );

      const list = getArray(response.data, ["chargers"]);
      setChargers(list);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to load chargers for this station"
      );
    } finally {
      setChargersLoading(false);
    }
  };

  const availableChargers = useMemo(
    () =>
      chargers.filter(
        (charger) =>
          charger.isActive !== false &&
          charger.status === "AVAILABLE"
      ),
    [chargers]
  );

  const openWalkInModal = () => {
    setError("");
    setSuccess("");

    setCustomerType("EXISTING");
    setWalkInStationId("");
    setWalkInChargerId("");
    setChargers([]);

    setCustomerSearch("");
    setCustomers([]);
    setSelectedCustomer(null);
    setVehicles([]);
    setVehicleId("");

    setGuest(initialGuest);
    setShowWalkIn(true);
  };

  const closeWalkInModal = () => {
    if (walkInLoading) return;
    setShowWalkIn(false);
  };

  // Search registered EV owners
  const searchCustomers = async () => {
    if (customerSearch.trim().length < 2) {
      setError("Enter at least 2 characters to search customers.");
      return;
    }

    try {
      setCustomersLoading(true);
      setError("");
      setSelectedCustomer(null);
      setVehicles([]);
      setVehicleId("");

      const response = await api.get(
        "/api/charging-sessions/walk-in/customers",
        {
          params: { search: customerSearch.trim() },
        }
      );

      setCustomers(response.data.customers || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to search registered customers"
      );
    } finally {
      setCustomersLoading(false);
    }
  };

  // Load selected customer's vehicles
  const selectCustomer = async (customer) => {
    try {
      setSelectedCustomer(customer);
      setVehicles([]);
      setVehicleId("");
      setVehiclesLoading(true);
      setError("");

      const response = await api.get(
        `/api/charging-sessions/walk-in/customers/${customer._id}/vehicles`
      );

      setVehicles(response.data.vehicles || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to load customer vehicles"
      );
    } finally {
      setVehiclesLoading(false);
    }
  };

  const updateGuest = (field, value) => {
    setGuest((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const startWalkInSession = async (e) => {
    e.preventDefault();

    if (!walkInStationId || !walkInChargerId) {
      setError("Select a station and an available charger.");
      return;
    }

    let payload = {
      customerType,
      stationId: walkInStationId,
      chargerId: walkInChargerId,
    };

    if (customerType === "EXISTING") {
      if (!selectedCustomer || !vehicleId) {
        setError("Select a registered customer and their vehicle.");
        return;
      }

      payload = {
        ...payload,
        customerId: selectedCustomer._id,
        vehicleId,
      };
    } else {
  payload = {
    ...payload,
    guest: {
      name: guest.name.trim(),
      phone: guest.phone.trim(),
      vehicleName: guest.vehicleName.trim(),
      registrationNumber: guest.registrationNumber.trim(),
      manufacturer: guest.manufacturer.trim(),
      model: guest.model.trim(),
      connectorType: guest.connectorType,
      batteryCapacityKWh:
        guest.batteryCapacityKWh === ""
          ? null
          : Number(guest.batteryCapacityKWh),
    },
  };
}

    try {
      setWalkInLoading(true);
      setError("");
      setSuccess("");

      const response = await api.post(
        "/api/charging-sessions/walk-in/start",
        payload
      );

      setSuccess(
        response.data.message ||
          "Walk-in charging session started successfully."
      );

      setShowWalkIn(false);

      await fetchSessions();
      await fetchAssignedStations();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to start walk-in charging session"
      );
    } finally {
      setWalkInLoading(false);
    }
  };

  const startEditingEnergy = (session) => {
    setEditingId(session._id);
    setEnergyInput(String(session.energyConsumedWh || 0));
    setError("");
    setSuccess("");
  };

  const cancelEditingEnergy = () => {
    setEditingId(null);
    setEnergyInput("");
  };

  const updateEnergy = async (session) => {
    const value = Number(energyInput);

    if (
      energyInput.trim() === "" ||
      !Number.isSafeInteger(value) ||
      value < 0
    ) {
      setError("Enter a valid non-negative energy reading in Wh.");
      return;
    }

    if (value < (session.energyConsumedWh || 0)) {
      setError("Energy reading cannot be lower than the previous reading.");
      return;
    }

    try {
      setSavingEnergyId(session._id);
      setError("");
      setSuccess("");

      await api.patch(
        `/api/charging-sessions/${session._id}/energy`,
        { energyConsumedWh: value }
      );

      setSuccess("Energy reading updated successfully.");
      cancelEditingEnergy();
      await fetchSessions();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to update energy reading"
      );
    } finally {
      setSavingEnergyId(null);
    }
  };



const stopSession = async (session) => {
  const confirmed = window.confirm(
    `Stop charging session ${session.sessionReference}?`
  );

  if (!confirmed) return;

  setStoppingId(session._id);
  setError("");
  setSuccess("");

  try {
    // Step 1: Stop the charging session.
    const stopResponse = await api.patch(
      `/api/charging-sessions/${session._id}/stop`
    );

    const completedSession = stopResponse.data.chargingSession;

    if (!completedSession) {
      throw new Error("Stop API did not return the charging session.");
    }

    if (completedSession.status !== "COMPLETED") {
      setSuccess(
        `Session stopped with status ${completedSession.status}. No invoice was generated.`
      );
      return;
    }

    // Step 2: Generate the invoice.
    try {
      const invoiceResponse = await api.post(
        `/api/invoices/generate/${session._id}`
      );

      const invoice = invoiceResponse.data.invoice;

      if (!invoice) {
        throw new Error("Invoice was not returned by the server.");
      }

      setSuccess(
        `Session stopped successfully. Invoice ${invoice.invoiceNumber} generated.`
      );
    } catch (invoiceError) {
      setError(
        `Session stopped successfully, but invoice generation failed: ${
          invoiceError.response?.data?.message ||
          invoiceError.message ||
          "Unknown error"
        }. You need to retry invoice generation.`
      );
    }
  } catch (stopError) {
    setError(
      stopError.response?.data?.message ||
        stopError.message ||
        "Failed to stop charging session."
    );
  } finally {
    await fetchSessions();
    setStoppingId(null);
  }
};


  return (
    <div className="operator-sessions">
      <div className="operator-sessions-header">
        <div>
          <h2>Active Charging Sessions</h2>
          <p>
            Monitor charging activity and manage sessions at your assigned
            stations.
          </p>
        </div>

        <div className="sessions-header-actions">
          <button
            className="sessions-walkin-btn"
            onClick={openWalkInModal}
          >
            <i className="bi bi-plus-circle"></i>
            Start Walk-in
          </button>

          <button
            className="sessions-refresh-btn"
            onClick={() => {
              fetchSessions();
              fetchAssignedStations();
            }}
            disabled={loading}
          >
            <i className="bi bi-arrow-clockwise"></i>
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="sessions-alert sessions-alert-error">
          {error}
        </div>
      )}

      {success && (
        <div className="sessions-alert sessions-alert-success">
          {success}
        </div>
      )}

      <div className="sessions-summary-grid">
        <div className="sessions-summary-card">
          <div className="sessions-summary-icon active-icon">
            <i className="bi bi-lightning-charge"></i>
          </div>
          <div>
            <span>Active Sessions</span>
            <h3>{sessions.length}</h3>
          </div>
        </div>

        <div className="sessions-summary-card">
          <div className="sessions-summary-icon energy-icon">
            <i className="bi bi-battery-charging"></i>
          </div>
          <div>
            <span>Energy in Filtered Results</span>
            <h3>{formatEnergy(totalEnergy)}</h3>
          </div>
        </div>

        <div className="sessions-summary-card">
          <div className="sessions-summary-icon station-icon">
            <i className="bi bi-ev-station"></i>
          </div>
          <div>
            <span>Stations With Active Sessions</span>
            <h3>{stations.length}</h3>
          </div>
        </div>
      </div>

      <div className="sessions-filter-card">
        <div className="sessions-filter-group">
          <label>Station</label>
          <select
            value={stationId}
            onChange={(e) => setStationId(e.target.value)}
          >
            <option value="ALL">All Assigned Stations</option>

            {stations.map((station) => (
              <option key={station._id} value={station._id}>
                {station.name} ({station.stationCode})
              </option>
            ))}
          </select>
        </div>

        <div className="sessions-filter-group">
          <label>Search Session</label>
          <input
            type="text"
            placeholder="Customer, phone, vehicle, session or charger..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="sessions-list-heading">
        <h3>Charging Activity</h3>
        <span>{filteredSessions.length} active session(s)</span>
      </div>

      {loading ? (
        <div className="sessions-empty">
          <div className="sessions-spinner"></div>
          <p>Loading active sessions...</p>
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="sessions-empty">
          <i className="bi bi-battery"></i>
          <h4>No active sessions</h4>
          <p>
            No active charging sessions were found for the selected filters.
          </p>
        </div>
      ) : (
        <div className="sessions-list">
          {filteredSessions.map((session) => (
            <div className="session-card" key={session._id}>
              <div className="session-card-header">
                <div>
                  <span className="session-reference-label">
                    SESSION REFERENCE
                  </span>
                  <h3>{session.sessionReference || "—"}</h3>
                </div>

                <span className="session-active-badge">
                  <span></span> ACTIVE
                </span>
              </div>

              <div className="session-details-grid">
                <div className="session-detail">
                  <span>Customer</span>
                  <strong>
                    {session.userId?.name ||
                      session.guestCustomerId?.name ||
                      "—"}
                  </strong>
                  <small>
                    {session.userId?.email ||
                      session.userId?.phone ||
                      session.guestCustomerId?.phone ||
                      ""}
                  </small>
                  {session.guestCustomerId && (
                    <small>Guest Customer</small>
                  )}
                </div>

                <div className="session-detail">
                  <span>Vehicle</span>
                  <strong>
                    {session.vehicleId?.vehicleName ||
                      session.guestCustomerId?.vehicleName ||
                      "—"}
                  </strong>
                  <small>
                    {session.vehicleId?.registrationNumber ||
                      session.guestCustomerId?.registrationNumber ||
                      "—"}
                  </small>
                </div>

                <div className="session-detail">
                  <span>Station</span>
                  <strong>{session.stationId?.name || "—"}</strong>
                  <small>
                    {session.stationId?.stationCode || "—"}
                  </small>
                </div>

                <div className="session-detail">
                  <span>Charger</span>
                  <strong>
                    {session.chargerId?.chargerCode || "—"}
                  </strong>
                  <small>
                    {session.chargerId?.powerKW
                      ? `${session.chargerId.powerKW} kW`
                      : "—"}
                  </small>
                </div>
              </div>

              <div className="session-progress-section">
                <div className="session-energy-info">
                  <div>
                    <span>Energy consumed</span>
                    <strong>
                      {formatEnergy(session.energyConsumedWh)}
                    </strong>
                  </div>

                  <div>
                    <span>Started at</span>
                    <strong>{formatDate(session.startedAt)}</strong>
                  </div>

                  <div>
                    <span>Session type</span>
                    <strong>
                      {session.bookingId ? "Booked" : "Walk-in"}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="session-card-actions">
                {editingId === session._id ? (
                  <div className="session-energy-editor">
                    <label>New energy reading (Wh)</label>

                    <input
                      type="number"
                      min={session.energyConsumedWh || 0}
                      step="1"
                      value={energyInput}
                      onChange={(e) => setEnergyInput(e.target.value)}
                    />

                    <button
                      className="session-save-btn"
                      onClick={() => updateEnergy(session)}
                      disabled={savingEnergyId === session._id}
                    >
                      {savingEnergyId === session._id
                        ? "Saving..."
                        : "Save Reading"}
                    </button>

                    <button
                      className="session-cancel-btn"
                      onClick={cancelEditingEnergy}
                      disabled={savingEnergyId === session._id}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      className="session-energy-btn"
                      onClick={() => startEditingEnergy(session)}
                    >
                      <i className="bi bi-speedometer2"></i>
                      Update Energy
                    </button>

                    <button
                      className="session-stop-btn"
                      onClick={() => stopSession(session)}
                      disabled={stoppingId === session._id}
                    >
                      <i className="bi bi-stop-circle"></i>
                      {stoppingId === session._id
                        ? "Stopping..."
                        : "Stop Session"}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* WALK-IN MODAL */}
      {showWalkIn && (
        <div className="walkin-modal-overlay">
          <div className="walkin-modal">
            <div className="walkin-modal-header">
              <div>
                <h2>Start Walk-in Charging</h2>
                <p>Create a charging session without a booking.</p>
              </div>

              <button
                type="button"
                className="walkin-close-btn"
                onClick={closeWalkInModal}
                disabled={walkInLoading}
              >
                <i className="bi bi-x-lg"></i>
              </button>
            </div>

            <form onSubmit={startWalkInSession}>
              <div className="walkin-form-section">
                <h3>1. Station and Charger</h3>

                <div className="walkin-form-grid">
                  <div className="walkin-field">
                    <label>Assigned Station *</label>
                    <select
                      value={walkInStationId}
                      onChange={(e) => {
                        setWalkInStationId(e.target.value);
                        fetchStationChargers(e.target.value);
                      }}
                      required
                    >
                      <option value="">Select station</option>
                      {assignedStations.map((station) => (
                        <option key={station._id} value={station._id}>
                          {station.name} ({station.stationCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="walkin-field">
                    <label>Available Charger *</label>
                    <select
                      value={walkInChargerId}
                      onChange={(e) => setWalkInChargerId(e.target.value)}
                      disabled={!walkInStationId || chargersLoading}
                      required
                    >
                      <option value="">
                        {chargersLoading
                          ? "Loading chargers..."
                          : "Select charger"}
                      </option>

                      {availableChargers.map((charger) => (
                        <option key={charger._id} value={charger._id}>
                          {charger.chargerCode} - {charger.powerKW} kW (
                          {charger.connectorType})
                        </option>
                      ))}
                    </select>

                    {walkInStationId &&
                      !chargersLoading &&
                      availableChargers.length === 0 && (
                        <small className="walkin-help-error">
                          No available chargers at this station.
                        </small>
                      )}
                  </div>
                </div>
              </div>

              <div className="walkin-form-section">
                <h3>2. Customer Type</h3>

                <div className="walkin-customer-toggle">
                  <button
                    type="button"
                    className={
                      customerType === "EXISTING" ? "selected" : ""
                    }
                    onClick={() => {
                      setCustomerType("EXISTING");
                      setError("");
                    }}
                  >
                    <i className="bi bi-person-check"></i>
                    Existing Customer
                  </button>

                  <button
                    type="button"
                    className={
                      customerType === "GUEST" ? "selected" : ""
                    }
                    onClick={() => {
                      setCustomerType("GUEST");
                      setError("");
                    }}
                  >
                    <i className="bi bi-person-plus"></i>
                    Guest Customer
                  </button>
                </div>

                {customerType === "EXISTING" ? (
                  <div className="walkin-customer-content">
                    <label>Search Registered Customer</label>

                    <div className="walkin-search-row">
                      <input
                        type="text"
                        placeholder="Name, phone or email..."
                        value={customerSearch}
                        onChange={(e) =>
                          setCustomerSearch(e.target.value)
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            searchCustomers();
                          }
                        }}
                      />

                      <button
                        type="button"
                        onClick={searchCustomers}
                        disabled={customersLoading}
                      >
                        {customersLoading ? "Searching..." : "Search"}
                      </button>
                    </div>

                    {customers.length > 0 && (
                      <div className="walkin-customer-results">
                        {customers.map((customer) => (
                          <button
                            type="button"
                            key={customer._id}
                            className={
                              selectedCustomer?._id === customer._id
                                ? "selected"
                                : ""
                            }
                            onClick={() => selectCustomer(customer)}
                          >
                            <span>
                              <strong>{customer.name}</strong>
                              <small>
                                {customer.phone} · {customer.email}
                              </small>
                            </span>

                            <i className="bi bi-chevron-right"></i>
                          </button>
                        ))}
                      </div>
                    )}

                    {customers.length === 0 &&
                      customerSearch.trim().length >= 2 &&
                      !customersLoading && (
                        <p className="walkin-muted">
                          No search results yet. Click Search to find customers.
                        </p>
                      )}

                    {selectedCustomer && (
                      <div className="walkin-selected-customer">
                        <strong>
                          Selected: {selectedCustomer.name}
                        </strong>
                        <span>
                          {selectedCustomer.phone} · {selectedCustomer.email}
                        </span>
                      </div>
                    )}

                    {selectedCustomer && (
                      <div className="walkin-field walkin-vehicle-field">
                        <label>Select Customer Vehicle *</label>

                        {vehiclesLoading ? (
                          <p className="walkin-muted">
                            Loading vehicles...
                          </p>
                        ) : vehicles.length === 0 ? (
                          <p className="walkin-help-error">
                            This customer has no registered vehicles.
                          </p>
                        ) : (
                          <select
                            value={vehicleId}
                            onChange={(e) => setVehicleId(e.target.value)}
                            required
                          >
                            <option value="">Select vehicle</option>

                            {vehicles.map((vehicle) => (
                              <option
                                key={vehicle._id}
                                value={vehicle._id}
                              >
                                {vehicle.vehicleName} -{" "}
                                {vehicle.registrationNumber || "No registration"}{" "}
                                ({vehicle.connectorType})
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="walkin-form-grid guest-fields">
                    <div className="walkin-field">
                      <label>Customer Name *</label>
                      <input
                        type="text"
                        value={guest.name}
                        onChange={(e) =>
                          updateGuest("name", e.target.value)
                        }
                        placeholder="Enter customer name"
                        minLength={2}
                        required
                      />
                    </div>

                    <div className="walkin-field">
                      <label>Phone Number *</label>
                      <input
                        type="tel"
                        value={guest.phone}
                        onChange={(e) =>
                          updateGuest(
                            "phone",
                            e.target.value.replace(/\D/g, "").slice(0, 10)
                          )
                        }
                        placeholder="10-digit mobile number"
                        maxLength={10}
                        required
                      />
                    </div>

                    <div className="walkin-field">
                      <label>Vehicle Name *</label>
                      <input
                        type="text"
                        value={guest.vehicleName}
                        onChange={(e) =>
                          updateGuest("vehicleName", e.target.value)
                        }
                        placeholder="e.g. Tata Nexon EV"
                        required
                      />
                    </div>

                    <div className="walkin-field">
                      <label>Registration Number</label>
                      <input
                        type="text"
                        value={guest.registrationNumber}
                        onChange={(e) =>
                          updateGuest("registrationNumber", e.target.value)
                        }
                        placeholder="e.g. AP39AB1234"
                      />
                    </div>

                    <div className="walkin-field">
                      <label>Manufacturer</label>
                      <input
                        type="text"
                        value={guest.manufacturer}
                        onChange={(e) =>
                          updateGuest("manufacturer", e.target.value)
                        }
                        placeholder="e.g. Tata"
                      />
                    </div>

                    <div className="walkin-field">
                      <label>Model</label>
                      <input
                        type="text"
                        value={guest.model}
                        onChange={(e) =>
                          updateGuest("model", e.target.value)
                        }
                        placeholder="Vehicle model"
                      />
                    </div>

                    <div className="walkin-field">
                      <label>Connector Type *</label>
                      <select
                        value={guest.connectorType}
                        onChange={(e) =>
                          updateGuest("connectorType", e.target.value)
                        }
                        required
                      >
                        <option value="CCS2">CCS2</option>
                        <option value="TYPE2">Type 2</option>
                        <option value="CHADEMO">CHAdeMO</option>
                        <option value="GB_T">GB/T</option>
                      </select>
                    </div>

                    <div className="walkin-field">
                      <label>Battery Capacity (kWh)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={guest.batteryCapacityKWh}
                        onChange={(e) =>
                          updateGuest(
                            "batteryCapacityKWh",
                            e.target.value
                          )
                        }
                        placeholder="Optional"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="walkin-modal-actions">
                <button
                  type="button"
                  className="walkin-cancel-btn"
                  onClick={closeWalkInModal}
                  disabled={walkInLoading}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="walkin-submit-btn"
                  disabled={
                    walkInLoading ||
                    chargersLoading ||
                    (customerType === "EXISTING" &&
                      (!selectedCustomer || !vehicleId))
                  }
                >
                  {walkInLoading
                    ? "Starting Session..."
                    : "Start Charging Session"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default OperatorSessions;
