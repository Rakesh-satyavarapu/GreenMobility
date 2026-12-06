
function TechnicianDashboard() {
  return (
    <div className="dashboard">
      <h1>Maintenance Technician Dashboard</h1>
      <p>Manage charger maintenance and repair activities.</p>

      <div className="dashboard-grid">
        <div className="dashboard-card">
          <h3>Assigned Tickets</h3>
          <p>View your assigned maintenance requests.</p>
        </div>

        <div className="dashboard-card">
          <h3>Report Status</h3>
          <p>View reported charger faults and issues.</p>
        </div>

        <div className="dashboard-card">
          <h3>Update Repairs</h3>
          <p>Update maintenance and repair progress.</p>
        </div>

        <div className="dashboard-card">
          <h3>Repair History</h3>
          <p>View previously completed maintenance work.</p>
        </div>

        <div className="dashboard-card">
          <h3>Charger Reactivation</h3>
          <p>Request charger reactivation after successful repairs.</p>
        </div>
      </div>
    </div>
  );
}

export default TechnicianDashboard;
