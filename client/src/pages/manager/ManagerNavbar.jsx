
import { useLocation, useNavigate } from "react-router-dom";
import { Menu, LogOut } from "lucide-react";
import api from "../../utils/api";

const pageTitles = [
  { path: "/manager", title: "Dashboard", end: true },
  { path: "/manager/stations", title: "My Assigned Stations" },
  { path: "/manager/sessions", title: "Charging Activity" },
  { path: "/manager/revenue", title: "Revenue & Payments" },
  { path: "/manager/maintenance", title: "Maintenance Overview" },
  { path: "/manager/reports", title: "Reports" },
];

function ManagerNavbar({ onMenuClick }) {
  const location = useLocation();
  const navigate = useNavigate();

  const currentPage =
    pageTitles.find((item) =>
      item.end
        ? location.pathname === item.path
        : location.pathname === item.path ||
          location.pathname.startsWith(item.path + "/")
    )?.title || "Operations Manager";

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

export default ManagerNavbar;
