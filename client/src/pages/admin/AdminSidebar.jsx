
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  MapPin,
  Zap,
  CalendarCheck,
  Activity,
  Wrench,
  CreditCard,
  Receipt,
  X,
  Leaf,
  IndianRupee
} from "lucide-react";

const navigation = [
  { label: "Dashboard", path: "/admin", icon: LayoutDashboard, end: true },
  { label: "Users & Staff", path: "/admin/users", icon: Users },
  { label: "Stations", path: "/admin/stations", icon: MapPin },
  { label: "Chargers", path: "/admin/chargers", icon: Zap },
  { label: "Bookings", path: "/admin/bookings", icon: CalendarCheck },
  { label: "Charging Sessions", path: "/admin/sessions", icon: Activity },
  { label: "Maintenance", path: "/admin/maintenance", icon: Wrench },
  { label: "Payments", path: "/admin/payments", icon: CreditCard },
  { label: "Invoices", path: "/admin/invoices", icon: Receipt },
  { label: "Manage Tariffs",path: "/admin/tariffs",icon:IndianRupee}
];

function AdminSidebar({ isOpen, onClose }) {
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
        <div className="admin-avatar">A</div>
        <div>
          <div className="admin-name">Network Administrator</div>
          <div className="admin-role">Administrator</div>
        </div>
      </div>
    </aside>
  );
}

export default AdminSidebar;
