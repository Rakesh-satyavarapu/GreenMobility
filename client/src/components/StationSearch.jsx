
import { useState } from "react";
import api from "../utils/api";

function StationSearch() {
  const [filters, setFilters] = useState({
    city: "",
    connectorType: "",
    availability: "AVAILABLE",
  });

  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setFilters({
      ...filters,
      [e.target.name]: e.target.value,
    });
  };

  const handleSearch = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");
    setStations([]);

    try {
      const response = await api.get("/api/stations/search", {
        params: {
          city: filters.city,
          connectorType: filters.connectorType,
          status: filters.availability,
        },
      });

      setStations(response.data.stations || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to find stations."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-container">
      <h2>Find Charging Stations</h2>

      <form onSubmit={handleSearch}>
        <label>City</label>
        <input
          type="text"
          name="city"
          value={filters.city}
          onChange={handleChange}
          placeholder="Enter city"
          required
        />

        <label>Connector Type</label>
        <select
          name="connectorType"
          value={filters.connectorType}
          onChange={handleChange}
        >
          <option value="">All Connectors</option>
          <option value="CCS2">CCS2</option>
          <option value="TYPE2">Type 2</option>
          <option value="CHADEMO">CHAdeMO</option>
          <option value="GB_T">GB/T</option>
        </select>

        <label>Charger Availability</label>
        <select
          name="availability"
          value={filters.availability}
          onChange={handleChange}
        >
          <option value="AVAILABLE">Available</option>
          <option value="">All Statuses</option>
        </select>

        <button type="submit" disabled={loading}>
          {loading ? "Searching..." : "Search Stations"}
        </button>
      </form>

      {error && <p className="error-message">{error}</p>}

      <div className="station-results">
        {stations.map((station) => (
          <div className="dashboard-card" key={station._id}>
            <h3>{station.name}</h3>

            <p>
              {station.address?.city}, {station.address?.state}
            </p>

            <p>Station Code: {station.stationCode}</p>

            <h4>Chargers</h4>

            {station.chargers?.map((charger) => (
              <div key={charger._id}>
                <p>
                  {charger.chargerCode} - {charger.connectorType}
                </p>
                <p>Power: {charger.powerKW} kW</p>
                <p>Status: {charger.status}</p>
              </div>
            ))}
          </div>
        ))}
      </div>

      {!loading && stations.length === 0 && !error && (
        <p>No stations found. Search to see available stations.</p>
      )}
    </div>
  );
}

export default StationSearch;
