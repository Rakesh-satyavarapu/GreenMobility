
import { useEffect, useState } from "react";
import { getCurrentUser } from "../../utils/authApi";

function UserProfile() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const userData = await getCurrentUser();
        setUser(userData);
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

  if (loading) {
    return (
      <div className="container text-center py-5">
        <div className="spinner-border text-success" role="status"></div>
        <p className="mt-2">Loading profile...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container py-4">
        <div className="alert alert-danger">{error}</div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold">My Profile</h2>
          <p className="text-muted">
            View your registered account information.
          </p>
        </div>

        <span className="badge bg-success fs-6">
          EV Owner
        </span>
      </div>

      <div className="card shadow-sm border-0">
        <div className="card-body p-4">

          <div className="text-center mb-4">
            <i className="bi bi-person-circle text-success display-1"></i>
            <h4 className="fw-bold mt-2">{user.name}</h4>
            <span className="badge bg-success">
              {user.accountStatus}
            </span>
          </div>

          <hr />

          <div className="row g-4">

            <div className="col-md-6">
              <label className="form-label text-muted">
                Full Name
              </label>
              <p className="fw-semibold">{user.name}</p>
            </div>

            <div className="col-md-6">
              <label className="form-label text-muted">
                Email Address
              </label>
              <p className="fw-semibold">{user.email}</p>
            </div>

            <div className="col-md-6">
              <label className="form-label text-muted">
                Phone Number
              </label>
              <p className="fw-semibold">
                {user.phone || "Not provided"}
              </p>
            </div>

            <div className="col-md-6">
              <label className="form-label text-muted">
                Account Role
              </label>
              <p className="fw-semibold">{user.role}</p>
            </div>

            <div className="col-md-6">
              <label className="form-label text-muted">
                Account Status
              </label>
              <p>
                <span className="badge bg-success">
                  {user.isActive ? "Active" : "Inactive"}
                </span>
              </p>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

export default UserProfile;
