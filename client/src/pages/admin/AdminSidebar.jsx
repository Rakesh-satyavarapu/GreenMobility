
import { NavLink } from "react-router-dom";

function AdminSidebar() {

  const linkClass = ({ isActive }) =>
    `nav-link d-flex align-items-center gap-2 px-3 py-2 rounded mb-1 ${
      isActive
        ? "bg-success text-white"
        : "text-dark"
    }`;

  return (
    <aside
      className="bg-white border-end shadow-sm d-flex flex-column"
      style={{
        width: "260px",
        minHeight: "100vh",
        flexShrink: 0,
      }}
    >
      {/* Brand */}
      <div className="p-4 border-bottom">
        <h4 className="text-success fw-bold mb-1">
          <i className="bi bi-ev-front-fill me-2"></i>
          Green Charge
        </h4>
        <small className="text-muted">Admin Panel</small>
      </div>

      {/* Navigation */}
      <div className="p-3 flex-grow-1 overflow-auto">

        {/* Dashboard */}
        <small className="text-muted fw-bold px-3">
          OVERVIEW
        </small>

        <nav className="nav flex-column mt-2 mb-4">
          <NavLink to="/admin" end className={linkClass}>
            <i className="bi bi-speedometer2"></i>
            Dashboard
          </NavLink>
        </nav>

        {/* User Management */}
        <small className="text-muted fw-bold px-3">
          USER MANAGEMENT
        </small>

        <nav className="nav flex-column mt-2 mb-4">
          <NavLink to="/admin/users" className={linkClass}>
            <i className="bi bi-people"></i>
            All Users
          </NavLink>

          <NavLink to="/admin/staff" className={linkClass}>
            <i className="bi bi-person-badge"></i>
            All Staff
          </NavLink>

          <NavLink to="/admin/staff/pending" className={linkClass}>
            <i className="bi bi-person-check"></i>
            Pending Approvals
          </NavLink>
        </nav>

        {/* Network Management */}
        <small className="text-muted fw-bold px-3">
          NETWORK MANAGEMENT
        </small>

        <nav className="nav flex-column mt-2 mb-4">
          <NavLink to="/admin/stations" className={linkClass}>
            <i className="bi bi-geo-alt"></i>
            Stations
          </NavLink>

          <NavLink to="/admin/chargers" className={linkClass}>
            <i className="bi bi-ev-station"></i>
            Chargers
          </NavLink>
        </nav>

        {/* Operations */}
        <small className="text-muted fw-bold px-3">
          OPERATIONS
        </small>

        <nav className="nav flex-column mt-2 mb-4">
          <NavLink to="/admin/bookings" className={linkClass}>
            <i className="bi bi-calendar-check"></i>
            Bookings
          </NavLink>

          <NavLink to="/admin/sessions" className={linkClass}>
            <i className="bi bi-lightning-charge"></i>
            Charging Sessions
          </NavLink>

          <NavLink to="/admin/maintenance" className={linkClass}>
            <i className="bi bi-tools"></i>
            Maintenance
          </NavLink>
        </nav>

        {/* Finance */}
        <small className="text-muted fw-bold px-3">
          FINANCE
        </small>

        <nav className="nav flex-column mt-2">
          <NavLink to="/admin/payments" className={linkClass}>
            <i className="bi bi-credit-card"></i>
            Payments
          </NavLink>

          <NavLink to="/admin/invoices" className={linkClass}>
            <i className="bi bi-receipt"></i>
            Invoices
          </NavLink>
        </nav>

      </div>

      {/* Footer */}
      <div className="border-top p-3">
        <small className="text-muted">
          Green Mobility Charge Hub
        </small>
      </div>
    </aside>
  );
}

export default AdminSidebar;
