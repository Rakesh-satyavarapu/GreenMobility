
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Leaf,
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  BriefcaseBusiness,
  GraduationCap,
  MapPin,
  Award,
  CheckCircle2,
  Zap,
} from "lucide-react";

import { registerUser } from "../utils/authApi";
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

function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState(initialForm);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isProfessional = [
    "MAINTENANCE_TECHNICIAN",
    "OPERATIONS_MANAGER",
  ].includes(formData.role);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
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

  const validateForm = () => {
    if (formData.name.trim().length < 2) {
      return "Name must contain at least 2 characters.";
    }

    if (formData.name.trim().length > 50) {
      return "Name cannot exceed 50 characters.";
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(formData.email.trim())) {
      return "Please enter a valid email address.";
    }

    if (
      formData.phone &&
      !/^[6-9]\d{9}$/.test(formData.phone.trim())
    ) {
      return "Enter a valid 10-digit Indian mobile number.";
    }

    if (formData.password.length < 8 || formData.password.length > 72) {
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

      if (
        !Number.isInteger(years) ||
        years < 0 ||
        years > 60
      ) {
        return "Experience must be between 0 and 60 years.";
      }
    }

    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const validationError = validateForm();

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
          ? "Registration successful."
          : "Registration submitted. Waiting for Admin approval.");

      setSuccess(message);

      // Backend decides approval status.
      // Redirect to login after successful registration.
      setTimeout(() => {
        navigate("/login", {
          replace: true,
          state: { message },
        });
      }, 1800);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to complete registration. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-shell register-shell">

        {/* Branding panel */}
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
              JOIN THE EV REVOLUTION
            </div>

            <h1>
              One platform.
              <span> A cleaner tomorrow.</span>
            </h1>

            <p>
              Join a connected EV charging ecosystem built
              for owners, operators and mobility professionals.
            </p>

            <div className="register-benefits">
              <div>
                <CheckCircle2 size={19} />
                <span>Manage your EV charging experience</span>
              </div>
              <div>
                <CheckCircle2 size={19} />
                <span>Access a connected charging network</span>
              </div>
              <div>
                <CheckCircle2 size={19} />
                <span>Secure account and role-based access</span>
              </div>
            </div>
          </div>

          <div className="visual-footer">
            <ShieldCheck size={17} />
            <span>Built for smarter and sustainable mobility.</span>
          </div>

          <div className="visual-decoration decoration-one" />
          <div className="visual-decoration decoration-two" />
        </section>

        {/* Registration form */}
        <section className="auth-form-panel register-panel">
          <div className="auth-form-wrapper register-wrapper">

            <div className="mobile-brand">
              <div className="brand-icon">
                <Leaf size={23} />
              </div>
              <span>Green Mobility</span>
            </div>

            <div className="form-heading">
              <span className="form-eyebrow">CREATE YOUR ACCOUNT</span>
              <h2>Get started today</h2>
              <p>
                Enter your details to join Green Mobility Charge Hub.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <div className="register-grid">

                <div className="auth-field">
                  <label htmlFor="name">Full name *</label>
                  <div className="auth-input-wrap">
                    <User size={18} />
                    <input
                      id="name"
                      name="name"
                      type="text"
                      placeholder="Enter your full name"
                      value={formData.name}
                      onChange={handleChange}
                      autoComplete="name"
                      maxLength={50}
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="email">Email address *</label>
                  <div className="auth-input-wrap">
                    <Mail size={18} />
                    <input
                      id="email"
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
                  <label htmlFor="phone">Mobile number</label>
                  <div className="auth-input-wrap">
                    <Phone size={18} />
                    <input
                      id="phone"
                      name="phone"
                      type="tel"
                      inputMode="numeric"
                      placeholder="10-digit mobile number"
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                        }))
                      }
                      autoComplete="tel"
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="role">Register as *</label>
                  <div className="auth-input-wrap">
                    <BriefcaseBusiness size={18} />
                    <select
                      id="role"
                      name="role"
                      value={formData.role}
                      onChange={handleChange}
                      disabled={loading}
                    >
                      <option value="EV_OWNER">EV Owner</option>
                      <option value="STATION_OPERATOR">Station Operator</option>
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
                  <label htmlFor="password">Password *</label>
                  <div className="auth-input-wrap">
                    <Lock size={18} />
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Create a password"
                      value={formData.password}
                      onChange={handleChange}
                      autoComplete="new-password"
                      disabled={loading}
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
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
                          ? "Weak password"
                          : passwordStrength <= 4
                          ? "Good password"
                          : "Strong password"}
                      </small>
                    </div>
                  )}
                </div>

                <div className="auth-field">
                  <label htmlFor="confirmPassword">Confirm password *</label>
                  <div className="auth-input-wrap">
                    <Lock size={18} />
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Re-enter your password"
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
                        <EyeOff size={18} />
                      ) : (
                        <Eye size={18} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {isProfessional && (
                <div className="professional-section">
                  <div className="professional-heading">
                    <GraduationCap size={19} />
                    <div>
                      <strong>Professional information</strong>
                      <span>
                        Required for this registration role
                      </span>
                    </div>
                  </div>

                  <div className="register-grid">
                    <div className="auth-field">
                      <label htmlFor="qualification">Qualification *</label>
                      <div className="auth-input-wrap">
                        <GraduationCap size={18} />
                        <input
                          id="qualification"
                          name="qualification"
                          placeholder="e.g. B.Tech, Diploma"
                          value={formData.qualification}
                          onChange={handleChange}
                          disabled={loading}
                        />
                      </div>
                    </div>

                    <div className="auth-field">
                      <label htmlFor="specialization">Specialization *</label>
                      <div className="auth-input-wrap">
                        <BriefcaseBusiness size={18} />
                        <input
                          id="specialization"
                          name="specialization"
                          placeholder="e.g. Electrical Engineering"
                          value={formData.specialization}
                          onChange={handleChange}
                          disabled={loading}
                        />
                      </div>
                    </div>

                    <div className="auth-field">
                      <label htmlFor="experienceYears">
                        Experience (years) *
                      </label>
                      <div className="auth-input-wrap">
                        <input
                          id="experienceYears"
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
                        <Award size={18} />
                        <input
                          id="certifications"
                          name="certifications"
                          placeholder="e.g. EV Safety, Electrical"
                          value={formData.certifications}
                          onChange={handleChange}
                          disabled={loading}
                        />
                      </div>
                    </div>

                    <div className="auth-field register-full">
                      <label htmlFor="address">Address *</label>
                      <div className="auth-input-wrap">
                        <MapPin size={18} />
                        <input
                          id="address"
                          name="address"
                          placeholder="Enter your current address"
                          value={formData.address}
                          onChange={handleChange}
                          disabled={loading}
                        />
                      </div>
                    </div>
                  </div>

                  <p className="field-hint">
                    Separate multiple certifications with commas.
                  </p>
                </div>
              )}

              {formData.role !== "EV_OWNER" && (
                <div className="approval-notice">
                  <ShieldCheck size={19} />
                  <span>
                    Staff accounts require administrator approval before
                    you can sign in.
                  </span>
                </div>
              )}

              {error && (
                <div className="auth-error" role="alert">
                  {error}
                </div>
              )}

              {success && (
                <div className="auth-success" role="status">
                  <CheckCircle2 size={18} />
                  {success}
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
                    Create account
                    <ArrowRight size={19} />
                  </>
                )}
              </button>
            </form>

            <div className="auth-switch">
              Already have an account? <Link to="/login">Sign in</Link>
            </div>

            <div className="auth-security">
              <ShieldCheck size={17} />
              <span>Your information is protected and securely stored.</span>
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

export default Register;
