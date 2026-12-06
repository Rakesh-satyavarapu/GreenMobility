import {BrowserRouter,Routes,Route,Navigate,} from "react-router-dom";

import AuthPage from "./pages/AuthPage";
import UserLayout from "./pages/user/UserLayout";

import AdminLayout from "./pages/admin/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminPendingStaff from "./pages/admin/AdminPendingStaff";
import AdminOperators from "./pages/admin/AdminOperators";
import AdminTechnicians from "./pages/admin/AdminTechnicians";
import AdminManagers from "./pages/admin/AdminManagers";
import AdminStations from "./pages/admin/AdminStations";
import CreateStation from "./pages/admin/CreateStation";
import EditStation from "./pages/admin/EditStation";
import AdminChargers from "./pages/admin/AdminChargers";
import CreateCharger from "./pages/admin/CreateCharger";
import EditCharger from "./pages/admin/EditCharger";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminBookings from "./pages/admin/AdminBookings";
import AdminChargingSessions from "./pages/admin/AdminChargingSessions";
import AdminMaintenance from "./pages/admin/AdminMaintenance";
import AdminPayments from "./pages/admin/AdminPayments";
import AdminInvoices from "./pages/admin/AdminInvoices";
import AdminTariffs from "./pages/admin/AdminTariffs";

import UserDashboard from "./pages/user/UserDashboard";
import UserProfile from "./pages/user/UserProfile";
import MyVehicles from "./pages/user/MyVehicles";
import EditVehicle from "./pages/user/EditVehicle";
import RegisterVehicle from "./pages/user/RegisterVehicle";
import StationSearch from "./pages/user/StationSearch";
import Booking from "./pages/user/CreateBooking";
import MyBookings from "./pages/user/MyBookings";
import MySessions from "./pages/user/MySessions";
import MyInvoices from "./pages/user/MyInvoices";
import InvoiceDetails from "./pages/user/InvoiceDetails";
import PayInvoice from "./pages/user/PayInvoice";
import MyPayments from "./pages/user/MyPayments";
import PaymentDetails from "./pages/user/PaymentDetails";

import TechnicianLayout from "./pages/technician/TechnicianLayout";
import TechnicianDashboard from "./pages/technician/TechnicianDashboard";
import TechnicianMaintenance from "./pages/technician/TechnicianMaintenance";
import TechnicianStations from "./pages/technician/TechnicianStations";
import TechnicianRepairHistory from "./pages/technician/TechnicianRepairHistory";

import OperatorDashboard from "./pages/operator/OperatorDashboard";
import OperatorLayout from "./pages/operator/OperatorLayout";
import OperatorBookings from "./pages/operator/OperatorBookings";
import OperatorSessions from "./pages/operator/OperatorSessions";
import OperatorCollections from "./pages/operator/OperatorCollections";

import ManagerLayout from "./pages/manager/ManagerLayout";
import ManagerDashboard from "./pages/manager/ManagerDashboard";
import ManagerStations from "./pages/manager/ManagerStations";
import ManagerChargingActivity from "./pages/manager/ManagerChargingActivity";
import ManagerRevenue from "./pages/manager/ManagerRevenue";
import ManagerMaintenance from "./pages/manager/ManagerMaintenance";
import ManagerReports from "./pages/manager/ManagerReports";
import ProtectedRoute from "./components/ProtectedRoute";

// Temporary page until we create the actual component
function ComingSoon({ title }) {
  return (
    <div className="container py-5">
      <h2>{title}</h2>
      <p className="text-muted">
        This page will be implemented soon.
      </p>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Register */}
        <Route path="/login" element={<AuthPage />} />        
        
        {/* Login */}
        <Route path="/login" element={<AuthPage />} />
        
        {/* Admin */}
        <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="stations" element={<AdminStations />} />
            <Route path="stations/create" element={<CreateStation />} />
            <Route path="stations/:id/edit" element={<EditStation />} />
            <Route path="staff/pending" element={<AdminPendingStaff />} />
            <Route path="operators" element={<AdminOperators />} />
            <Route path="technicians" element={<AdminTechnicians />} />
            <Route path="managers" element={<AdminManagers />} />
            <Route path="chargers" element={<AdminChargers />} />
            <Route path="chargers/create" element={<CreateCharger />} />
            <Route path="chargers/:id/edit" element={<EditCharger />} />
            <Route path="bookings" element={<AdminBookings />} />
            <Route path="sessions" element={<AdminChargingSessions />}/>
            <Route path="maintenance" element={<AdminMaintenance />} />
            <Route path="payments" element={<AdminPayments />} />
            <Route path="invoices" element={<AdminInvoices />} />
            <Route path="tariffs" element={<AdminTariffs />} />
          </Route>
        </Route>
        
        {/* EV Owner */}        
        <Route element={<ProtectedRoute allowedRoles={["EV_OWNER"]} />}>
          <Route path="/user" element={<UserLayout />}>

            {/* Dashboard */}
            <Route index element={<UserDashboard />} />

            {/* Profile */}
            <Route path="profile" element={<UserProfile />} />

            {/* Vehicles */}
            <Route path="vehicles" element={<MyVehicles />} />
            <Route path="vehicles/register" element={<RegisterVehicle />} />
            <Route path="/user/vehicles/edit/:vehicleId" element={<EditVehicle />}/>

            {/* Stations */}
            <Route path="stations" element={<StationSearch />} />

            {/* Bookings */}
            <Route path="bookings/new" element={<Booking />} />
            <Route path="bookings" element={<MyBookings />} />

            {/* Charging Sessions */}
            <Route path="sessions" element={<MySessions />} />

            {/* Invoices */}
            <Route path="invoices" element={<MyInvoices />} />
            <Route path="invoices/:id" element={<InvoiceDetails />} />
            <Route path="invoices/:id/pay" element={<PayInvoice />} />

            {/* Payments */}
            <Route path="payments" element={<MyPayments />} />
            <Route path="payments/:id" element={<PaymentDetails />} />

          </Route>
        </Route>
        
        {/* Station Operator */}
        <Route element={<ProtectedRoute allowedRoles={["STATION_OPERATOR"]} />}>
          <Route path="/operator" element={<OperatorLayout />}>
            <Route index element={<OperatorDashboard />} />
            <Route path="bookings" element={<OperatorBookings />} />
            <Route path="sessions" element={<OperatorSessions />} />
            <Route path="collections" element={<OperatorCollections />} />
          </Route>
        </Route>

        {/* Maintenance Technician */}
          <Route element={<ProtectedRoute allowedRoles={["MAINTENANCE_TECHNICIAN"]} />}>
            <Route path="/technician" element={<TechnicianLayout />}>
            <Route index element={<TechnicianMaintenance />} />
            <Route path="stations" element={<TechnicianStations />} />
            <Route path="history" element={<TechnicianRepairHistory />} />
          </Route>
        </Route>

        {/* Operations Manager */}
        <Route element={<ProtectedRoute allowedRoles={["OPERATIONS_MANAGER"]} />}>
          <Route path="/manager" element={<ManagerLayout />}>
            <Route index element={<ManagerDashboard />} />
            <Route path="stations" element={<ManagerStations />} />
            <Route path="sessions" element={<ManagerChargingActivity />}/>
            <Route path="revenue" element={<ManagerRevenue />} />
            <Route path="maintenance" element={<ManagerMaintenance />}/>
            <Route path="reports" element={<ManagerReports />} />
          </Route>
        </Route>

        {/* Unauthorized */}
        <Route
          path="/unauthorized"
          element={<h2 className="text-center mt-5">403 - Unauthorized Access</h2>}
        />

        {/* Default */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
