
function OperatorDashboard() {
  return (
    <div className="dashboard">
      <h1>Station Operator Dashboard</h1>
      <p>Manage your assigned charging station operations.</p>

      <div className="dashboard-grid">
        <div className="dashboard-card">
          <h3>My Stations</h3>
          <p>View your assigned charging stations.</p>
        </div>

        <div className="dashboard-card">
          <h3>Charger Monitoring</h3>
          <p>Monitor charger availability and status.</p>
        </div>

        <div className="dashboard-card">
          <h3>Booking Management</h3>
          <p>View customer bookings and check-ins.</p>
        </div>

        <div className="dashboard-card">
          <h3>Walk-in Charging</h3>
          <p>Register and start walk-in charging sessions.</p>
        </div>

        <div className="dashboard-card">
          <h3>Active Sessions</h3>
          <p>Monitor and manage charging sessions.</p>
        </div>

        <div className="dashboard-card">
          <h3>Payment Collection</h3>
          <p>Record cash and external UPI collections.</p>
        </div>
      </div>
    </div>
  );
}

export default OperatorDashboard;
