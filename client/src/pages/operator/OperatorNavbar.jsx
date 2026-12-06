
import { useLocation, useNavigate } from "react-router-dom";

import {
  Menu,
  RefreshCw,
} from "lucide-react";

const pageTitles = [
  { path: "/operator", title: "Station Console", end: true },
  { path: "/operator/bookings", title: "Customer Bookings" },
  { path: "/operator/sessions", title: "Active & Walk-In Sessions" },
  { path: "/operator/collections", title: "Invoices & Collections" },
];

function OperatorNavbar({ onMenuClick }) {

  const location = useLocation();
  const navigate = useNavigate();

  const currentPage =
    pageTitles.find((item) =>
      item.end
        ? location.pathname === item.path
        : location.pathname === item.path ||
          location.pathname.startsWith(item.path + "/")
    )?.title || "Station Operator";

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
          <span>Station Operator</span>
          <span className="breadcrumb-separator">/</span>
          <strong>{currentPage}</strong>
        </div>

      </div>

      <button
        className="role-sync-button"
        onClick={handleSync}
      >
        <RefreshCw size={15} />
        <span>Sync Station</span>
      </button>

    </header>
  );
}

export default OperatorNavbar;
