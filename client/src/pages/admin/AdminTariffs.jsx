
import { useEffect, useState } from "react";
import api from "../../utils/api";
import "./css/AdminTariffs.css";

const emptyForm = {
  name: "",
  normalRatePaisePerKWh: "",
  peakRatePaisePerKWh: "",
  idleFeePaisePerMinute: "",
  idleGracePeriodMinutes: 10,
  peakHours: [],
  effectiveFrom: "",
  effectiveUntil: "",
};

const toDateTimeLocal = (date) => {
  if (!date) return "";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "";

  const offset = value.getTimezoneOffset() * 60000;

  return new Date(value.getTime() - offset)
    .toISOString()
    .slice(0, 16);
};

function AdminTariffs() {
  const [tariffs, setTariffs] = useState([]);
  const [selectedTariff, setSelectedTariff] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch all active tariffs
  const fetchTariffs = async () => {
    try {
      setLoading(true);
      setError("");

      const { data } = await api.get("/api/tariffs");

      setTariffs(data.tariffs || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to fetch tariffs"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTariffs();
  }, []);

  // Select tariff for editing
  const handleEdit = (tariff) => {
    setSelectedTariff(tariff);

    setForm({
      name: tariff.name || "",
      normalRatePaisePerKWh: tariff.normalRatePaisePerKWh,
      peakRatePaisePerKWh: tariff.peakRatePaisePerKWh,
      idleFeePaisePerMinute: tariff.idleFeePaisePerMinute,
      idleGracePeriodMinutes: tariff.idleGracePeriodMinutes ?? 10,
      peakHours: (tariff.peakHours || []).map((period) => ({
        startTime: period.startTime,
        endTime: period.endTime,
      })),
      effectiveFrom: toDateTimeLocal(tariff.effectiveFrom),
      effectiveUntil: toDateTimeLocal(tariff.effectiveUntil),
    });

    setError("");
    setSuccess("");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Peak hour management
  const addPeakHour = () => {
    setForm((prev) => ({
      ...prev,
      peakHours: [
        ...prev.peakHours,
        { startTime: "18:00", endTime: "21:00" },
      ],
    }));
  };

  const updatePeakHour = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      peakHours: prev.peakHours.map((period, i) =>
        i === index
          ? { ...period, [field]: value }
          : period
      ),
    }));
  };

  const removePeakHour = (index) => {
    setForm((prev) => ({
      ...prev,
      peakHours: prev.peakHours.filter((_, i) => i !== index),
    }));
  };

  // Update tariff
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!selectedTariff) {
      setError("Please select a tariff.");
      return;
    }

    if (!form.name.trim()) {
      setError("Tariff name is required.");
      return;
    }

    const normalRate = Number(form.normalRatePaisePerKWh);
    const peakRate = Number(form.peakRatePaisePerKWh);
    const idleFee = Number(form.idleFeePaisePerMinute);
    const gracePeriod = Number(form.idleGracePeriodMinutes);

    if (
      !Number.isInteger(normalRate) ||
      normalRate < 0 ||
      !Number.isInteger(peakRate) ||
      peakRate < 0 ||
      !Number.isInteger(idleFee) ||
      idleFee < 0 ||
      !Number.isInteger(gracePeriod) ||
      gracePeriod < 0
    ) {
      setError("Rates and grace period must be valid non-negative integer paise/minute values.");
      return;
    }

    if (!form.effectiveFrom) {
      setError("Effective start date is required.");
      return;
    }

    const effectiveFrom = new Date(form.effectiveFrom);
    const effectiveUntil = form.effectiveUntil
      ? new Date(form.effectiveUntil)
      : null;

    if (
      Number.isNaN(effectiveFrom.getTime()) ||
      (effectiveUntil &&
        (Number.isNaN(effectiveUntil.getTime()) ||
          effectiveUntil <= effectiveFrom))
    ) {
      setError("Effective end date must be later than the start date.");
      return;
    }

    for (const period of form.peakHours) {
      if (
        !period.startTime ||
        !period.endTime ||
        period.startTime === period.endTime
      ) {
        setError("Please enter valid start and end times for every peak-hour period.");
        return;
      }
    }

    const payload = {
      name: form.name.trim(),
      normalRatePaisePerKWh: normalRate,
      peakRatePaisePerKWh: peakRate,
      idleFeePaisePerMinute: idleFee,
      idleGracePeriodMinutes: gracePeriod,
      peakHours: form.peakHours,
      effectiveFrom: effectiveFrom.toISOString(),
      effectiveUntil: effectiveUntil
        ? effectiveUntil.toISOString()
        : null,
    };

    try {
      setSaving(true);

      const { data } = await api.put(
        `/api/tariffs/${selectedTariff._id}`,
        payload
      );

      setSuccess(data.message || "Tariff updated successfully.");

      setSelectedTariff(null);
      setForm(emptyForm);

      await fetchTariffs();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to update tariff."
      );
    } finally {
      setSaving(false);
    }
  };

  // Deactivate tariff
  const handleDeactivate = async (tariff) => {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate the tariff "${tariff.name}" for ${tariff.stationId?.name || "this station"}?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      setDeactivating(true);

      const { data } = await api.patch(
        `/api/tariffs/${tariff._id}/deactivate`
      );

      setSuccess(data.message || "Tariff deactivated successfully.");

      if (selectedTariff?._id === tariff._id) {
        setSelectedTariff(null);
        setForm(emptyForm);
      }

      await fetchTariffs();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to deactivate tariff."
      );
    } finally {
      setDeactivating(false);
    }
  };

  const cancelEdit = () => {
    setSelectedTariff(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
  };

  const formatRupees = (paise = 0) => {
    return `₹${(Number(paise) / 100).toFixed(2)}`;
  };

  return (
    <div className="admin-tariffs-page">

      {/* Header */}
      <div className="admin-tariffs-header">
        <div>
          <h3>Manage Tariffs</h3>
          <p>
            View and manage charging rates for your stations.
          </p>
        </div>

        <button
          className="btn btn-outline-secondary"
          onClick={fetchTariffs}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {/* Messages */}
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

      {/* Tariff List */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body p-4">

          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold mb-0">
              Active Tariffs
            </h5>

            <span className="badge bg-success">
              {tariffs.length} Tariffs
            </span>
          </div>

          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-success"></div>
              <p className="mt-2 text-muted">Loading tariffs...</p>
            </div>
          ) : tariffs.length === 0 ? (
            <div className="text-center text-muted py-4">
              No active tariffs found.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle admin-tariff-table">
                <thead>
                  <tr>
                    <th>Tariff</th>
                    <th>Station</th>
                    <th>Normal Rate</th>
                    <th>Peak Rate</th>
                    <th>Idle Fee</th>
                    <th>Effective From</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {tariffs.map((tariff) => (
                    <tr key={tariff._id}>
                      <td>
                        <strong>{tariff.name}</strong>
                      </td>

                      <td>
                        <div>
                          {tariff.stationId?.name || "Unknown"}
                        </div>
                        <small className="text-muted">
                          {tariff.stationId?.stationCode || "-"}
                        </small>
                      </td>

                      <td>
                        {formatRupees(
                          tariff.normalRatePaisePerKWh
                        )}/kWh
                      </td>

                      <td>
                        {formatRupees(
                          tariff.peakRatePaisePerKWh
                        )}/kWh
                      </td>

                      <td>
                        {formatRupees(
                          tariff.idleFeePaisePerMinute
                        )}/min
                      </td>

                      <td>
                        {new Date(
                          tariff.effectiveFrom
                        ).toLocaleDateString("en-IN")}
                      </td>

                      <td>
                        <div className="d-flex gap-2">
                          <button
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleEdit(tariff)}
                            disabled={deactivating}
                          >
                            <i className="bi bi-pencil-square me-1"></i>
                            Edit
                          </button>

                          <button
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => handleDeactivate(tariff)}
                            disabled={deactivating}
                          >
                            Deactivate
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Edit Form */}
      {selectedTariff && (
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-4">

            <div className="d-flex justify-content-between align-items-center mb-4">
              <div>
                <h5 className="fw-bold mb-1">
                  Update Tariff
                </h5>

                <p className="text-muted mb-0">
                  Station: {selectedTariff.stationId?.name || "Unknown"}
                  {" "}({selectedTariff.stationId?.stationCode || "-"})
                </p>
              </div>

              <button
                type="button"
                className="btn-close"
                onClick={cancelEdit}
                aria-label="Close"
              ></button>
            </div>

            <form onSubmit={handleSubmit}>

              {/* Basic Rates */}
              <h6 className="fw-bold mb-3">
                Tariff Details
              </h6>

              <div className="row g-3">

                <div className="col-md-6">
                  <label className="form-label">
                    Tariff Name *
                  </label>

                  <input
                    type="text"
                    className="form-control"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">
                    Normal Rate (Paise / kWh) *
                  </label>

                  <input
                    type="number"
                    className="form-control"
                    name="normalRatePaisePerKWh"
                    value={form.normalRatePaisePerKWh}
                    onChange={handleChange}
                    min="0"
                    step="1"
                    required
                  />

                  <small className="text-muted">
                    ₹{(Number(form.normalRatePaisePerKWh || 0) / 100).toFixed(2)} per kWh
                  </small>
                </div>

                <div className="col-md-6">
                  <label className="form-label">
                    Peak Rate (Paise / kWh) *
                  </label>

                  <input
                    type="number"
                    className="form-control"
                    name="peakRatePaisePerKWh"
                    value={form.peakRatePaisePerKWh}
                    onChange={handleChange}
                    min="0"
                    step="1"
                    required
                  />

                  <small className="text-muted">
                    ₹{(Number(form.peakRatePaisePerKWh || 0) / 100).toFixed(2)} per kWh
                  </small>
                </div>

                <div className="col-md-6">
                  <label className="form-label">
                    Idle Fee (Paise / minute) *
                  </label>

                  <input
                    type="number"
                    className="form-control"
                    name="idleFeePaisePerMinute"
                    value={form.idleFeePaisePerMinute}
                    onChange={handleChange}
                    min="0"
                    step="1"
                    required
                  />

                  <small className="text-muted">
                    ₹{(Number(form.idleFeePaisePerMinute || 0) / 100).toFixed(2)} per minute
                  </small>
                </div>

                <div className="col-md-6">
                  <label className="form-label">
                    Idle Grace Period (Minutes) *
                  </label>

                  <input
                    type="number"
                    className="form-control"
                    name="idleGracePeriodMinutes"
                    value={form.idleGracePeriodMinutes}
                    onChange={handleChange}
                    min="0"
                    step="1"
                    required
                  />
                </div>

              </div>

              <hr className="my-4" />

              {/* Peak Hours */}
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="fw-bold mb-0">
                  Peak Hours
                </h6>

                <button
                  type="button"
                  className="btn btn-sm btn-outline-success"
                  onClick={addPeakHour}
                >
                  <i className="bi bi-plus-circle me-1"></i>
                  Add Peak Period
                </button>
              </div>

              {form.peakHours.length === 0 ? (
                <p className="text-muted">
                  No peak-hour periods configured.
                </p>
              ) : (
                form.peakHours.map((period, index) => (
                  <div
                    className="row g-3 align-items-end mb-3"
                    key={index}
                  >
                    <div className="col-md-5">
                      <label className="form-label">
                        Start Time
                      </label>

                      <input
                        type="time"
                        className="form-control"
                        value={period.startTime}
                        onChange={(e) =>
                          updatePeakHour(
                            index,
                            "startTime",
                            e.target.value
                          )
                        }
                        required
                      />
                    </div>

                    <div className="col-md-5">
                      <label className="form-label">
                        End Time
                      </label>

                      <input
                        type="time"
                        className="form-control"
                        value={period.endTime}
                        onChange={(e) =>
                          updatePeakHour(
                            index,
                            "endTime",
                            e.target.value
                          )
                        }
                        required
                      />
                    </div>

                    <div className="col-md-2">
                      <button
                        type="button"
                        className="btn btn-outline-danger w-100"
                        onClick={() => removePeakHour(index)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}

              <hr className="my-4" />

              {/* Effective Dates */}
              <h6 className="fw-bold mb-3">
                Effective Period
              </h6>

              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">
                    Effective From *
                  </label>

                  <input
                    type="datetime-local"
                    className="form-control"
                    name="effectiveFrom"
                    value={form.effectiveFrom}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">
                    Effective Until
                  </label>

                  <input
                    type="datetime-local"
                    className="form-control"
                    name="effectiveUntil"
                    value={form.effectiveUntil}
                    onChange={handleChange}
                  />

                  <small className="text-muted">
                    Leave empty for no expiry date.
                  </small>
                </div>
              </div>

              <div className="alert alert-warning mt-4">
                <i className="bi bi-info-circle me-2"></i>
                A tariff already used by a booking or charging session
                cannot be edited. Your backend will reject that update.
              </div>

              <div className="d-flex justify-content-end gap-2 mt-4">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={cancelEdit}
                  disabled={saving}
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
                      Updating...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-check-circle me-2"></i>
                      Update Tariff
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

export default AdminTariffs;
