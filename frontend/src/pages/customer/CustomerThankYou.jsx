import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";

export default function CustomerThankYou() {
  const navigate = useNavigate();
  const location = useLocation();

  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const name = params.get("name") ? decodeURIComponent(params.get("name")) : "Customer";
  const sample = params.get("sample") === "true";
  const measurement = params.get("measurement") === "true";

  return (
    <>
      <div className="page-shell">
        <div className="page-stack page-stack--center">
          <div className="page-card">
        <div className="page-content">
          <h1 className="auth-title">Thank you, {name}!</h1>
          <p className="auth-subtext">We’ve received your request.</p>

          <div className="auth-card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <p style={{ margin: 0 }}>
              Our team will reach out shortly to confirm your details
              {measurement ? " and schedule your measurement." : sample ? " and prepare your samples." : "."}
            </p>
            <ul style={{ margin: 0, paddingLeft: "1.2rem", display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              {measurement && <li>Expect a call/text to set up your measurement time.</li>}
              {sample && <li>We’ll prepare sample options based on your interests.</li>}
              <li>You can reply to our messages to adjust times or preferences.</li>
              <li>Need immediate help? Call us anytime and mention your quick signup.</li>
            </ul>
            <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
              <button type="button" className="btn auth-submit" onClick={() => navigate("/customer-portal")}>
                Go to Portal
              </button>
              <button type="button" className="btn" onClick={() => navigate("/")}>
                Back to Home
              </button>
            </div>
          </div>
        </div>
          </div>
        </div>
      </div>
    </>
  );
}




