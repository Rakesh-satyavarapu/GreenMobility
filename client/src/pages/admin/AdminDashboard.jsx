
import { useEffect, useState, useCallback } from "react";

import {
  Users,
  MapPin,
  Zap,
  CalendarCheck,
  Activity,
  CreditCard,
  Wrench,
  RefreshCw,
  AlertCircle,
  Check,
  X,
  Clock,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

import api from "../../utils/api";
import "./css/AdminDashboard.css";

// Charger status colors
const CHARGER_COLORS = {
  Available: "#16a34a",
  Faulty: "#dc2626",
  "Under Maintenance": "#f59e0b",
  Other: "#94a3b8",
};

const number = (value) => Number(value || 0);

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatRole = (role) => {
  if (!role) return "—";

  return role
    .split("_")
    .map(
      (word) =>
        word.charAt(0) + word.slice(1).toLowerCase()
    )
    .join(" ");
};

function StatCard({ title, value, subtitle, icon: Icon, color }) {
  return (
    <div className="dashboard-stat-card">
      <div className={`stat-icon ${color}`}>
        <Icon size={21} />
      </div>

      <div className="stat-card-content">
        <p>{title}</p>
        <h3>{number(value).toLocaleString("en-IN")}</h3>
        <span>{subtitle}</span>
      </div>
    </div>
  );
}

function EmptyChart({ message = "No data available yet" }) {
  return (
    <div className="dashboard-empty-chart">
      <Activity size={25} />
      <span>{message}</span>
    </div>
  );
}

function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [processingStaffId, setProcessingStaffId] = useState(null);
  const [actionError, setActionError] = useState("");

  // Fetch dashboard information
  const fetchDashboard = useCallback(async (showLoader = false) => {
    try {
      if (showLoader) {
        setRefreshing(true);
      }

      setError("");

      const response = await api.get("/api/admin/dashboard");

      const data =
        response.data?.dashboard ||
        response.data?.data ||
        response.data;

      setDashboard(data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load dashboard information."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // Approve or reject staff
  const handleStaffDecision = async (staffId, decision) => {
    const action = decision === "approve" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this staff application?`
    );

    if (!confirmed) return;

    try {
      setProcessingStaffId(staffId);
      setActionError("");

      await api.patch(
        `/api/admin/staff/${staffId}/${decision}`
      );

      await fetchDashboard();
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          `Failed to ${action} staff member.`
      );
    } finally {
      setProcessingStaffId(null);
    }
  };

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="spinner-border text-success" />
        <p>Loading network overview...</p>
      </div>
    );
  }

  if (error && !dashboard) {
    return (
      <div className="dashboard-error">
        <AlertCircle size={24} />

        <div>
          <h6>Dashboard unavailable</h6>
          <p>{error}</p>

          <button onClick={() => fetchDashboard(true)}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const users = dashboard?.users || {};
  const staff = dashboard?.staff || {};
  const stations = dashboard?.stations || {};
  const chargers = dashboard?.chargers || {};
  const bookings = dashboard?.bookings || {};
  const maintenance = dashboard?.maintenance || {};

  const pendingStaffList = dashboard?.pendingStaffList || [];
  const recentActivities = dashboard?.recentActivities || [];

  const activeSessions = number(dashboard?.activeSessions);
  const successfulPayments = number(dashboard?.successfulPayments);

  // Users by role
  const userRoleData = [
    {
      name: "EV Owners",
      users: number(users.evOwners),
    },
    {
      name: "Operators",
      users: number(users.operators),
    },
    {
      name: "Technicians",
      users: number(users.technicians),
    },
    {
      name: "Managers",
      users: number(users.operationsManagers),
    },
  ];

  // Charger status
  const chargerData = [
    {
      name: "Available",
      value: number(chargers.available),
    },
    {
      name: "Faulty",
      value: number(chargers.faulty),
    },
    {
      name: "Under Maintenance",
      value: number(chargers.underMaintenance),
    },
    {
      name: "Other",
      value: number(chargers.other),
    },
  ].filter((item) => item.value > 0);

  // Booking status
  const bookingData = [
    {
      name: "Pending payment",
      count: number(bookings.pendingPayment),
    },
    {
      name: "Confirmed",
      count: number(bookings.confirmed),
    },
    {
      name: "Completed",
      count: number(bookings.completed),
    },
  ];

  const hasUserData = userRoleData.some(
    (item) => item.users > 0
  );

  const hasChargerData = chargerData.length > 0;

  const hasBookingData = bookingData.some(
    (item) => item.count > 0
  );

  const totalBookings =
    number(bookings.pendingPayment) +
    number(bookings.confirmed) +
    number(bookings.completed);

  const totalTrackedTickets =
    number(maintenance.open) +
    number(maintenance.inProgress) +
    number(maintenance.resolved);

  return (
    <div className="admin-dashboard">

      {/* Page heading */}
      <div className="dashboard-heading">
        <div>
          <h2>Network Overview</h2>
          <p>
            Monitor your EV charging network and daily operations.
          </p>
        </div>

        <button
          className="dashboard-refresh-button"
          onClick={() => fetchDashboard(true)}
          disabled={refreshing}
        >
          <RefreshCw
            size={16}
            className={refreshing ? "refresh-spinning" : ""}
          />

          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="alert alert-warning">
          {error}
        </div>
      )}

      {/* Main statistics */}
      <div className="dashboard-stats-grid">

        <StatCard
          title="Total Users"
          value={users.total}
          subtitle={`${number(users.evOwners)} EV owners`}
          icon={Users}
          color="green"
        />

        <StatCard
          title="Charging Stations"
          value={stations.total}
          subtitle={`${number(stations.active)} active stations`}
          icon={MapPin}
          color="blue"
        />

        <StatCard
          title="Total Chargers"
          value={chargers.total}
          subtitle={`${number(chargers.available)} currently available`}
          icon={Zap}
          color="orange"
        />

        <StatCard
          title="Total Bookings"
          value={totalBookings}
          subtitle={`${number(bookings.confirmed)} confirmed`}
          icon={CalendarCheck}
          color="purple"
        />

      </div>

      {/* Operational summary */}
      <div className="dashboard-section-heading">
        <h5>Operational Summary</h5>
      </div>

      <div className="dashboard-summary-grid">

        <div className="summary-card">
          <div className="summary-card-icon blue">
            <Activity size={19} />
          </div>

          <div>
            <span>Active Charging Sessions</span>
            <h4>{activeSessions}</h4>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-card-icon green">
            <CreditCard size={19} />
          </div>

          <div>
            <span>Successful Payments</span>
            <h4>{successfulPayments}</h4>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-card-icon orange">
            <Users size={19} />
          </div>

          <div>
            <span>Pending Staff Approvals</span>
            <h4>{number(staff.pending)}</h4>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-card-icon red">
            <Wrench size={19} />
          </div>

          <div>
            <span>Open Maintenance Tickets</span>
            <h4>{number(maintenance.open)}</h4>
          </div>
        </div>

      </div>

      {/* Network insights */}
      <div className="dashboard-section-heading">
        <h5>Network Insights</h5>
      </div>

      <div className="dashboard-charts-grid">

        {/* Charger Status */}
        <div className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h6>Charger Status</h6>
              <p>
                Current charger availability across the network
              </p>
            </div>

            <Zap size={19} />
          </div>

          {hasChargerData ? (
            <>
              <div className="charger-chart">
                <ResponsiveContainer width="100%" height={230}>
                  <PieChart>
                    <Pie
                      data={chargerData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={62}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {chargerData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={CHARGER_COLORS[entry.name]}
                        />
                      ))}
                    </Pie>

                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="chart-legend">
                {chargerData.map((item) => (
                  <div key={item.name}>
                    <span
                      className="legend-dot"
                      style={{
                        background: CHARGER_COLORS[item.name],
                      }}
                    />

                    <span>{item.name}</span>
                    <strong>{item.value}</strong>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <EmptyChart message="No charger information available" />
          )}
        </div>

        {/* Users by Role */}
        <div className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h6>Users by Role</h6>
              <p>
                Registered users across account categories
              </p>
            </div>

            <Users size={19} />
          </div>

          {hasUserData ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={userRoleData}
                margin={{
                  top: 15,
                  right: 10,
                  left: -20,
                  bottom: 5,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />

                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />

                <Tooltip />

                <Bar
                  dataKey="users"
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                  barSize={38}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart />
          )}
        </div>

        {/* Booking Overview */}
        <div className="dashboard-panel booking-panel">
          <div className="panel-heading">
            <div>
              <h6>Booking Overview</h6>
              <p>Booking status summary</p>
            </div>

            <CalendarCheck size={19} />
          </div>

          {hasBookingData ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={bookingData}
                layout="vertical"
                margin={{
                  top: 10,
                  right: 20,
                  left: 15,
                  bottom: 5,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                />

                <XAxis
                  type="number"
                  allowDecimals={false}
                />

                <YAxis
                  type="category"
                  dataKey="name"
                  width={105}
                  tick={{ fontSize: 11 }}
                />

                <Tooltip />

                <Bar
                  dataKey="count"
                  fill="#3b82f6"
                  radius={[0, 6, 6, 0]}
                  barSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="No bookings recorded yet" />
          )}
        </div>

        {/* Maintenance Summary */}
        <div className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h6>Maintenance Summary</h6>
              <p>
                Current maintenance ticket statuses
              </p>
            </div>

            <Wrench size={19} />
          </div>

          <div className="maintenance-summary">

            <div>
              <span className="status-indicator open" />
              <span>Open</span>
              <strong>{number(maintenance.open)}</strong>
            </div>

            <div>
              <span className="status-indicator progress" />
              <span>In Progress</span>
              <strong>{number(maintenance.inProgress)}</strong>
            </div>

            <div>
              <span className="status-indicator resolved" />
              <span>Resolved</span>
              <strong>{number(maintenance.resolved)}</strong>
            </div>

          </div>

          <div className="maintenance-total">
            <span>Total tracked tickets</span>
            <strong>{totalTrackedTickets}</strong>
          </div>
        </div>

      </div>

      {/* Network Status */}
      <div className="dashboard-section-heading">
        <h5>Network Status</h5>
      </div>

      <div className="network-status-grid">

        <div>
          <span>Active Stations</span>
          <strong>{number(stations.active)}</strong>
          <small>
            of {number(stations.total)} total
          </small>
        </div>

        <div>
          <span>Available Chargers</span>
          <strong className="text-success">
            {number(chargers.available)}
          </strong>
          <small>
            of {number(chargers.total)} total
          </small>
        </div>

        <div>
          <span>Faulty Chargers</span>
          <strong className="text-danger">
            {number(chargers.faulty)}
          </strong>
          <small>Require attention</small>
        </div>

        <div>
          <span>Under Maintenance</span>
          <strong className="text-warning">
            {number(chargers.underMaintenance)}
          </strong>
          <small>Currently unavailable</small>
        </div>

      </div>

      {/* Pending Staff Approvals */}
      <div className="dashboard-section-heading">
        <h5>
          Pending Staff Approvals

          <span className="ms-2 badge bg-warning text-dark">
            {number(staff.pending)}
          </span>
        </h5>
      </div>

      <div className="dashboard-panel dashboard-table-panel">

        {actionError && (
          <div className="alert alert-danger">
            {actionError}
          </div>
        )}

        {pendingStaffList.length > 0 ? (
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Staff Member</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Registered</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {pendingStaffList.map((staffMember) => (
                  <tr key={staffMember._id}>
                    <td>
                      <strong>{staffMember.name}</strong>
                    </td>

                    <td>{staffMember.email}</td>

                    <td>
                      <span className="staff-role-badge">
                        {formatRole(staffMember.role)}
                      </span>
                    </td>

                    <td>
                      {formatDate(staffMember.createdAt)}
                    </td>

                    <td>
                      <div className="staff-action-buttons">

                        <button
                          className="btn btn-sm btn-success"
                          disabled={processingStaffId !== null}
                          onClick={() =>
                            handleStaffDecision(
                              staffMember._id,
                              "approve"
                            )
                          }
                        >
                          {processingStaffId === staffMember._id ? (
                            <span className="spinner-border spinner-border-sm" />
                          ) : (
                            <Check size={14} />
                          )}

                          Approve
                        </button>

                        <button
                          className="btn btn-sm btn-outline-danger"
                          disabled={processingStaffId !== null}
                          onClick={() =>
                            handleStaffDecision(
                              staffMember._id,
                              "reject"
                            )
                          }
                        >
                          <X size={14} />
                          Reject
                        </button>

                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyChart message="No pending staff applications" />
        )}

      </div>

      {/* Recent Activity */}
      <div className="dashboard-section-heading">
        <h5>Recent Activity</h5>
      </div>

      <div className="dashboard-panel dashboard-activity-panel">

        {recentActivities.length > 0 ? (
          <div className="activity-list">

            {recentActivities.map((activity) => (
              <div
                className="activity-item"
                key={activity._id}
              >
                <div className="activity-icon">
                  <Activity size={17} />
                </div>

                <div className="activity-details">
                  <strong>
                    {activity.description || activity.action}
                  </strong>

                  <p>
                    {activity.userId?.name || "System"}
                    {" · "}
                    {formatRole(
                      activity.userId?.role || "SYSTEM"
                    )}
                  </p>
                </div>

                <span className="activity-time">
                  <Clock size={13} />
                  {formatDateTime(activity.createdAt)}
                </span>
              </div>
            ))}

          </div>
        ) : (
          <EmptyChart message="No recent activity recorded" />
        )}

      </div>

    </div>
  );
}

export default AdminDashboard;
