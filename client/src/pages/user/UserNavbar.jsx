import { useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  LogOut,
  RefreshCw,
  UserCircle,
} from "lucide-react";
import api from "../../utils/api";

const pageTitles = [
  { path: "/user", title: "Dashboard", end: true },
  { path: "/user/profile", title: "My Profile" },
  { path: "/user/vehicles/register", title: "Register Vehicle" },
  { path: "/user/vehicles", title: "My Vehicles" },
  { path: "/user/stations", title: "Find Charging Stations" },
  { path: "/user/bookings/new", title: "Book Charging Slot" },
  { path: "/user/bookings", title: "My Bookings" },
  { path: "/user/sessions", title: "Charging Sessions" },
  { path: "/user/payments", title: "My Payments" },
  { path: "/user/invoices", title: "My Invoices" },
];

function UserNavbar({ onMenuClick }) {
  const location = useLocation();
  const navigate = useNavigate();

  const currentPage =
    pageTitles.find((item) =>
      item.end
        ? location.pathname === item.path
        : location.pathname === item.path ||
          location.pathname.startsWith(item.path + "/")
    )?.title || "EV Owner";

  const handleLogout = async () => {
    try {
      await api.post("/api/auth/logout");
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const handleRefresh = () => {
    window.location.reload();
  };

  return (
    <header className="user-navbar">
      <div className="user-navbar-left">
        <button
          className="user-mobile-menu-button"
          onClick={onMenuClick}
          aria-label="Open menu"
        >
          <Menu size={23} />
        </button>

        <div className="user-navbar-heading">
          <div className="user-breadcrumb">
            <span>EV Owner</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{currentPage}</strong>
          </div>

          <p>Green Mobility Charge Hub</p>
        </div>
      </div>

      <div className="user-navbar-right">
        <button
          className="user-refresh-button"
          onClick={handleRefresh}
        >
          <RefreshCw size={16} />
          <span>Refresh Live Status</span>
        </button>

        <div className="user-navbar-profile">
          <div className="user-navbar-avatar">
            <UserCircle size={22} />
          </div>

          <div className="user-navbar-user-info">
            <strong>EV Owner</strong>
            <span>Customer Account</span>
          </div>
        </div>

        <button
          className="user-logout-button"
          onClick={handleLogout}
        >
          <LogOut size={17} />
          <span>Sign Out</span>
        </button>
      </div>
    </header>
  );
}

export default UserNavbar;