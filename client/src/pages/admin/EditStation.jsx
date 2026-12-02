
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../utils/api";

function EditStation() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [station, setStation] = useState(null);

  const [operators, setOperators] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [managers, setManagers] = useState([]);

  const [selectedOperators, setSelectedOperators] = useState([]);
  const [selectedTechnicians, setSelectedTechnicians] = useState([]);
  const [selectedManager, setSelectedManager] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Extract arrays from API responses
  const getArray = (response) => {
    const data = response.data;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data.staff)) return data.staff;
    if (Array.isArray(data.data)) return data.data;

    return [];
  };

  // Convert populated user objects or ObjectIds into strings
  const getIds = (members) => {
    if (!Array.isArray(members)) return [];

    return members
      .map((member) =>
        typeof member === "object" && member !== null
          ? member._id
          : member
      )
      .filter(Boolean)
      .map(String);
  };

  // Load station and approved staff
  const fetchDetails = async () => {
    try {
      setLoading(true);
      setError("");

      const [
        stationResponse,
        operatorResponse,
        technicianResponse,
        managerResponse,
      ] = await Promise.all([
        api.get(`/api/stations/${id}`),

        api.get("/api/admin/staff", {
          params: {
            role: "STATION_OPERATOR",
            accountStatus: "APPROVED",
            isActive: "true",
          },
        }),

        api.get("/api/admin/staff", {
          params: {
            role: "MAINTENANCE_TECHNICIAN",
            accountStatus: "APPROVED",
            isActive: "true",
          },
        }),

        api.get("/api/admin/staff", {
          params: {
            role: "OPERATIONS_MANAGER",
            accountStatus: "APPROVED",
            isActive: "true",
          },
        }),
      ]);

      const stationData =
        stationResponse.data.station ||
        stationResponse.data.data ||
        stationResponse.data;

      setStation(stationData);

      setOperators(getArray(operatorResponse));
      setTechnicians(getArray(technicianResponse));
      setManagers(getArray(managerResponse));

      const staff = stationData.staff || {};

      setSelectedOperators(getIds(staff.operators));
      setSelectedTechnicians(getIds(staff.technicians));

      const manager = staff.operationsManager;

      setSelectedManager(
        manager
          ? String(
              typeof manager === "object"
                ? manager._id
                : manager
            )
          : ""
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to load station details."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [id]);

  // Handle multiple selection
  const handleMultipleSelect = (e, setter) => {
    const values = Array.from(
      e.target.selectedOptions,
      (option) => option.value
    );

    setter(values);
  };

  // Save staff assignment
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    try {
      setSaving(true);

      const payload = {
        staff: {
          operators: selectedOperators,
          technicians: selectedTechnicians,
          operationsManager: selectedManager || null,
        },
      };

      await api.put(`/api/stations/${id}`, payload);

      setSuccess("Station staff assignments updated successfully!");

      await fetchDetails();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to update staff assignments."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-success"></div>
        <p className="text-muted mt-2">
          Loading station details...
        </p>
      </div>
    );
  }

  if (!station) {
    return (
      <div className="alert alert-danger">
        {error || "Station not found."}
        <button
          className="btn btn-outline-secondary btn-sm ms-3"
          onClick={() => navigate("/admin/stations")}
        >
          Back to Stations
        </button>
      </div>
    );
  }

  const address = station.address || {};

  return (
    <div>
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">
            Manage Station
          </h3>

          <p className="text-muted mb-0">
            Assign operators, technicians and an operations manager.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={() => navigate("/admin/stations")}
        >
          <i className="bi bi-arrow-left me-2"></i>
          Back
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">
          {error}
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          {success}
        </div>
      )}

      {/* Station Information */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body p-4">
          <h5 className="fw-bold mb-3">
            <i className="bi bi-ev-front text-success me-2"></i>
            Station Information
          </h5>

          <div className="row g-3">
            <div className="col-md-6">
              <small className="text-muted">Station Name</small>
              <h6 className="fw-semibold">{station.name}</h6>
            </div>

            <div className="col-md-6">
              <small className="text-muted">Station Code</small>
              <h6 className="fw-semibold">{station.stationCode}</h6>
            </div>

            <div className="col-md-6">
              <small className="text-muted">City</small>
              <h6 className="fw-semibold">{address.city || "-"}</h6>
            </div>

            <div className="col-md-6">
              <small className="text-muted">State</small>
              <h6 className="fw-semibold">{address.state || "-"}</h6>
            </div>

            <div className="col-12">
              <small className="text-muted">Address</small>
              <h6 className="fw-semibold">
                {[
                  address.street,
                  address.city,
                  address.state,
                  address.postalCode,
                  address.country,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </h6>
            </div>
          </div>
        </div>
      </div>

      {/* Staff Assignment */}
      <form onSubmit={handleSubmit}>
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-4">
            <h5 className="fw-bold mb-2">
              <i className="bi bi-people text-success me-2"></i>
              Assign Station Staff
            </h5>

            <p className="text-muted mb-4">
              Only approved and active staff members are available.
              Hold Ctrl (Windows) or Command (Mac) to select multiple people.
            </p>

            {/* Operators */}
            <div className="mb-4">
              <label className="form-label fw-semibold">
                Station Operators
              </label>

              <select
                className="form-select"
                multiple
                size="5"
                value={selectedOperators}
                onChange={(e) =>
                  handleMultipleSelect(e, setSelectedOperators)
                }
              >
                {operators.map((operator) => (
                  <option
                    key={operator._id}
                    value={operator._id}
                  >
                    {operator.name} — {operator.email}
                  </option>
                ))}
              </select>

              <small className="text-muted">
                {operators.length} approved operator(s) available.
                {selectedOperators.length} selected.
              </small>
            </div>

            <hr />

            {/* Technicians */}
            <div className="mb-4">
              <label className="form-label fw-semibold">
                Maintenance Technicians
              </label>

              <select
                className="form-select"
                multiple
                size="5"
                value={selectedTechnicians}
                onChange={(e) =>
                  handleMultipleSelect(e, setSelectedTechnicians)
                }
              >
                {technicians.map((technician) => (
                  <option
                    key={technician._id}
                    value={technician._id}
                  >
                    {technician.name} — {technician.email}
                  </option>
                ))}
              </select>

              <small className="text-muted">
                {technicians.length} approved technician(s) available.
                {selectedTechnicians.length} selected.
              </small>
            </div>

            <hr />

            {/* Operations Manager */}
            <div className="mb-3">
              <label className="form-label fw-semibold">
                Operations Manager
              </label>

              <select
                className="form-select"
                value={selectedManager}
                onChange={(e) =>
                  setSelectedManager(e.target.value)
                }
              >
                <option value="">
                  No manager assigned
                </option>

                {managers.map((manager) => (
                  <option
                    key={manager._id}
                    value={manager._id}
                  >
                    {manager.name} — {manager.email}
                  </option>
                ))}
              </select>

              <small className="text-muted">
                Only one operations manager can be assigned to this station.
              </small>
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div className="d-flex justify-content-end gap-2 mb-4">
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => navigate("/admin/stations")}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="btn btn-success px-4"
            disabled={saving}
          >
            {saving ? (
              <>
                <span className="spinner-border spinner-border-sm me-2"></span>
                Saving...
              </>
            ) : (
              <>
                <i className="bi bi-check-circle me-2"></i>
                Save Assignments
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default EditStation;
