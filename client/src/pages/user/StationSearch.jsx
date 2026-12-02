import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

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
      setError(
        err.response?.data?.message || "Unable to load cities."
      );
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
      <div className="container py-5 text-center">
        <div className="spinner-border text-success"></div>
        <p className="mt-2">Loading your vehicles...</p>
      </div>
    );
  }

  return (
    <div className="container-fluid py-4 px-3 px-md-4">

      {/* Heading */}
      <div className="mb-4">
        <h3 className="fw-bold">
          <i className="bi bi-geo-alt-fill text-success me-2"></i>
          Find Charging Stations
        </h3>

        <p className="text-muted">
          Select your EV and find compatible charging stations.
        </p>
      </div>

      {/* No registered vehicles */}
      {vehicles.length === 0 && (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center py-5">
            <i className="bi bi-car-front text-muted fs-1"></i>

            <h5 className="mt-3">No registered vehicles found</h5>

            <p className="text-muted">
              Register your EV first to find compatible chargers.
            </p>

            <button
              className="btn btn-success"
              onClick={() => navigate("/user/vehicles/register")}
            >
              <i className="bi bi-plus-circle me-2"></i>
              Register Your EV
            </button>
          </div>
        </div>
      )}

      {vehicles.length > 0 && (
        <>
          {/* Search form */}
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body p-4">

              <form onSubmit={handleSearch}>

                {/* Vehicle selection */}
                <h5 className="fw-bold mb-3">
                  <i className="bi bi-car-front-fill text-success me-2"></i>
                  1. Select Your Vehicle
                </h5>

                <div className="row g-3 mb-4">
                  {vehicles.map((vehicle) => (
                    <div className="col-md-6 col-xl-4" key={vehicle._id}>
                      <div
                        className={`card h-100 ${
                          selectedVehicleId === vehicle._id
                            ? "border-success border-2 bg-light"
                            : "border"
                        }`}
                        style={{ cursor: "pointer" }}
                        onClick={() => {
                          setSelectedVehicleId(vehicle._id);
                          setStations([]);
                          setSearched(false);
                          setError("");
                        }}
                      >
                        <div className="card-body">
                          <div className="d-flex justify-content-between">
                            <h6 className="fw-bold">
                              {vehicle.vehicleName}
                            </h6>

                            {selectedVehicleId === vehicle._id && (
                              <i className="bi bi-check-circle-fill text-success"></i>
                            )}
                          </div>

                          <p className="text-muted small mb-2">
                            {vehicle.manufacturer} {vehicle.model}
                          </p>

                          <p className="small mb-1">
                            Registration: {vehicle.registrationNumber}
                          </p>

                          <span className="badge bg-success">
                            {vehicle.connectorType}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <hr />

                {/* Location selection */}
                <h5 className="fw-bold mb-3">
                  <i className="bi bi-geo-alt text-success me-2"></i>
                  2. Choose Search Location
                </h5>

                <div className="btn-group mb-4" role="group">
                  <button
                    type="button"
                    className={`btn ${
                      searchMode === "city"
                        ? "btn-success"
                        : "btn-outline-success"
                    }`}
                    onClick={() => {
                      setSearchMode("city");
                      setStations([]);
                      setSearched(false);
                      setError("");
                    }}
                  >
                    <i className="bi bi-buildings me-2"></i>
                    State / City
                  </button>

                  <button
                    type="button"
                    className={`btn ${
                      searchMode === "nearby"
                        ? "btn-success"
                        : "btn-outline-success"
                    }`}
                    onClick={() => {
                      setSearchMode("nearby");
                      setStations([]);
                      setSearched(false);
                      setError("");
                    }}
                  >
                    <i className="bi bi-crosshair me-2"></i>
                    Current Location
                  </button>
                </div>

                {/* State and city search */}
                {searchMode === "city" && (
                  <div className="row g-3">

                    <div className="col-md-6">
                      <label className="form-label fw-semibold">
                        Select State
                      </label>

                      <select
                        className="form-select"
                        value={selectedState}
                        onChange={handleStateChange}
                        required
                      >
                        <option value="">Choose State</option>

                        {states.map((state) => (
                          <option key={state} value={state}>
                            {state}
                          </option>
                        ))}
                      </select>

                      {loadingStates && (
                        <small className="text-muted">
                          Loading states...
                        </small>
                      )}
                    </div>

                    <div className="col-md-6">
                      <label className="form-label fw-semibold">
                        Select City
                      </label>

                      <select
                        className="form-select"
                        value={selectedCity}
                        onChange={(e) => {
                          setSelectedCity(e.target.value);
                          setStations([]);
                          setSearched(false);
                        }}
                        disabled={!selectedState || loadingCities}
                      >
                        <option value="">
                          All Cities in Selected State
                        </option>

                        {cities.map((city) => (
                          <option key={city} value={city}>
                            {city}
                          </option>
                        ))}
                      </select>

                      {loadingCities && (
                        <small className="text-muted">
                          Loading cities...
                        </small>
                      )}
                    </div>

                  </div>
                )}

                {/* Current location search */}
                {searchMode === "nearby" && (
                  <div className="row g-3">

                    <div className="col-md-6">
                      <button
                        type="button"
                        className="btn btn-outline-success w-100"
                        onClick={handleGetLocation}
                      >
                        <i className="bi bi-crosshair me-2"></i>
                        Detect My Current Location
                      </button>

                      {locationDetected && (
                        <p className="text-success small mt-2 mb-0">
                          <i className="bi bi-check-circle-fill me-1"></i>
                          Your location has been detected.
                        </p>
                      )}
                    </div>

                    <div className="col-md-6">
                      <label className="form-label fw-semibold">
                        Search Radius
                      </label>

                      <select
                        className="form-select"
                        value={radius}
                        onChange={(e) => setRadius(e.target.value)}
                      >
                        <option value="5">5 km</option>
                        <option value="10">10 km</option>
                        <option value="20">20 km</option>
                        <option value="50">50 km</option>
                        <option value="100">100 km</option>
                      </select>
                    </div>

                  </div>
                )}

                {/* Error */}
                {error && (
                  <div className="alert alert-danger mt-3 mb-0">
                    {error}
                  </div>
                )}

                {/* Search button */}
                <div className="mt-4">
                  <button
                    type="submit"
                    className="btn btn-success px-4"
                    disabled={
                      loading ||
                      !selectedVehicle ||
                      (searchMode === "city" && loadingCities)
                    }
                  >
                    {loading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2"></span>
                        Searching...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-search me-2"></i>
                        Find Compatible Stations
                      </>
                    )}
                  </button>
                </div>

              </form>
            </div>
          </div>

          {/* Search results */}
          {searched && (
            <div>
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <h5 className="fw-bold mb-0">
                  Compatible Charging Stations
                </h5>

                <span className="badge bg-success">
                  {stations.length} Stations Found
                </span>
              </div>

              {stations.length === 0 ? (
                <div className="alert alert-info">
                  No compatible charging stations found.
                  Try another city or increase the search radius.
                </div>
              ) : (
                <div className="row g-3">

                  {stations.map((station) => (
                    <div className="col-12 col-lg-6" key={station._id}>
                      <div className="card border-0 shadow-sm h-100">
                        <div className="card-body p-4">

                          <div className="d-flex justify-content-between gap-2">
                            <div>
                              <h5 className="fw-bold mb-1">
                                {station.name}
                              </h5>

                              <small className="text-muted">
                                {station.stationCode}
                              </small>
                            </div>

                            {station.distanceKm !== undefined && (
                              <span className="badge bg-light text-success align-self-start">
                                {Number(station.distanceKm).toFixed(2)} km away
                              </span>
                            )}
                          </div>

                          <hr />

                          <p className="text-muted mb-2">
                            <i className="bi bi-geo-alt me-2"></i>
                            {station.address?.street},{" "}
                            {station.address?.city},{" "}
                            {station.address?.state},{" "}
                            {station.address?.postalCode}
                          </p>

                          <p className="text-muted mb-3">
                            <i className="bi bi-clock me-2"></i>
                            {station.operatingHours
                              ? JSON.stringify(station.operatingHours)
                              : "Operating hours not available"}
                          </p>

                          <h6 className="fw-bold mb-3">
                            Compatible Chargers ({station.chargers?.length || 0})
                          </h6>

                          {station.chargers?.map((charger) => (
                            <div
                              className="border rounded p-3 mb-2"
                              key={charger._id}
                            >
                              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">

                                <div>
                                  <div className="fw-semibold">
                                    {charger.chargerCode}
                                  </div>

                                  <small className="text-muted">
                                    {charger.connectorType} · {charger.powerKW} kW
                                  </small>
                                </div>

                                <span className="badge bg-success">
                                  AVAILABLE
                                </span>
                              </div>

                              <button
                                type="button"
                                className="btn btn-outline-success btn-sm mt-3"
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
                                <i className="bi bi-calendar-plus me-2"></i>
                                Book This Charger
                              </button>
                            </div>
                          ))}

                        </div>
                      </div>
                    </div>
                  ))}

                </div>
              )}
            </div>
          )}
        </>
      )}

    </div>
  );
}

export default StationSearch;
