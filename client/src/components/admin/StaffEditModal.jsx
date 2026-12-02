
import { useEffect, useState } from "react";
import api from "../../utils/api";

function StaffEditModal({ staff, onClose, onSaved }) {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    qualification: "",
    specialization: "",
    experienceYears: 0,
    address: "",
    certifications: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const hasProfessionalDetails = [
    "MAINTENANCE_TECHNICIAN",
    "OPERATIONS_MANAGER",
  ].includes(staff?.role);

  useEffect(() => {
    if (!staff) return;

    const details = staff.professionalDetails || {};

    setFormData({
      name: staff.name || "",
      email: staff.email || "",
      phone: staff.phone || "",
      qualification: details.qualification || "",
      specialization: details.specialization || "",
      experienceYears: details.experienceYears ?? 0,
      address: details.address || "",
      certifications: (details.certifications || []).join(", "),
    });

    setError("");
  }, [staff]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      setError("");

      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
      };

      if (hasProfessionalDetails) {
        payload.professionalDetails = {
          qualification: formData.qualification.trim(),
          specialization: formData.specialization.trim(),
          experienceYears: Number(formData.experienceYears),
          address: formData.address.trim(),
          certifications: formData.certifications
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
        };
      }

      await api.put(`/api/admin/staff/${staff._id}`, payload);

      await onSaved();
      onClose();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to update staff details."
      );
    } finally {
      setLoading(false);
    }
  };

  if (!staff) return null;

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
    >
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div className="modal-content">
          <form onSubmit={handleSubmit}>
            <div className="modal-header">
              <h5 className="modal-title">Edit Staff Details</h5>

              <button
                type="button"
                className="btn-close"
                onClick={onClose}
                disabled={loading}
              ></button>
            </div>

            <div className="modal-body">
              {error && (
                <div className="alert alert-danger">{error}</div>
              )}

              <h6 className="fw-bold mb-3">Basic Information</h6>

              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Full Name</label>
                  <input
                    type="text"
                    name="name"
                    className="form-control"
                    value={formData.name}
                    onChange={handleChange}
                    minLength="2"
                    maxLength="100"
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    name="email"
                    className="form-control"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Phone</label>
                  <input
                    type="tel"
                    name="phone"
                    className="form-control"
                    value={formData.phone}
                    onChange={handleChange}
                    pattern="[6-9][0-9]{9}"
                    maxLength="10"
                    required
                  />
                </div>
              </div>

              {hasProfessionalDetails && (
                <>
                  <hr className="my-4" />
                  <h6 className="fw-bold mb-3">
                    Professional Information
                  </h6>

                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Qualification</label>
                      <input
                        type="text"
                        name="qualification"
                        className="form-control"
                        value={formData.qualification}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Specialization</label>
                      <input
                        type="text"
                        name="specialization"
                        className="form-control"
                        value={formData.specialization}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">
                        Experience (Years)
                      </label>
                      <input
                        type="number"
                        name="experienceYears"
                        className="form-control"
                        value={formData.experienceYears}
                        onChange={handleChange}
                        min="0"
                        max="60"
                        step="1"
                        required
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label">
                        Professional Address
                      </label>
                      <textarea
                        name="address"
                        className="form-control"
                        rows="2"
                        value={formData.address}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label">Certifications</label>
                      <input
                        type="text"
                        name="certifications"
                        className="form-control"
                        value={formData.certifications}
                        onChange={handleChange}
                        placeholder="AWS, EV Maintenance, Electrical Safety"
                      />
                      <small className="text-muted">
                        Separate multiple certifications with commas.
                      </small>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="btn btn-success"
                disabled={loading}
              >
                {loading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default StaffEditModal;
