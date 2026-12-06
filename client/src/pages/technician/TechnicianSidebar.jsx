
import { NavLink } from "react-router-dom";

import {
  Wrench,
  MapPin,
  History,
  Zap,
  X,
  LogOut
} from "lucide-react";

import api from "../../utils/api";

const navigation = [
  {
    label: "Active Tickets",
    path: "/technician",
    icon: Wrench,
    end: true,
  },
  {
    label: "Assigned Stations",
    path: "/technician/stations",
    icon: MapPin,
  },
  {
    label: "Repair History",
    path: "/technician/history",
    icon: History,
  },
];

function TechnicianSidebar({ isOpen, onClose }) {

  const handleLogout = async () => {
    try {
      await api.post("/api/auth/logout");
      window.location.replace("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <aside
      className={`role-sidebar ${isOpen ? "role-sidebar-open" : ""}`}
    >

      <div className="role-brand">
        <div className="role-brand-icon">
          <Zap size={21} />
        </div>

        <span>Green Mobility Hub</span>

        <button
          className="role-sidebar-close"
          onClick={onClose}
          aria-label="Close menu"
        >
          <X size={21} />
        </button>
      </div>

      <nav className="role-navigation">

        {navigation.map(({ label, path, icon: Icon, end }) => (
          <NavLink
            key={path}
            to={path}
            end={end}
            onClick={onClose}
            className={({ isActive }) =>
              `role-nav-link ${isActive ? "active" : ""}`
            }
          >
            <Icon size={19} strokeWidth={1.9} />
            <span>{label}</span>
          </NavLink>
        ))}

      </nav>

      <div className="role-sidebar-footer">

        <div className="role-user-info">
          <div className="role-user-name">Technician</div>

          <div className="role-user-role">
            Maintenance Technician
            <span className="live-indicator"> · Live Sync</span>
          </div>
        </div>

        <button
          className="role-signout-button"
          onClick={handleLogout}
        >
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>

      </div>

    </aside>
  );
}

export default TechnicianSidebar;
