import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "../auth/login.css";
import { useCustomer } from "../../context/CustomerContext";

export default function CustomerLogin() {
  const [touched, setTouched] = useState(false);
  const { login, authError, loading } = useCustomer();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/customer/portal";

  async function handleSubmit(e) {
    e.preventDefault();
    if (!touched) return;
    const ok = await login(identifier, password);
    if (ok) navigate(from, { replace: true });
  }

  return (
    <>
      <div className="page-shell">
        <div className="page-stack page-stack--center">
          <div className="page-card">
            <div className="page-content">
              <h1 className="auth-title">Customer Login</h1>
              <p className="auth-subtext">Sign in to your 734 Floors customer account.</p>

            <div className="auth-card">
              {authError && <p className="form-error">{authError}</p>}

              <form onSubmit={handleSubmit} className="auth-form">
                <input
                  type="text"
                  className="form-input"
                  placeholder="Email or Phone"
                  autoComplete="email"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    setTouched(true);
                  }}
                  required
                />

                <input
                  type="password"
                  className="form-input"
                  placeholder="Password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setTouched(true);
                  }}
                  required
                />

                <button type="submit" className="btn auth-submit" disabled={loading}>
                  {loading ? "Signing in..." : "Sign in"}
                </button>
              </form>

            </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}



