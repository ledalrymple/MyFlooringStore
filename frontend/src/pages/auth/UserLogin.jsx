// frontend/src/pages/auth/UserLogin.jsx
import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "./login.css";
import { useUser } from "../../context/UserContext";

export default function UserLogin() {
  const { user, isAuthenticated, login, authError, loading } =
    useUser() || {};

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/dashboard";

  // If already logged in, go straight to dashboard
  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, user, from, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setTouched(true);

    if (!login) return;

    const ok = await login(email, password);
    if (ok) {
      navigate(from, { replace: true });
    }
  }

  return (
    <>
      <div className="page-shell">
        <div className="page-stack page-stack--center">
          <div className="page-card">
            <div className="page-content">
              <h1 className="auth-title">Staff Login</h1>
              <p className="auth-subtext">
                Sign in to your 734 Floors staff account.
              </p>

            <div className="auth-card">
              {touched && authError && (
                <div className="auth-error">{authError}</div>
              )}

              <form className="auth-form" onSubmit={handleSubmit}>

                <input
                  className="form-input"
                  placeholder="Email address"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

                <input
                  className="form-input"
                  placeholder="Password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />

                <button
                  type="submit"
                  className="btn auth-submit"
                  disabled={loading}
                >
                  {loading ? "Signing In..." : "Login"}
                </button>
              </form>

              <div className="auth-links">
                <a
                  href="/forgot-password"
                  className="form-link subtle-link"
                >
                  Forgot password?
                </a>
              </div>
            </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}




