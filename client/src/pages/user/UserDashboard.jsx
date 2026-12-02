
import { useNavigate } from "react-router-dom";

function UserDashboard() {
  const navigate = useNavigate();

  const dashboardItems = [
    {
      title: "My Profile",
      description: "View and manage your personal information.",
      icon: "bi-person-circle",
      path: "/user/profile",
    },
    {
      title: "My Vehicles",
      description: "View all your registered electric vehicles.",
      icon: "bi-car-front",
      path: "/user/vehicles",
    },
    {
      title: "Register Vehicle",
      description: "Register a new electric vehicle.",
      icon: "bi-plus-circle",
      path: "/user/vehicles/register",
    },
    {
      title: "Find Charging Stations",
      description: "Find nearby stations and available chargers.",
      icon: "bi-geo-alt",
      path: "/user/stations",
    },
    {
      title: "Book Charging Slot",
      description: "Reserve a charging slot at your preferred station.",
      icon: "bi-calendar-plus",
      path: "/user/bookings/new",
    },
    {
      title: "My Bookings",
      description: "View, cancel or reschedule your bookings.",
      icon: "bi-calendar-check",
      path: "/user/bookings",
    },
    {
      title: "Charging Sessions",
      description: "Track your active and completed charging sessions.",
      icon: "bi-lightning-charge",
      path: "/user/sessions",
    },
    {
      title: "My Payments",
      description: "View your payment transactions.",
      icon: "bi-wallet2",
      path: "/user/payments",
    },
    {
      title: "My Invoices",
      description: "View invoices and outstanding balances.",
      icon: "bi-receipt",
      path: "/user/invoices",
    },
  ];

  return (
    <div className="container-fluid py-4 px-3 px-md-4">
      <div className="mb-4">
        <h2 className="fw-bold">EV Owner Dashboard</h2>
        <p className="text-muted">
          Welcome to Green Mobility Charge Hub.
          Manage your vehicles, bookings and charging activities.
        </p>
      </div>

      <div className="row g-4">
        {dashboardItems.map((item) => (
          <div className="col-12 col-sm-6 col-lg-4" key={item.path}>
            <div className="card h-100 shadow-sm border-0">
              <div className="card-body p-4">
                <div className="mb-3">
                  <i
                    className={`bi ${item.icon} fs-1 text-success`}
                  ></i>
                </div>

                <h5 className="card-title fw-bold">
                  {item.title}
                </h5>

                <p className="card-text text-muted">
                  {item.description}
                </p>

                <button
                  className="btn btn-success"
                  onClick={() => navigate(item.path)}
                >
                  Open <i className="bi bi-arrow-right ms-1"></i>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default UserDashboard;
