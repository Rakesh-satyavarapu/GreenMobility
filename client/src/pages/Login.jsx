
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Leaf,
  Zap,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

import { loginUser } from "../utils/authApi";
import "./css/Auth.css";

function Login() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const email = formData.email.trim().toLowerCase();
    const password = formData.password;

    if (!email || !password) {
      setError("Please enter both email and password.");
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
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

      const dashboardRoutes = {
        ADMIN: "/admin",
        EV_OWNER: "/user",
        STATION_OPERATOR: "/operator",
        MAINTENANCE_TECHNICIAN: "/technician",
        OPERATIONS_MANAGER: "/manager",
      };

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

  return (
    <div className="auth-page">
      <div className="auth-shell">

        {/* Left branding panel */}
        <section className="auth-visual">
          <div className="auth-brand">
            <div className="brand-icon">
              <Leaf size={25} />
            </div>
            <div>
              <h2>Green Mobility</h2>
              <span>CHARGE HUB</span>
            </div>
          </div>

          <div className="visual-content">
            <div className="visual-tag">
              <Zap size={15} />
              SMART. CLEAN. ELECTRIC.
            </div>

            <h1>
              Power your journey.
              <span> Drive a greener future.</span>
            </h1>

            <p>
              Your connected platform for smarter EV charging,
              seamless bookings and sustainable mobility.
            </p>

            <div className="visual-stats">
              <div>
                <strong>Smart</strong>
                <span>Charging Network</span>
              </div>
              <div>
                <strong>Secure</strong>
                <span>Digital Payments</span>
              </div>
              <div>
                <strong>Connected</strong>
                <span>EV Experience</span>
              </div>
            </div>
          </div>

          <div className="visual-footer">
            <ShieldCheck size={17} />
            <span>Powering cleaner journeys, one charge at a time.</span>
          </div>
          <div className="visual-decoration decoration-one" />
          <div className="visual-decoration decoration-two" />
        </section>

        {/* Right login panel */}
        <section className="auth-form-panel">
          <div className="auth-form-wrapper">
            <div className="mobile-brand">
              <div className="brand-icon">
                <Leaf size={23} />
              </div>
              <span>Green Mobility</span>
            </div>

            <div className="form-heading">
              <span className="form-eyebrow">WELCOME BACK</span>
              <h2>Sign in to your account</h2>
              <p>Enter your credentials to access your dashboard.</p>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <div className="auth-field">
                <label htmlFor="email">Email address</label>
                <div className="auth-input-wrap">
                  <Mail size={19} />
                  <input
                    id="email"
                    type="email"
                    name="email"
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={handleChange}
                    autoComplete="email"
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="password">Password</label>
                <div className="auth-input-wrap">
                  <Lock size={19} />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="Enter your password"
                    value={formData.password}
                    onChange={handleChange}
                    autoComplete="current-password"
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    disabled={loading}
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="auth-error" role="alert">
                  {error}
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
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in
                    <ArrowRight size={19} />
                  </>
                )}
              </button>
            </form>

            <div className="auth-security">
              <ShieldCheck size={17} />
              <span>Your account is protected with secure authentication.</span>
            </div>

            <div className="auth-bottom">
              <span>Green Mobility Hub</span>
              <span>© {new Date().getFullYear()}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Login;
