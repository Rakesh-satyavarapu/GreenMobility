
import { Outlet } from "react-router-dom";

import AdminSidebar from "./AdminSidebar";
import AdminNavbar from "./AdminNavbar";

function AdminLayout() {
  return (
    <div className="d-flex min-vh-100 bg-light">

      {/* Sidebar */}
      <AdminSidebar />

      {/* Main Content */}
      <div className="flex-grow-1 d-flex flex-column">

        {/* Navbar */}
        <AdminNavbar />

        {/* Page Content */}
        <main className="p-4">
          <Outlet />
        </main>

      </div>
    </div>
  );
}

export default AdminLayout;
