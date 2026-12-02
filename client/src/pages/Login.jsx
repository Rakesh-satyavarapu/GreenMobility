
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser } from "../utils/authApi";

function Login() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const result = await loginUser(
        formData.email,
        formData.password
      );

      console.log("Login response:", result);

      const user = result.user;

      if (!user || !user.role) {
        setError("User role not received from server.");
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
        setError("Invalid user role: " + user.role);
        return;
      }

      sessionStorage.setItem("user", JSON.stringify(user));

      navigate(dashboard, { replace: true });

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Login failed. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h2>Green Mobility</h2>
        <p>EV Charging Network</p>

        <h3>Welcome Back</h3>
        <p>Login to your account</p>

        <form onSubmit={handleSubmit}>
          <div>
            <label>Email Address</label>
            <input
              type="email"
              name="email"
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div>
            <label>Password</label>
            <input
              type="password"
              name="password"
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleChange}
              required
            />
          </div>

          {error && <p className="error-message">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Login;
