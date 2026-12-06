
import { useLocation, useNavigate } from "react-router-dom";
import { Menu, LogOut } from "lucide-react";
import api from "../../utils/api";

const pageTitles = [
  { path: "/admin", title: "Dashboard", end: true },
  { path: "/admin/users", title: "Users & Staff" },
  { path: "/admin/staff/pending", title: "Pending Staff Approvals" },
  { path: "/admin/stations", title: "Stations" },
  { path: "/admin/chargers", title: "Chargers" },
  { path: "/admin/bookings", title: "Bookings" },
  { path: "/admin/sessions", title: "Charging Sessions" },
  { path: "/admin/maintenance", title: "Maintenance" },
  { path: "/admin/payments", title: "Payments" },
  { path: "/admin/invoices", title: "Invoices" },
  { path: "/admin/tariffs", title: "Manage Tariffs" }
];

function AdminNavbar({ onMenuClick }) {
  const location = useLocation();
  const navigate = useNavigate();

  const currentPage =
    pageTitles.find(
      (item) =>
        item.end
          ? location.pathname === item.path
          : location.pathname === item.path ||
            location.pathname.startsWith(item.path + "/")
    )?.title || "Admin Panel";

  const handleLogout = async () => {
    try {
      await api.post("/api/auth/logout");
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <header className="admin-navbar">
      <div className="navbar-left">
        <button
          className="mobile-menu-button"
          onClick={onMenuClick}
          aria-label="Open menu"
        >
          <Menu size={23} />
        </button>

        <div>
          <h5>{currentPage}</h5>
          <p>Green Mobility Charge Hub</p>
        </div>
      </div>

      <button className="logout-button" onClick={handleLogout}>
        <LogOut size={17} />
        <span>Sign out</span>
      </button>
    </header>
  );
}

export default AdminNavbar;
