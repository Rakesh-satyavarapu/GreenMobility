
import { useState } from "react";
import { Outlet } from "react-router-dom";

import OperatorSidebar from "./OperatorSidebar";
import OperatorNavbar from "./OperatorNavbar";

import "../css/role-layout.css";

function OperatorLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="role-layout">

      {sidebarOpen && (
        <div
          className="role-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <OperatorSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="role-main">

        <OperatorNavbar
          onMenuClick={() => setSidebarOpen(!sidebarOpen)}
        />

        <main className="role-content">
          <Outlet />
        </main>

      </div>
    </div>
  );
}

export default OperatorLayout;
