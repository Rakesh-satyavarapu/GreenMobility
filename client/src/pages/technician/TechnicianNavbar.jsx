
import { useLocation, useNavigate } from "react-router-dom";

import {
  Menu,
  RefreshCw
} from "lucide-react";

const pageTitles = [
  { path: "/technician", title: "Active Tickets", end: true },
  { path: "/technician/stations", title: "Assigned Stations" },
  { path: "/technician/history", title: "Repair History" },
];

function TechnicianNavbar({ onMenuClick }) {

  const location = useLocation();
  const navigate = useNavigate();

  const currentPage =
    pageTitles.find((item) =>
      item.end
        ? location.pathname === item.path
        : location.pathname === item.path ||
          location.pathname.startsWith(item.path + "/")
    )?.title || "Technician";

  const handleSync = () => {
    navigate(0);
  };

  return (
    <header className="role-navbar">

      <div className="role-navbar-left">

        <button
          className="role-menu-button"
          onClick={onMenuClick}
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>

        <div className="role-breadcrumb">
          <span>Maintenance Technician</span>
          <span className="breadcrumb-separator">/</span>
          <strong>{currentPage}</strong>
        </div>

      </div>

      <button
        className="role-sync-button"
        onClick={handleSync}
      >
        <RefreshCw size={15} />
        <span>Sync Queue</span>
      </button>

    </header>
  );
}

export default TechnicianNavbar;
