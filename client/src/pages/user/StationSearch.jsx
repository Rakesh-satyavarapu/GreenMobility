
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";
import "./css/StationSearch.css";

function StationSearch() {
  const navigate = useNavigate();

  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState("");

  const [searchMode, setSearchMode] = useState("city");

  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);
  const [selectedState, setSelectedState] = useState("");
  const [selectedCity, setSelectedCity] = useState("");

  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [radius, setRadius] = useState("10");
  const [locationDetected, setLocationDetected] = useState(false);

  const [stations, setStations] = useState([]);

  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [loadingStates, setLoadingStates] = useState(true);
  const [loadingCities, setLoadingCities] = useState(false);
  const [loading, setLoading] = useState(false);

  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");

  const selectedVehicle = vehicles.find(
    (vehicle) => vehicle._id === selectedVehicleId
  );

  // Load registered vehicles and available station states
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const [vehicleResponse, stateResponse] = await Promise.all([
          api.get("/api/vehicles/my-vehicles"),
          api.get("/api/stations/locations"),
        ]);

        setVehicles(vehicleResponse.data.vehicles || []);
        setStates(stateResponse.data.states || []);
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Unable to load vehicles or station locations."
        );
      } finally {
        setLoadingVehicles(false);
        setLoadingStates(false);
      }
    };

    loadInitialData();
  }, []);

  // Load cities when a state is selected
  const handleStateChange = async (e) => {
    const state = e.target.value;

    setSelectedState(state);
    setSelectedCity("");
    setCities([]);
    setStations([]);
    setSearched(false);
    setError("");

    if (!state) return;

    try {
      setLoadingCities(true);

      const response = await api.get("/api/stations/locations", {
        params: { state },
      });

      setCities(response.data.cities || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load cities.");
    } finally {
      setLoadingCities(false);
    }
  };

  // Get current location without displaying coordinates
  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }

    setError("");
    setLocationDetected(false);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toString());
        setLongitude(position.coords.longitude.toString());
        setLocationDetected(true);
      },
      () => {
        setError(
          "Unable to access your location. Please allow location permission or search by city."
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
      }
    );
  };

  // Search compatible and available stations
  const handleSearch = async (e) => {
    e.preventDefault();

    setError("");
    setStations([]);
    setSearched(false);

    if (!selectedVehicle) {
      setError("Please select your vehicle first.");
      return;
    }

    let params = {
      connectorType: selectedVehicle.connectorType,
      availableOnly: "true",
    };

    if (searchMode === "city") {
      if (!selectedState) {
        setError("Please select a state.");
        return;
      }

      params.state = selectedState;

      if (selectedCity) {
        params.city = selectedCity;
      }
    } else {
      if (!latitude || !longitude || !locationDetected) {
        setError("Please detect your current location first.");
        return;
      }

      const radiusValue = Number(radius);

      if (
        !Number.isFinite(radiusValue) ||
        radiusValue <= 0 ||
        radiusValue > 100
      ) {
        setError("Search radius must be between 1 and 100 km.");
        return;
      }

      params.latitude = Number(latitude);
      params.longitude = Number(longitude);
      params.radius = radiusValue;
    }

    try {
      setLoading(true);

      const response = await api.get("/api/stations/search", {
        params,
      });

      setStations(response.data.stations || []);
      setSearched(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to search charging stations."
      );
    } finally {
      setLoading(false);
    }
  };

  if (loadingVehicles) {
    return (
      <div className="station-page-loading">
        <div className="station-loading-spinner"></div>
        <h6>Preparing your charging experience</h6>
        <p>Loading your vehicles and station locations...</p>
      </div>
    );
  }

  return (
    <div className="station-search-page">
      {/* Compact page header */}
      <div className="station-page-header">
        <div>
          <div className="station-eyebrow">
            <span className="station-eyebrow-dot"></span>
            EV OWNER
          </div>

          <h1>Find Charging Stations</h1>

          <p>
            Discover available charging stations compatible with your
            electric vehicle.
          </p>
        </div>

        <div className="station-header-icon">
          <i className="bi bi-ev-station"></i>
        </div>
      </div>

      {/* No registered vehicles */}
      {vehicles.length === 0 && (
        <div className="station-empty-vehicles">
          <div className="station-empty-icon">
            <i className="bi bi-car-front"></i>
          </div>

          <h3>No registered vehicles yet</h3>

          <p>
            Register your electric vehicle to find compatible charging
            stations and book a charger.
          </p>

          <button
            type="button"
            className="station-primary-button"
            onClick={() => navigate("/user/vehicles/register")}
          >
            <i className="bi bi-plus-lg"></i>
            Register Your EV
          </button>
        </div>
      )}

      {vehicles.length > 0 && (
        <>
          <div className="station-search-card">
            {/* Vehicle selection */}
            <section className="station-form-section">
              <div className="station-section-heading">
                <div className="station-section-title">
                  <span className="station-step-number">01</span>
                  <div>
                    <h3>Select your vehicle</h3>
                    <p>Choose the EV you want to charge.</p>
                  </div>
                </div>

                <span className="station-section-meta">
                  {vehicles.length} registered
                </span>
              </div>

              <div className="station-vehicle-grid">
                {vehicles.map((vehicle) => {
                  const isSelected =
                    selectedVehicleId === vehicle._id;

                  return (
                    <button
                      type="button"
                      key={vehicle._id}
                      className={`station-vehicle-card ${
                        isSelected ? "selected" : ""
                      }`}
                      aria-pressed={isSelected}
                      onClick={() => {
                        setSelectedVehicleId(vehicle._id);
                        setStations([]);
                        setSearched(false);
                        setError("");
                      }}
                    >
                      <div className="station-vehicle-icon">
                        <i className="bi bi-car-front-fill"></i>
                      </div>

                      <div className="station-vehicle-info">
                        <strong>
                          {vehicle.vehicleName || "My EV"}
                        </strong>
                        <span>
                          {vehicle.manufacturer} {vehicle.model}
                        </span>
                        <small>{vehicle.registrationNumber}</small>
                      </div>

                      <div className="station-vehicle-trailing">
                        <i
                          className={`bi ${
                            isSelected
                              ? "bi-check-circle-fill"
                              : "bi-circle"
                          } station-vehicle-check`}
                        ></i>

                        <span className="station-connector-tag">
                          {vehicle.connectorType}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="station-section-divider"></div>

            {/* Location selection */}
            <section className="station-form-section">
              <div className="station-section-heading">
                <div className="station-section-title">
                  <span className="station-step-number">02</span>
                  <div>
                    <h3>Choose your location</h3>
                    <p>Find charging stations in your preferred area.</p>
                  </div>
                </div>
              </div>

              <div className="station-location-layout">
                <div className="station-location-main">
                  {/* Search mode switch */}
                  <div className="station-search-mode">
                    <button
                      type="button"
                      className={searchMode === "city" ? "active" : ""}
                      onClick={() => {
                        setSearchMode("city");
                        setStations([]);
                        setSearched(false);
                        setError("");
                      }}
                    >
                      <i className="bi bi-buildings"></i>
                      State / City
                    </button>

                    <button
                      type="button"
                      className={searchMode === "nearby" ? "active" : ""}
                      onClick={() => {
                        setSearchMode("nearby");
                        setStations([]);
                        setSearched(false);
                        setError("");
                      }}
                    >
                      <i className="bi bi-crosshair"></i>
                      Current Location
                    </button>
                  </div>

                  {/* State and city */}
                  {searchMode === "city" && (
                    <div className="station-location-fields">
                      <div className="station-field">
                        <label htmlFor="station-state">State</label>

                        <div className="station-select-wrapper">
                          <i className="bi bi-map"></i>

                          <select
                            id="station-state"
                            value={selectedState}
                            onChange={handleStateChange}
                            disabled={loadingStates}
                          >
                            <option value="">Choose a state</option>

                            {states.map((state) => (
                              <option key={state} value={state}>
                                {state}
                              </option>
                            ))}
                          </select>

                          <i className="bi bi-chevron-down station-select-arrow"></i>
                        </div>

                        {loadingStates && (
                          <small className="station-field-hint">
                            Loading states...
                          </small>
                        )}
                      </div>

                      <div className="station-field">
                        <label htmlFor="station-city">
                          City <span>Optional</span>
                        </label>

                        <div className="station-select-wrapper">
                          <i className="bi bi-geo-alt"></i>

                          <select
                            id="station-city"
                            value={selectedCity}
                            onChange={(e) => {
                              setSelectedCity(e.target.value);
                              setStations([]);
                              setSearched(false);
                              setError("");
                            }}
                            disabled={!selectedState || loadingCities}
                          >
                            <option value="">
                              All cities in selected state
                            </option>

                            {cities.map((city) => (
                              <option key={city} value={city}>
                                {city}
                              </option>
                            ))}
                          </select>

                          <i className="bi bi-chevron-down station-select-arrow"></i>
                        </div>

                        {loadingCities && (
                          <small className="station-field-hint">
                            Loading cities...
                          </small>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Current location */}
                  {searchMode === "nearby" && (
                    <div className="station-nearby-panel">
                      <div className="station-location-detect">
                        <div className="station-location-detect-icon">
                          <i className="bi bi-crosshair"></i>
                        </div>

                        <div className="station-location-detect-info">
                          <strong>Use your current location</strong>
                          <span>
                            Find charging stations around your current
                            position.
                          </span>
                        </div>

                        <button
                          type="button"
                          className="station-detect-button"
                          onClick={handleGetLocation}
                        >
                          <i className="bi bi-geo-alt"></i>
                          Detect Location
                        </button>
                      </div>

                      {locationDetected && (
                        <div className="station-location-success">
                          <i className="bi bi-check-circle-fill"></i>
                          Your current location has been detected.
                        </div>
                      )}

                      <div className="station-radius-field">
                        <label htmlFor="station-radius">
                          Search radius
                        </label>

                        <select
                          id="station-radius"
                          value={radius}
                          onChange={(e) => setRadius(e.target.value)}
                        >
                          <option value="5">Within 5 km</option>
                          <option value="10">Within 10 km</option>
                          <option value="20">Within 20 km</option>
                          <option value="50">Within 50 km</option>
                          <option value="100">Within 100 km</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                <aside className="station-search-aside">
                  <div className="station-aside-icon">
                    <i className="bi bi-lightning-charge-fill"></i>
                  </div>
                  <strong>Smart compatibility</strong>
                  <p>
                    We'll show available chargers compatible with your
                    selected EV.
                  </p>
                </aside>
              </div>
            </section>

            {/* Error */}
            {error && (
              <div className="station-error-message" role="alert">
                <i className="bi bi-exclamation-circle-fill"></i>
                <span>{error}</span>
              </div>
            )}

            {/* Search action */}
            <div className="station-search-footer">
              <div className="station-search-hint">
                <i className="bi bi-shield-check"></i>
                Only compatible and available chargers are shown.
              </div>

              <button
                type="button"
                className="station-primary-button station-search-submit"
                disabled={
                  loading ||
                  !selectedVehicle ||
                  (searchMode === "city" &&
                    (loadingCities || loadingStates))
                }
                onClick={handleSearch}
              >
                {loading ? (
                  <>
                    <span className="station-button-spinner"></span>
                    Searching...
                  </>
                ) : (
                  <>
                    <i className="bi bi-search"></i>
                    Find Charging Stations
                    <i className="bi bi-arrow-right"></i>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Search results */}
          {searched && (
            <section className="station-results-section">
              <div className="station-results-header">
                <div>
                  <div className="station-eyebrow">
                    <span className="station-eyebrow-dot"></span>
                    SEARCH RESULTS
                  </div>

                  <h2>Available Charging Stations</h2>
                  <p>
                    Compatible stations for{" "}
                    <strong>
                      {selectedVehicle?.vehicleName || "your EV"}
                    </strong>
                  </p>
                </div>

                <div className="station-results-count">
                  <strong>{stations.length}</strong>
                  <span>
                    {stations.length === 1 ? "Station" : "Stations"} found
                  </span>
                </div>
              </div>

              {stations.length === 0 ? (
                <div className="station-no-results">
                  <div className="station-no-results-icon">
                    <i className="bi bi-ev-station"></i>
                  </div>

                  <h3>No compatible stations found</h3>
                  <p>
                    We couldn't find available chargers matching this
                    search. Try another city or increase your search
                    radius.
                  </p>
                </div>
              ) : (
                <div className="station-results-grid">
                  {stations.map((station) => (
                    <article
                      className="station-result-card"
                      key={station._id}
                    >
                      <div className="station-result-top">
                        <div className="station-result-icon">
                          <i className="bi bi-ev-station"></i>
                        </div>

                        <div className="station-result-title">
                          <h3>{station.name}</h3>
                          <span>{station.stationCode}</span>
                        </div>

                        {station.distanceKm !== undefined && (
                          <div className="station-distance">
                            <i className="bi bi-geo-alt-fill"></i>
                            {Number(station.distanceKm).toFixed(2)} km
                          </div>
                        )}
                      </div>

                      <div className="station-result-details">
                        <div className="station-detail-row">
                          <i className="bi bi-geo-alt"></i>
                          <span>
                            {[
                              station.address?.street,
                              station.address?.city,
                              station.address?.state,
                              station.address?.postalCode,
                            ]
                              .filter(Boolean)
                              .join(", ") || "Address not available"}
                          </span>
                        </div>

                        <div className="station-detail-row">
                          <i className="bi bi-clock"></i>
                          <span>
                            {station.operatingHours
                              ? JSON.stringify(station.operatingHours)
                              : "Operating hours not available"}
                          </span>
                        </div>
                      </div>

                      <div className="station-chargers-heading">
                        <div>
                          <h4>Compatible chargers</h4>
                          <span>
                            {station.chargers?.length || 0} charger(s)
                          </span>
                        </div>

                        <i className="bi bi-plug-fill"></i>
                      </div>

                      <div className="station-charger-list">
                        {station.chargers?.map((charger) => (
                          <div
                            className="station-charger-item"
                            key={charger._id}
                          >
                            <div className="station-charger-info">
                              <div className="station-charger-icon">
                                <i className="bi bi-lightning-charge"></i>
                              </div>

                              <div>
                                <strong>{charger.chargerCode}</strong>
                                <span>
                                  {charger.connectorType} ·{" "}
                                  {charger.powerKW} kW
                                </span>
                              </div>
                            </div>

                            <span className="station-available-badge">
                              <span></span>
                              AVAILABLE
                            </span>

                            <button
                              type="button"
                              className="station-book-button"
                              onClick={() =>
                                navigate("/user/bookings/new", {
                                  state: {
                                    station,
                                    charger,
                                    vehicle: selectedVehicle,
                                  },
                                })
                              }
                            >
                              Book Charger
                              <i className="bi bi-arrow-right"></i>
                            </button>
                          </div>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default StationSearch;
