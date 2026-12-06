
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

function UserDashboard() {
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await axios.get(
        "http://localhost:5000/api/users/dashboard",
        { withCredentials: true }
      );

      setDashboard(response.data.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  };

  const quickLinks = [
    {
      title: "Find Stations",
      description: "Explore nearby charging stations",
      icon: "bi-geo-alt",
      path: "/user/stations",
    },
    {
      title: "Book a Slot",
      description: "Reserve your charging slot",
      icon: "bi-calendar-plus",
      path: "/user/bookings/new",
    },
    {
      title: "My Bookings",
      description: "View and manage reservations",
      icon: "bi-calendar-check",
      path: "/user/bookings",
    },
    {
      title: "My Sessions",
      description: "View charging history",
      icon: "bi-lightning-charge",
      path: "/user/sessions",
    },
  ];

  const statistics = [
    {
      title: "My Vehicles",
      value: dashboard?.statistics?.totalVehicles ?? 0,
      icon: "bi-car-front",
    },
    {
      title: "Upcoming Bookings",
      value: dashboard?.statistics?.upcomingBookings ?? 0,
      icon: "bi-calendar-event",
    },
    {
      title: "Active Sessions",
      value: dashboard?.statistics?.activeSessions ?? 0,
      icon: "bi-lightning-charge",
    },
    {
      title: "Energy Consumed",
      value: `${dashboard?.statistics?.totalChargingKwh ?? 0} kWh`,
      icon: "bi-battery-charging",
    },
  ];

  const formatDate = (date) => {
    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusClass = (status) => {
    const classes = {
      COMPLETED: "bg-success-subtle text-success",
      CONFIRMED: "bg-primary-subtle text-primary",
      PENDING: "bg-warning-subtle text-warning",
      CANCELLED: "bg-secondary-subtle text-secondary",
      NO_SHOW: "bg-danger-subtle text-danger",
    };

    return classes[status] || "bg-light text-dark";
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-success" />
        <p className="text-muted mt-3">
          Loading your dashboard...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container py-5 text-center">
        <div className="alert alert-danger">{error}</div>
        <button
          className="btn btn-success"
          onClick={fetchDashboard}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="container-fluid px-3 px-md-4 py-4">

      {/* Header */}
      <div className="mb-4">
        <h3 className="fw-bold mb-1">
          EV Owner Dashboard
        </h3>
        <p className="text-muted mb-0">
          Welcome to Green Mobility Charge Hub.
          Monitor your vehicles and charging activities.
        </p>
      </div>

      {/* Statistics */}
      <div className="row g-3 mb-4">
        {statistics.map((item) => (
          <div className="col-6 col-lg-3" key={item.title}>
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body p-3 p-md-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <i
                    className={`bi ${item.icon} fs-3 text-success`}
                  />
                </div>

                <h4 className="fw-bold mb-1">
                  {item.value}
                </h4>

                <p className="text-muted small mb-0">
                  {item.title}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Access */}
      <div className="mb-4">
        <h5 className="fw-bold mb-3">Quick Access</h5>

        <div className="row g-3">
          {quickLinks.map((item) => (
            <div className="col-6 col-lg-3" key={item.path}>
              <div
                className="card border-0 shadow-sm h-100"
                role="button"
                onClick={() => navigate(item.path)}
              >
                <div className="card-body p-3">
                  <i
                    className={`bi ${item.icon} fs-3 text-success mb-3 d-block`}
                  />

                  <h6 className="fw-bold mb-1">
                    {item.title}
                  </h6>

                  <p className="text-muted small mb-0">
                    {item.description}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Bookings */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body p-3 p-md-4">

          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold mb-0">
              Recent Bookings
            </h5>

            <span
              className="text-success small fw-semibold"
              role="button"
              onClick={() => navigate("/user/bookings")}
            >
              View All
            </span>
          </div>

          {dashboard?.recentBookings?.length > 0 ? (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Booking Reference</th>
                    <th>Start Time</th>
                    <th>End Time</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {dashboard.recentBookings.map((booking) => (
                    <tr key={booking._id}>
                      <td className="fw-semibold">
                        {booking.bookingReference}
                      </td>

                      <td className="small">
                        {formatDate(booking.startAt)}
                      </td>

                      <td className="small">
                        {formatDate(booking.endAt)}
                      </td>

                      <td>
                        <span
                          className={`badge ${getStatusClass(
                            booking.status
                          )}`}
                        >
                          {booking.status.replace("_", " ")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-muted mb-0">
              No bookings available.
            </p>
          )}
        </div>
      </div>

      {/* Recent Charging Sessions */}
      <div className="card border-0 shadow-sm">
        <div className="card-body p-3 p-md-4">

          <h5 className="fw-bold mb-3">
            Recent Charging Sessions
          </h5>

          {dashboard?.recentSessions?.length > 0 ? (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Session Reference</th>
                    <th>Started At</th>
                    <th>Energy Consumed</th>
                    <th>Duration</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {dashboard.recentSessions.map((session) => (
                    <tr key={session._id}>
                      <td className="fw-semibold">
                        {session.sessionReference}
                      </td>

                      <td className="small">
                        {formatDate(session.startedAt)}
                      </td>

                      <td>
                        {(session.energyConsumedWh / 1000).toFixed(2)} kWh
                      </td>

                      <td>
                        {Math.floor(session.durationSeconds / 60)} min
                      </td>

                      <td>
                        <span
                          className={`badge ${getStatusClass(
                            session.status
                          )}`}
                        >
                          {session.status.replace("_", " ")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-muted mb-0">
              No charging sessions available.
            </p>
          )}

        </div>
      </div>

    </div>
  );
}

export default UserDashboard;
