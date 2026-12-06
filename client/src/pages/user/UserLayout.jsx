
import { useState } from "react";
import { Outlet } from "react-router-dom";
import UserSidebar from "./UserSidebar";
import UserNavbar from "./UserNavbar";
import "./css/UserLayout.css";

function UserLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="user-layout">
      {sidebarOpen && (
        <div
          className="user-sidebar-overlay"
          onClick={closeSidebar}
        />
      )}

      <UserSidebar
        isOpen={sidebarOpen}
        onClose={closeSidebar}
      />

      <div className="user-main">
        <UserNavbar
          onMenuClick={() => setSidebarOpen((open) => !open)}
        />

        <main className="user-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default UserLayout;
