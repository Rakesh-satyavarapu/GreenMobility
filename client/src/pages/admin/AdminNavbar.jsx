
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../utils/api";

function AdminNavbar() {
  const navigate = useNavigate();
  const location = useLocation();

  const pageTitles = {
    "/admin": "Admin Dashboard",
    "/admin/users": "All Users",
    "/admin/staff/pending": "Pending Staff Approvals",
    "/admin/operators": "Station Operators",
    "/admin/technicians": "Maintenance Technicians",
    "/admin/managers": "Operations Managers",
    "/admin/stations": "Station Management",
    "/admin/chargers": "Charger Management",
    "/admin/bookings": "Booking Management",
    "/admin/sessions": "Charging Sessions",
    "/admin/maintenance": "Maintenance Management",
    "/admin/payments": "Payment Management",
    "/admin/invoices": "Invoice Management",
  };

  const pageTitle = pageTitles[location.pathname] || "Admin Panel";

  const handleLogout = async () => {
    try {
      await api.post("/api/auth/logout");
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <nav className="navbar bg-white border-bottom px-4 py-3 shadow-sm">
      <div className="container-fluid">
        <div>
          <h5 className="mb-0 fw-bold">{pageTitle}</h5>
          <small className="text-muted">
            Green Mobility Charge Hub
          </small>
        </div>

        <div className="d-flex align-items-center gap-3">
          <div className="text-end d-none d-md-block">
            <small className="text-muted">
              {new Date().toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </small>
          </div>

          <div className="d-flex align-items-center gap-2">
            <div
              className="bg-success text-white rounded-circle d-flex align-items-center justify-content-center fw-bold"
              style={{ width: "38px", height: "38px" }}
            >
              A
            </div>

            <div className="d-none d-sm-block">
              <div className="fw-semibold">Administrator</div>
              <small className="text-muted">ADMIN</small>
            </div>
          </div>

          <button
            className="btn btn-outline-danger btn-sm"
            onClick={handleLogout}
          >
            <i className="bi bi-box-arrow-right me-1"></i>
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}

export default AdminNavbar;
