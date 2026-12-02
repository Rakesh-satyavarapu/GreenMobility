import {BrowserRouter,Routes,Route,Navigate,} from "react-router-dom";

import Login from "./pages/Login";

import AdminLayout from "./pages/admin/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminPendingStaff from "./pages/admin/AdminPendingStaff";
import AdminOperators from "./pages/admin/AdminOperators";
import AdminTechnicians from "./pages/admin/AdminTechnicians";
import AdminManagers from "./pages/admin/AdminManagers";
import AdminStations from "./pages/admin/AdminStations";
import CreateStation from "./pages/admin/CreateStation";
import EditStation from "./pages/admin/EditStation";

import UserDashboard from "./pages/user/UserDashboard";
import UserProfile from "./pages/user/UserProfile";
import MyVehicles from "./pages/user/MyVehicles";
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

import OperatorDashboard from "./pages/OperatorDashboard";
import TechnicianDashboard from "./pages/TechnicianDashboard";
import ManagerDashboard from "./pages/ManagerDashboard";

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
        {/* Login */}
        <Route path="/login" element={<Login />} />

        {/* Admin */}
        <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="stations" element={<AdminStations />} />
            <Route path="stations/create" element={<CreateStation />} />
            <Route path="stations/:id/edit" element={<EditStation />} />
            <Route path="staff/pending" element={<AdminPendingStaff />} />
            <Route path="operators" element={<AdminOperators />} />
            <Route path="technicians" element={<AdminTechnicians />} />
            <Route path="managers" element={<AdminManagers />} />
            
          </Route>
        </Route>
        {/* EV Owner */}
        <Route element={<ProtectedRoute allowedRoles={["EV_OWNER"]} />}>
          
          <Route path="/user" element={<UserDashboard />} />
          <Route path="/user/profile" element={<UserProfile />}/>
          
          <Route path="/user/vehicles" element={<MyVehicles />} />
          <Route path="/user/vehicles/register" element={<RegisterVehicle />}/>
          
          <Route path="/user/stations" element={<StationSearch />}/>
          
          <Route path="/user/bookings/new" element={<Booking />}/>
          <Route path="/user/bookings" element={<MyBookings />} />
          
          <Route path="/user/sessions" element={<MySessions />}/>

          <Route path="/user/invoices" element={<MyInvoices />} />
          <Route path="/user/invoices/:id" element={<InvoiceDetails />}/>
          <Route path="/user/invoices/:id/pay" element={<PayInvoice />}/>
          
          <Route path="/user/payments" element={<MyPayments />} />
          <Route path="/user/payments/:id" element={<PaymentDetails />} />

        </Route>

        {/* Station Operator */}
        <Route element={<ProtectedRoute allowedRoles={["STATION_OPERATOR"]} />}>
          <Route path="/operator" element={<OperatorDashboard />} />
        </Route>

        {/* Maintenance Technician */}
        <Route element={<ProtectedRoute allowedRoles={["MAINTENANCE_TECHNICIAN"]} />}>
          <Route path="/technician" element={<TechnicianDashboard />} />
        </Route>

        {/* Operations Manager */}
        <Route element={<ProtectedRoute allowedRoles={["OPERATIONS_MANAGER"]} />}>
          <Route path="/manager" element={<ManagerDashboard />} />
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
