
import { useState } from "react";
import { Outlet } from "react-router-dom";

import TechnicianSidebar from "./TechnicianSidebar";
import TechnicianNavbar from "./TechnicianNavbar";

import "../css/role-layout.css";

function TechnicianLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="role-layout">

      {sidebarOpen && (
        <div
          className="role-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <TechnicianSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="role-main">

        <TechnicianNavbar
          onMenuClick={() => setSidebarOpen(!sidebarOpen)}
        />

        <main className="role-content">
          <Outlet />
        </main>

      </div>
    </div>
  );
}

export default TechnicianLayout;
