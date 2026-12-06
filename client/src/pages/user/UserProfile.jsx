
import { useEffect, useState } from "react";
import { getCurrentUser } from "../../utils/authApi";
import api from "../../utils/api";

function UserProfile() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
  });

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const userData = await getCurrentUser();

        setUser(userData);

        setFormData({
          name: userData.name || "",
          phone: userData.phone || "",
        });
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "Unable to load profile details."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleEdit = () => {
    setFormData({
      name: user.name || "",
      phone: user.phone || "",
    });

    setError("");
    setSuccess("");
    setIsEditing(true);
  };

  const handleCancel = () => {
    setFormData({
      name: user.name || "",
      phone: user.phone || "",
    });

    setError("");
    setIsEditing(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    const trimmedName = formData.name.trim();
    const trimmedPhone = formData.phone.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setError("Name must contain between 2 and 100 characters.");
      return;
    }

    if (!/^[6-9]\d{9}$/.test(trimmedPhone)) {
      setError("Please enter a valid 10-digit Indian phone number.");
      return;
    }

    try {
      setIsSaving(true);

      const response = await api.put("/api/users/me", {
        name: trimmedName,
        phone: trimmedPhone,
      });

      if (response.data.success) {
        const updatedUser = response.data.user;

        setUser((prev) => ({
          ...prev,
          ...updatedUser,
        }));

        setFormData({
          name: updatedUser.name,
          phone: updatedUser.phone || "",
        });

        setIsEditing(false);
        setSuccess(
          response.data.message || "Profile updated successfully."
        );
      } else {
        setError(
          response.data.message || "Unable to update profile."
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to update profile. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="container text-center py-5">
        <div className="spinner-border text-success" role="status"></div>
        <p className="mt-2">Loading profile...</p>
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="container py-4">
        <div className="alert alert-danger">{error}</div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="container-fluid py-3 px-3 px-md-4">

      {/* Page Heading */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h3 className="fw-bold mb-1">My Profile</h3>
          <p className="text-muted mb-0">
            Manage your personal and account information.
          </p>
        </div>

        <span className="badge bg-success px-3 py-2">
          <i className="bi bi-car-front-fill me-1"></i>
          EV Owner
        </span>
      </div>

      {/* Messages */}
      {success && (
        <div className="alert alert-success py-2 mb-3">
          <i className="bi bi-check-circle-fill me-2"></i>
          {success}
        </div>
      )}

      {error && (
        <div className="alert alert-danger py-2 mb-3">
          <i className="bi bi-exclamation-triangle-fill me-2"></i>
          {error}
        </div>
      )}

      {/* Compact Profile Card */}
      <div className="profile-card card border-0 shadow-sm">

        <div className="card-body p-3 p-md-4">

          {/* Profile Header */}
          <div className="d-flex align-items-center gap-3 mb-3">

            <div className="profile-avatar">
              <i className="bi bi-person-fill"></i>
            </div>

            <div className="flex-grow-1">
              <h5 className="fw-bold mb-1">
                {user.name}
              </h5>

              <p className="text-muted mb-1">
                {user.email}
              </p>

              <span className="badge bg-success-subtle text-success">
                {user.accountStatus}
              </span>
            </div>
             <div className="profile-value">
                  <span
                    className={`badge ${
                      user.isActive ? "bg-success" : "bg-danger"
                    }`}
                  >
                    {user.isActive ? "Active" : "Inactive"}
                  </span>
              </div>

          </div>

          <hr className="my-3" />

          {/* Profile Information */}
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold mb-0">
              Personal Information
            </h6>

            {!isEditing && (
              <button
                type="button"
                className="btn btn-outline-success btn-sm px-3"
                onClick={handleEdit}
              >
                <i className="bi bi-pencil-square me-2"></i>
                Edit Profile
              </button>
            )}
          </div>

          <form onSubmit={handleSave}>

            <div className="row g-3">

              {/* Full Name */}
              <div className="col-md-6">
                <div className="profile-info-box">
                  <label className="profile-label">
                    Full Name
                  </label>

                  {isEditing ? (
                    <input
                      type="text"
                      className="form-control"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      minLength={2}
                      maxLength={100}
                      required
                      placeholder="Enter your full name"
                    />
                  ) : (
                    <div className="profile-value">
                      {user.name}
                    </div>
                  )}
                </div>
              </div>

              {/* Email */}
              <div className="col-md-6">
                <div className="profile-info-box">
                  <label className="profile-label">
                    Email Address
                  </label>

                  <div className="profile-value">
                    {user.email}
                  </div>
                </div>
              </div>

              {/* Phone */}
              <div className="col-md-6">
                <div className="profile-info-box">
                  <label className="profile-label">
                    Phone Number
                  </label>

                  {isEditing ? (
                    <input
                      type="tel"
                      className="form-control"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      maxLength={10}
                      pattern="[6-9][0-9]{9}"
                      required
                      placeholder="Enter 10-digit phone number"
                    />
                  ) : (
                    <div className="profile-value">
                      {user.phone || "Not provided"}
                    </div>
                  )}
                </div>
              </div>

              {/* Role */}
              <div className="col-md-6">
                <div className="profile-info-box">
                  <label className="profile-label">
                    Account Role
                  </label>

                  <div className="profile-value text-capitalize">
                    {user.role}
                  </div>
                </div>
              </div>
            </div>

            {/* Edit Actions */}
            {isEditing && (
              <div className="d-flex justify-content-end gap-2 mt-3 pt-3 border-top">

                <button
                  type="button"
                  className="btn btn-outline-secondary px-3"
                  onClick={handleCancel}
                  disabled={isSaving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="btn btn-success px-3"
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>
                      Saving...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-check-circle me-2"></i>
                      Save Changes
                    </>
                  )}
                </button>

              </div>
            )}

          </form>

        </div>
      </div>

      {/* Page Styles */}
      <style>{`
        .profile-card {
          widht:100%;
          border-radius: 14px;
          background: #FFFFFF;
          border: 1px solid #E5E7EB !important;
        }

        .profile-avatar {
          width: 54px;
          height: 54px;
          min-width: 54px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 14px;
          background: #E8F7F0;
          color: #0BA56A;
          font-size: 29px;
        }

        .profile-info-box {
          height: 100%;
          padding: 12px 14px;
          border: 1px solid #E5E7EB;
          border-radius: 10px;
          background: #FAFBFC;
        }

        .profile-label {
          display: block;
          color: #64748B;
          font-size: 12px;
          font-weight: 500;
          margin-bottom: 6px;
        }

        .profile-value {
          color: #0F172A;
          font-size: 14px;
          font-weight: 600;
          overflow-wrap: anywhere;
        }

        .profile-card .form-control {
          min-height: 38px;
          font-size: 13px;
          border-radius: 8px;
        }

        .profile-card .form-control:focus {
          border-color: #0BA56A;
          box-shadow: 0 0 0 3px rgba(11, 165, 106, 0.12);
        }

        .profile-card .btn {
          font-size: 13px;
          font-weight: 600;
          border-radius: 8px;
        }

        .profile-card .btn-success {
          background: #0BA56A;
          border-color: #0BA56A;
        }

        .profile-card .btn-success:hover {
          background: #08915D;
          border-color: #08915D;
        }

        @media (max-width: 576px) {
          .profile-card .card-body {
            padding: 16px !important;
          }

          .profile-info-box {
            padding: 10px 12px;
          }
        }
      `}</style>

    </div>
  );
}

export default UserProfile;
