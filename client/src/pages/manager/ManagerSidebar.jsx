
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  MapPin,
  Activity,
  IndianRupee,
  Wrench,
  FileBarChart,
  X,
  Leaf,
} from "lucide-react";

const navigation = [
  {
    label: "Dashboard",
    path: "/manager",
    icon: LayoutDashboard,
    end: true,
  },
  {
    label: "My Assigned Stations",
    path: "/manager/stations",
    icon: MapPin,
  },
  {
    label: "Charging Activity",
    path: "/manager/sessions",
    icon: Activity,
  },
  {
    label: "Revenue & Payments",
    path: "/manager/revenue",
    icon: IndianRupee,
  },
  {
    label: "Maintenance Overview",
    path: "/manager/maintenance",
    icon: Wrench,
  },
  {
    label: "Reports",
    path: "/manager/reports",
    icon: FileBarChart,
  },
];

function ManagerSidebar({ isOpen, onClose }) {
  return (
    <aside className={`admin-sidebar ${isOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-brand">
        <div className="brand-icon">
          <Leaf size={21} />
        </div>

        <span>Green Mobility Hub</span>

        <button
          className="sidebar-close"
          onClick={onClose}
          aria-label="Close menu"
        >
          <X size={21} />
        </button>
      </div>

      <nav className="sidebar-navigation">
        {navigation.map(({ label, path, icon: Icon, end }) => (
          <NavLink
            key={path}
            to={path}
            end={end}
            onClick={onClose}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "active" : ""}`
            }
          >
            <Icon size={19} strokeWidth={1.9} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="admin-avatar">M</div>

        <div>
          <div className="admin-name">Operations Manager</div>
          <div className="admin-role">Station Monitoring</div>
        </div>
      </div>
    </aside>
  );
}

export default ManagerSidebar;
