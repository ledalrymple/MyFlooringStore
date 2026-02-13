import { useState } from "react";
import api from "../../utils/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState({ loading: false, message: "", error: "" });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ loading: true, message: "", error: "" });
    try {
      // Try both user and customer flows; whichever exists can handle the email
      await Promise.allSettled([
        api.post("/api/users/forgot-password", { email }),
        api.post("/api/customers/forgot-password", { email }),
      ]);
      setStatus({
        loading: false,
        message: "If an account exists for that email, you'll receive reset instructions shortly.",
        error: "",
      });
      setEmail("");
    } catch {
      setStatus({
        loading: false,
        message: "",
        error: "Unable to process the request right now. Please try again in a moment.",
      });
    }
  };

  return (
    <>
      <div className="page-shell">
        <div className="page-stack page-stack--center">
          <div className="page-card">
            <div className="page-content">
              <h1 className="auth-title">Forgot Password</h1>
              <p className="auth-subtext">
                Enter your email and we'll send reset instructions if there's an account on file.
              </p>

            <div className="auth-card">
              {status.error && <p className="form-error">{status.error}</p>}
              {status.message && <p className="auth-message">{status.message}</p>}

              <form onSubmit={handleSubmit} className="auth-form">
                <input
                  type="email"
                  className="form-input"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />

                <button type="submit" className="btn auth-submit" disabled={status.loading}>
                  {status.loading ? "Sending..." : "Send Reset Link"}
                </button>
              </form>

              <div className="auth-links">
                <a href="/login" className="form-link subtle-link">
                  Back to login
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




