import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";

export default function CustomerWelcomeBack() {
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
          <h1 className="auth-title">Welcome back, {name}!</h1>
          <p className="auth-subtext">Thanks for coming back. Here’s a quick recap.</p>

          <div className="auth-card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <p style={{ margin: 0 }}>
              We’ve kept your preferences on file. {measurement ? "Your measurement details are saved. " : ""}
              {sample ? "Your sample requests are noted. " : ""}
              Head to your portal to review history and updates.
            </p>
            <ul style={{ margin: 0, paddingLeft: "1.2rem", display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              <li>Recent activity and history will appear in your customer portal.</li>
              <li>You can update your contact info or preferences anytime.</li>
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




