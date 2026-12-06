
import { useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";

import {
  Leaf,
  LayoutDashboard,
  MapPin,
  CarFront,
  CalendarCheck,
  Zap,
  Receipt,
  UserRound,
  ChevronDown,
  X,
} from "lucide-react";

const navigation = [
  { label: "Dashboard", path: "/user", icon: LayoutDashboard },
  { label: "Find Chargers & Map", path: "/user/stations", icon: MapPin },
  { label: "My Vehicles", path: "/user/vehicles", icon: CarFront },
  { label: "My Bookings", path: "/user/bookings", icon: CalendarCheck },
  { label: "Charging Sessions", path: "/user/sessions", icon: Zap },
  { label: "Profile", path: "/user/profile", icon: UserRound },
];

function UserSidebar({
  isOpen,
  onClose,
  userName = "EV Owner",
}) {
  const location = useLocation();

  const isBillingRoute =
    location.pathname.startsWith("/user/invoices") ||
    location.pathname.startsWith("/user/payments");

  const [billingOpen, setBillingOpen] = useState(isBillingRoute);

  return (
    <aside className={`user-sidebar ${isOpen ? "user-sidebar-open" : ""}`}>

      {/* Brand */}
      <div className="user-sidebar-brand">
        <Link
          to="/user"
          className="user-brand-link"
          onClick={onClose}
        >
          <div className="user-brand-icon">
            <Leaf size={23} />
          </div>

          <span>Green Mobility Hub</span>
        </Link>

        <button
          className="user-sidebar-close"
          onClick={onClose}
          aria-label="Close menu"
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation */}
      <div className="user-sidebar-label">WORKSPACE</div>

      <nav className="user-sidebar-navigation">

        {navigation.slice(0, 5).map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/user"}
            onClick={onClose}
            className={({ isActive }) =>
              `user-sidebar-link ${isActive ? "active" : ""}`
            }
          >
            <Icon size={19} />
            <span>{label}</span>
          </NavLink>
        ))}

        {/* Billing */}
        <button
          type="button"
          className={`user-sidebar-link user-sidebar-group ${
            isBillingRoute ? "active" : ""
          }`}
          onClick={() => setBillingOpen((previous) => !previous)}
        >
          <Receipt size={19} />
          <span>Invoices & Payments</span>

          <ChevronDown
            size={16}
            className={billingOpen ? "billing-chevron-open" : ""}
          />
        </button>

        {billingOpen && (
          <div className="user-sidebar-submenu">
            <NavLink
              to="/user/invoices"
              onClick={onClose}
              className={({ isActive }) =>
                `user-sidebar-sublink ${isActive ? "active" : ""}`
              }
            >
              Invoices
            </NavLink>

            <NavLink
              to="/user/payments"
              onClick={onClose}
              className={({ isActive }) =>
                `user-sidebar-sublink ${isActive ? "active" : ""}`
              }
            >
              Payments
            </NavLink>
          </div>
        )}

        {/* Profile */}
        <NavLink
          to="/user/profile"
          onClick={onClose}
          className={({ isActive }) =>
            `user-sidebar-link ${isActive ? "active" : ""}`
          }
        >
          <UserRound size={19} />
          <span>Profile</span>
        </NavLink>

      </nav>

      {/* Footer */}
      <div className="user-sidebar-footer">
        <div className="user-footer-avatar">
          <UserRound size={20} />
        </div>

        <div className="user-footer-info">
          <strong>{userName}</strong>
          <span>EV Owner · Live Sync</span>
        </div>
      </div>

    </aside>
  );
}

export default UserSidebar;
