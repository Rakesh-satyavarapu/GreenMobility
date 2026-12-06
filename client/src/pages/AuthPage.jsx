
import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Zap,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  User,
  Phone,
  BriefcaseBusiness,
  GraduationCap,
  MapPin,
  Award,
  CheckCircle2,
  Building2,
  BatteryCharging,
  Activity,
} from "lucide-react";

import { loginUser, registerUser } from "../utils/authApi";
import "./css/Auth.css";

const initialForm = {
  name: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  role: "EV_OWNER",
  qualification: "",
  specialization: "",
  experienceYears: "0",
  certifications: "",
  address: "",
};

const dashboardRoutes = {
  ADMIN: "/admin",
  EV_OWNER: "/user",
  STATION_OPERATOR: "/operator",
  MAINTENANCE_TECHNICIAN: "/technician",
  OPERATIONS_MANAGER: "/manager",
};

const initialStats = {
  activeStations: null,
  activeChargers: null,
  evOwners: null,
};

function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState("login");
  const [formData, setFormData] = useState(initialForm);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(
    location.state?.message || ""
  );

  const [stats, setStats] = useState(initialStats);

  const isRegister = mode === "register";

  const isProfessional = [
    "MAINTENANCE_TECHNICIAN",
    "OPERATIONS_MANAGER",
  ].includes(formData.role);

  // Load real platform statistics from the backend.
  useEffect(() => {
    const controller = new AbortController();

    const loadStats = async () => {
      try {
        const baseURL = import.meta.env.VITE_API_URL || "";

        const response = await fetch(
          `${baseURL}/api/public/auth-stats`,
          {
            method: "GET",
            credentials: "include",
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error("Unable to load platform statistics.");
        }

        const result = await response.json();

        if (result?.success && result?.stats) {
          setStats({
            activeStations: result.stats.activeStations ?? null,
            activeChargers: result.stats.activeChargers ?? null,
            evOwners: result.stats.evOwners ?? null,
          });
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Auth statistics error:", err);
        }
      }
    };

    loadStats();

    return () => controller.abort();
  }, []);

  const handleModeChange = (nextMode) => {
    if (loading) return;

    setMode(nextMode);
    setError("");
    setSuccess("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  };

  const handlePhoneChange = (e) => {
    const phone = e.target.value.replace(/\D/g, "").slice(0, 10);

    setFormData((prev) => ({
      ...prev,
      phone,
    }));

    setError("");
  };

  const getPasswordStrength = (password) => {
    if (!password) return 0;

    let score = 0;

    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    return score;
  };

  const passwordStrength = getPasswordStrength(formData.password);

  const validateRegistration = () => {
    const name = formData.name.trim();
    const email = formData.email.trim();
    const phone = formData.phone.trim();

    if (name.length < 2 || name.length > 50) {
      return "Name must contain between 2 and 50 characters.";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return "Please enter a valid email address.";
    }

    if (phone && !/^[6-9]\d{9}$/.test(phone)) {
      return "Enter a valid 10-digit Indian mobile number.";
    }

    if (
      formData.password.length < 8 ||
      formData.password.length > 72
    ) {
      return "Password must contain 8 to 72 characters.";
    }

    if (formData.password !== formData.confirmPassword) {
      return "Passwords do not match.";
    }

    if (isProfessional) {
      if (!formData.qualification.trim()) {
        return "Please enter your qualification.";
      }

      if (!formData.specialization.trim()) {
        return "Please enter your specialization.";
      }

      if (!formData.address.trim()) {
        return "Please enter your address.";
      }

      const years = Number(formData.experienceYears);

      if (!Number.isInteger(years) || years < 0 || years > 60) {
        return "Experience must be between 0 and 60 years.";
      }
    }

    return "";
  };

  const handleLogin = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    const email = formData.email.trim().toLowerCase();
    const password = formData.password;

    if (!email || !password) {
      setError("Please enter both email and password.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);

    try {
      const result = await loginUser(email, password);
      const user = result?.user;

      if (!user?.role) {
        setError("User information was not received correctly.");
        return;
      }

      const dashboard = dashboardRoutes[user.role];

      if (!dashboard) {
        setError("Your account has an unrecognized role.");
        return;
      }

      sessionStorage.setItem("user", JSON.stringify(user));

      navigate(dashboard, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Login failed. Please check your email and password."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    const validationError = validateRegistration();

    if (validationError) {
      setError(validationError);
      return;
    }

    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim().toLowerCase(),
      password: formData.password,
      role: formData.role,
    };

    if (formData.phone.trim()) {
      payload.phone = formData.phone.trim();
    }

    if (isProfessional) {
      payload.professionalDetails = {
        qualification: formData.qualification.trim(),
        specialization: formData.specialization.trim(),
        experienceYears: Number(formData.experienceYears),
        certifications: formData.certifications
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        address: formData.address.trim(),
      };
    }

    setLoading(true);

    try {
      const result = await registerUser(payload);

      if (!result?.success) {
        setError(result?.message || "Registration failed.");
        return;
      }

      const message =
        result.message ||
        (formData.role === "EV_OWNER"
          ? "Registration successful. You can now sign in."
          : "Registration submitted. Waiting for Admin approval.");

      setSuccess(message);
      setMode("login");

      setFormData((prev) => ({
        ...initialForm,
        email: prev.email,
      }));

      setShowPassword(false);
      setShowConfirmPassword(false);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to complete registration. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const displayStat = (value) =>
    value === null || value === undefined ? "—" : value;

  return (
    <main className="auth-page">
      {/* LEFT BRAND PANEL */}
      <section className="auth-visual">
        {/* <div className="visual-decoration visual-decoration-one" /> */}
        <div className="visual-decoration visual-decoration-two" />
        <div className="visual-grid" />

        <div className="auth-brand">
          <div className="brand-icon">
            <Zap size={23} fill="currentColor" />
          </div>

          <div className="brand-name">
            <h2>Green Mobility</h2>
            <span>CHARGE HUB</span>
          </div>
        </div>

        <div className="visual-content">
          <div className="visual-tag">
            <Activity size={12} />
            <span>EV CHARGING MANAGEMENT PLATFORM</span>
          </div>

          <h2>
            Smarter charging.
            <br />
            <span>conflict-free slot booking.</span>
          </h2>

          <p className="visual-description">
            One connected platform to manage charging stations,
            monitor chargers, coordinate bookings, and keep your
            EV network running smoothly.
          </p>

          {/* REAL PLATFORM STATISTICS */}
          <div className="visual-stats">
            <div className="stat-card">
              <div className="stat-icon">
                <Building2 size={18} />
              </div>
              <strong>{displayStat(stats.activeStations)}</strong>
              <span>Active Hubs</span>
            </div>

            <div className="stat-card">
              <div className="stat-icon">
                <BatteryCharging size={18} />
              </div>
              <strong>{displayStat(stats.activeChargers)}</strong>
              <span>Chargers Live</span>
            </div>

            <div className="stat-card">
              <div className="stat-icon">
                <Zap size={18} />
              </div>
              <strong className="accent-stat">
                {displayStat(stats.evOwners)}
              </strong>
              <span>EV Owners</span>
            </div>
          </div>

          <div className="visual-features">
            <div>
              <CheckCircle2 size={16} />
              <span>Centralized station and charger management</span>
            </div>

            <div>
              <CheckCircle2 size={16} />
              <span>Booking and charging-session tracking</span>
            </div>

            <div>
              <CheckCircle2 size={16} />
              <span>conflict-free slot booking</span>
            </div>
          </div>
        </div>

        <div className="visual-footer">
          <ShieldCheck size={16} />
          <span>Secure access for a connected EV ecosystem</span>
        </div>
      </section>

      {/* RIGHT AUTH PANEL */}
      <section className="auth-form-panel">
        <div className="auth-form-wrapper">
          <div className="form-topline">
            <span className="form-eyebrow">WELCOME TO GREEN MOBILITY</span>

            <span className="secure-label">
              <ShieldCheck size={14} />
              Secure access
            </span>
          </div>

          <div className="form-heading">
            <span className="form-kicker">
              {isRegister ? "GET STARTED" : "WELCOME BACK"}
            </span>

            <h3>
              {isRegister
                ? "Set up your account and get connected to your EV network."
                : "Sign in to manage your charging operations."}
            </h3>
          </div>

          {/* AUTH TABS */}
          <div className="auth-tabs">
            <button
              type="button"
              className={!isRegister ? "active" : ""}
              onClick={() => handleModeChange("login")}
              disabled={loading}
            >
              Sign In
            </button>

            <button
              type="button"
              className={isRegister ? "active" : ""}
              onClick={() => handleModeChange("register")}
              disabled={loading}
            >
              Create Account
            </button>
          </div>

          {success && (
            <div className="auth-success" role="status">
              <CheckCircle2 size={18} />
              <span>{success}</span>
            </div>
          )}

          {error && (
            <div className="auth-error" role="alert">
              <ShieldCheck size={17} />
              <span>{error}</span>
            </div>
          )}

          {/* LOGIN FORM */}
          {!isRegister ? (
            <form
              className="auth-form"
              onSubmit={handleLogin}
              noValidate
            >
              <div className="auth-field">
                <label htmlFor="login-email">Email address</label>

                <div className="auth-input-wrap">
                  <Mail size={18} />

                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={handleChange}
                    autoComplete="email"
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="login-password">Password</label>

                <div className="auth-input-wrap">
                  <Lock size={18} />

                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={formData.password}
                    onChange={handleChange}
                    autoComplete="current-password"
                    disabled={loading}
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() =>
                      setShowPassword((prev) => !prev)
                    }
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="auth-submit"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="auth-spinner" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>
          ) : (
            /* REGISTER FORM */
            <form
              className="auth-form register-form"
              onSubmit={handleRegister}
              noValidate
            >
              <div className="register-grid">
                <div className="auth-field">
                  <label htmlFor="register-name">Full name *</label>

                  <div className="auth-input-wrap">
                    <User size={17} />
                    <input
                      id="register-name"
                      name="name"
                      placeholder="Your full name"
                      value={formData.name}
                      onChange={handleChange}
                      autoComplete="name"
                      maxLength={50}
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="register-email">Email address *</label>

                  <div className="auth-input-wrap">
                    <Mail size={17} />
                    <input
                      id="register-email"
                      name="email"
                      type="email"
                      placeholder="you@example.com"
                      value={formData.email}
                      onChange={handleChange}
                      autoComplete="email"
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="register-phone">Mobile number</label>

                  <div className="auth-input-wrap">
                    <Phone size={17} />
                    <input
                      id="register-phone"
                      name="phone"
                      type="tel"
                      inputMode="numeric"
                      placeholder="10-digit mobile number"
                      value={formData.phone}
                      onChange={handlePhoneChange}
                      autoComplete="tel"
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="register-role">Register as *</label>

                  <div className="auth-input-wrap">
                    <BriefcaseBusiness size={17} />
                    <select
                      id="register-role"
                      name="role"
                      value={formData.role}
                      onChange={handleChange}
                      disabled={loading}
                    >
                      <option value="EV_OWNER">EV Owner</option>
                      <option value="STATION_OPERATOR">
                        Station Operator
                      </option>
                      <option value="MAINTENANCE_TECHNICIAN">
                        Maintenance Technician
                      </option>
                      <option value="OPERATIONS_MANAGER">
                        Operations Manager
                      </option>
                    </select>
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="register-password">Password *</label>

                  <div className="auth-input-wrap">
                    <Lock size={17} />
                    <input
                      id="register-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Create password"
                      value={formData.password}
                      onChange={handleChange}
                      autoComplete="new-password"
                      disabled={loading}
                    />

                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() =>
                        setShowPassword((prev) => !prev)
                      }
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? (
                        <EyeOff size={17} />
                      ) : (
                        <Eye size={17} />
                      )}
                    </button>
                  </div>

                  {formData.password && (
                    <div className="password-strength">
                      <div className="strength-bars">
                        {[1, 2, 3, 4, 5].map((item) => (
                          <span
                            key={item}
                            className={
                              item <= passwordStrength ? "filled" : ""
                            }
                          />
                        ))}
                      </div>

                      <small>
                        {passwordStrength <= 2
                          ? "Weak"
                          : passwordStrength <= 4
                          ? "Good"
                          : "Strong"}
                      </small>
                    </div>
                  )}
                </div>

                <div className="auth-field">
                  <label htmlFor="confirm-password">
                    Confirm password *
                  </label>

                  <div className="auth-input-wrap">
                    <Lock size={17} />
                    <input
                      id="confirm-password"
                      name="confirmPassword"
                      type={
                        showConfirmPassword ? "text" : "password"
                      }
                      placeholder="Confirm password"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      autoComplete="new-password"
                      disabled={loading}
                    />

                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() =>
                        setShowConfirmPassword((prev) => !prev)
                      }
                      aria-label="Toggle confirm password visibility"
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={17} />
                      ) : (
                        <Eye size={17} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {isProfessional && (
                <div className="professional-section">
                  <div className="professional-title">
                    <GraduationCap size={18} />
                    <span>Professional information</span>
                    <small>Required</small>
                  </div>

                  <div className="register-grid">
                    <div className="auth-field">
                      <label htmlFor="qualification">
                        Qualification *
                      </label>

                      <div className="auth-input-wrap">
                        <GraduationCap size={17} />
                        <input
                          id="qualification"
                          name="qualification"
                          placeholder="e.g. B.Tech"
                          value={formData.qualification}
                          onChange={handleChange}
                          disabled={loading}
                        />
                      </div>
                    </div>

                    <div className="auth-field">
                      <label htmlFor="specialization">
                        Specialization *
                      </label>

                      <div className="auth-input-wrap">
                        <BriefcaseBusiness size={17} />
                        <input
                          id="specialization"
                          name="specialization"
                          placeholder="e.g. Electrical"
                          value={formData.specialization}
                          onChange={handleChange}
                          disabled={loading}
                        />
                      </div>
                    </div>

                    <div className="auth-field">
                      <label htmlFor="experience">
                        Experience (years) *
                      </label>

                      <div className="auth-input-wrap">
                        <input
                          id="experience"
                          name="experienceYears"
                          type="number"
                          min="0"
                          max="60"
                          value={formData.experienceYears}
                          onChange={handleChange}
                          disabled={loading}
                        />
                      </div>
                    </div>

                    <div className="auth-field">
                      <label htmlFor="certifications">
                        Certifications
                      </label>

                      <div className="auth-input-wrap">
                        <Award size={17} />
                        <input
                          id="certifications"
                          name="certifications"
                          placeholder="Comma-separated"
                          value={formData.certifications}
                          onChange={handleChange}
                          disabled={loading}
                        />
                      </div>
                    </div>

                    <div className="auth-field register-full">
                      <label htmlFor="professional-address">
                        Address *
                      </label>

                      <div className="auth-input-wrap">
                        <MapPin size={17} />
                        <input
                          id="professional-address"
                          name="address"
                          placeholder="Your current address"
                          value={formData.address}
                          onChange={handleChange}
                          disabled={loading}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {formData.role !== "EV_OWNER" && (
                <div className="approval-notice">
                  <ShieldCheck size={17} />
                  <span>
                    Staff accounts require Admin approval before sign-in.
                  </span>
                </div>
              )}

              <button
                type="submit"
                className="auth-submit"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="auth-spinner" />
                    Creating account...
                  </>
                ) : (
                  <>
                    Create Account
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>
          )}

          <div className="auth-security">
            <ShieldCheck size={16} />
            <span>
              Your account is protected with secure authentication.
            </span>
          </div>

          <div className="auth-bottom">
            <span>GreenMobility Charge Hub</span>
            <span>© {new Date().getFullYear()}</span>
          </div>
        </div>
      </section>
    </main>
  );
}

export default AuthPage;
