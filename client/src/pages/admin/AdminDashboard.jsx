import { useEffect, useState } from "react";
import api from "../../utils/api";

function AdminDashboard() {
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

      const response = await api.get("/api/admin/dashboard");

      // Supports common API response structures
      const result =
        response.data.data ||
        response.data.dashboard ||
        response.data;

      setDashboard(result);
    } catch (err) {
      console.error("Dashboard error:", err);
      setError(
        err.response?.data?.message ||
        "Unable to load dashboard statistics."
      );
    } finally {
      setLoading(false);
    }
  };

  const stats = dashboard || {};

 const statCards = [
  {
    title: "Total Users",
    value: stats.users?.total ?? 0,
    icon: "bi-people-fill",
    color: "primary",
  },
  {
    title: "EV Owners",
    value: stats.users?.evOwners ?? 0,
    icon: "bi-person-fill",
    color: "info",
  },
  {
    title: "Pending Staff",
    value: stats.staff?.pending ?? 0,
    icon: "bi-person-exclamation",
    color: "warning",
  },
  {
    title: "Total Stations",
    value: stats.stations?.total ?? 0,
    icon: "bi-geo-alt-fill",
    color: "success",
  },
  {
    title: "Total Chargers",
    value: stats.chargers?.total ?? 0,
    icon: "bi-ev-station-fill",
    color: "primary",
  },
  {
    title: "Pending Bookings",
    value: stats.bookings?.pendingPayment ?? 0,
    icon: "bi-calendar-event-fill",
    color: "warning",
  },
  {
    title: "Active Sessions",
    value: stats.activeSessions ?? 0,
    icon: "bi-lightning-charge-fill",
    color: "success",
  },
  {
    title: "Successful Payments",
    value: stats.successfulPayments ?? 0,
    icon: "bi-credit-card-fill",
    color: "info",
  },
];

const statusCards = [
  {
    title: "Active Chargers",
    value: stats.chargers?.active ?? 0,
  },
  {
    title: "Faulty Chargers",
    value: stats.chargers?.faulty ?? 0,
  },
  {
    title: "Under Maintenance",
    value: stats.chargers?.underMaintenance ?? 0,
  },
  {
    title: "Open Maintenance Tickets",
    value: stats.maintenance?.open ?? 0,
  },
];

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-success"></div>
        <p className="text-muted mt-3">
          Loading dashboard...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger">
        <i className="bi bi-exclamation-circle me-2"></i>
        {error}
        <button
          className="btn btn-sm btn-outline-danger ms-3"
          onClick={fetchDashboard}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>

      {/* Page Heading */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h4 className="fw-bold mb-1">
            Dashboard Overview
          </h4>
          <p className="text-muted mb-0">
            Monitor your EV charging network from one place.
          </p>
        </div>

        <button
          className="btn btn-outline-success"
          onClick={fetchDashboard}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {/* Main Statistics */}
      <div className="row g-3 mb-4">
        {statCards.map((card, index) => (
          <div className="col-12 col-sm-6 col-xl-3" key={index}>
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body d-flex justify-content-between align-items-center">

                <div>
                  <p className="text-muted mb-2">
                    {card.title}
                  </p>

                  <h3 className="fw-bold mb-0">
                    {card.value}
                  </h3>
                </div>

                <div
                  className={`bg-${card.color}-subtle text-${card.color}
                  rounded-3 p-3`}
                >
                  <i className={`bi ${card.icon} fs-4`}></i>
                </div>

              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Network Status */}
      <h5 className="fw-bold mb-3">
        Network & Maintenance Status
      </h5>

      <div className="row g-3">
        {statusCards.map((card, index) => (
          <div className="col-12 col-sm-6 col-xl-3" key={index}>
            <div className="card border-0 shadow-sm">
              <div className="card-body">
                <p className="text-muted mb-2">
                  {card.title}
                </p>
                <h3 className="fw-bold mb-0">
                  {card.value}
                </h3>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Additional Information */}
      <div className="row g-3 mt-3">

        {/* Staff Summary */}
        <div className="col-12 col-lg-6">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <h5 className="fw-bold mb-3">
                <i className="bi bi-people me-2 text-success"></i>
                Staff Summary
              </h5>

              <div className="d-flex justify-content-between mb-3">
                <span className="text-muted">Operators</span>
                <strong>{stats.users?.operators ?? 0}</strong>
              </div>

              <div className="d-flex justify-content-between mb-3">
                <span className="text-muted">Technicians</span>
                <strong>{stats.users?.technicians ?? 0}</strong>
              </div>

              <div className="d-flex justify-content-between mb-3">
                <span className="text-muted">Operations Managers</span>
                <strong>{stats.users?.operationsManagers ?? 0}</strong>
              </div>

              <div className="d-flex justify-content-between">
                <span className="text-muted">Approved Staff</span>
                <strong>{stats.staff?.approved ?? 0}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Booking Summary */}
        <div className="col-12 col-lg-6">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <h5 className="fw-bold mb-3">
                <i className="bi bi-calendar-check me-2 text-success"></i>
                Booking Summary
              </h5>

              <div className="d-flex justify-content-between mb-3">
                <span className="text-muted">Pending</span>
                <strong>{stats.bookings?.pendingPayment ?? 0}</strong>
              </div>

              <div className="d-flex justify-content-between mb-3">
                <span className="text-muted">Confirmed / Checked In</span>
                <strong>{stats.bookings?.confirmed ?? 0}</strong>
              </div>

              <div className="d-flex justify-content-between">
                <span className="text-muted">Completed</span>
                <strong>{stats.bookings?.completed ?? 0}</strong>
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}

export default AdminDashboard;
