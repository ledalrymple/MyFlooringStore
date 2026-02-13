import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { getSetting, saveSetting } from "../services/settingsService";
import AdminLayout from "../layouts/AdminLayout";

export default function CompanySettings() {
  const navigate = useNavigate();
  const defaults = {
    name: "734 Floors",
    phone: "123-456-7890",
    email: "info@734floors.com",
    address: "123 Main St",
    address2: "",
    city: "Ann Arbor",
    state: "MI",
    zip: "48103",
    website: "https://734floors.com",
  };
  const [company, setCompany] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [updatedBy, setUpdatedBy] = useState(null);
  const [toast, setToast] = useState("");

  const update = (key, value) => setCompany((prev) => ({ ...prev, [key]: value }));

  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await getSetting("company");
      if (res?.data) {
        setCompany({ ...defaults, ...res.data });
        setUpdatedAt(res?.updatedAt || null);
        setUpdatedBy(res?.updatedBy || null);
        setMessage("");
      }
    } catch (err) {
      console.error("Failed to load company settings", err);
      setMessage(err?.message || "Could not load company settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async () => {
    try {
      setSaving(true);
      setMessage("");
      const result = await saveSetting("company", company);
      setUpdatedAt(result?.updatedAt || new Date().toISOString());
      setUpdatedBy(result?.updatedBy || updatedBy);
      setMessage("Company info saved.");
      setToast("Company info saved.");
    } catch (err) {
      console.error("Failed to save company settings", err);
      setMessage(err?.message || "Save failed. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Company Information">
      <div className="panel panel--full-width" style={{ display: "flex", flexDirection: "column", gap: "0.5rem", overflow: "hidden" }}>
        <div className="admin-toolbar" style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          <div className="admin-toolbar__left" style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn admin-back-btn"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            title="Back"
            style={{ minWidth: "100px" }}
          >
            {"< Back"}
          </button>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.1rem" }}>
            <h3 style={{ margin: 0 }}>Company Information</h3>
            <span className="muted" style={{ fontSize: "0.9rem" }}>
              Update company contact details used across orders, quotes, and customer communications.
            </span>
          </div>
        </div>
      </div>

      <div className="auth-card" style={{ display: "flex", flexDirection: "column", gap: "0.4rem", padding: "0.55rem 0.7rem", width: "100%" }}>
        {(message || updatedAt) && (
          <div className="muted" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
            <span style={{ color: message?.includes("failed") ? "#f87171" : "#9ae6b4" }}>{message}</span>
            {updatedAt && (
              <span style={{ fontSize: "0.85rem" }}>
                Last updated: {new Date(updatedAt).toLocaleString()}
                {updatedBy ? ` · by ${updatedBy}` : ""}
              </span>
            )}
          </div>
        )}
        {loading && (
          <div className="muted" style={{ color: "#9ca3af" }}>
            Loading settings...
          </div>
        )}
        <div className="table-shell">
          <div
            className="admin-list"
            style={{
              display: "grid",
              gap: "0.3rem",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              alignItems: "start",
            }}
          >
            <div className="auth-card admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.3rem", padding: "0.5rem" }}>
              <strong>Identity</strong>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
                <div style={{ flex: "1 1 100%", minWidth: "220px" }}>
                  <label className="muted">Company name</label>
                  <input className="form-input" value={company.name} onChange={(e) => update("name", e.target.value)} />
                </div>
                <div style={{ flex: "1 1 100%", minWidth: "220px" }}>
                  <label className="muted">Website</label>
                  <input className="form-input" value={company.website} onChange={(e) => update("website", e.target.value)} />
                </div>
              </div>
            </div>

            <div className="auth-card admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.3rem", padding: "0.5rem" }}>
              <strong>Contact</strong>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
                <div style={{ flex: "1 1 100%", minWidth: "200px" }}>
                  <label className="muted">Phone</label>
                  <input className="form-input" value={company.phone} onChange={(e) => update("phone", e.target.value)} />
                </div>
                <div style={{ flex: "1 1 100%", minWidth: "200px" }}>
                  <label className="muted">Email</label>
                  <input className="form-input" value={company.email} onChange={(e) => update("email", e.target.value)} />
                </div>
              </div>
            </div>

            <div className="auth-card admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.3rem", padding: "0.5rem", alignItems: "center" }}>
              <strong>Address</strong>
              <div
                style={{
                  display: "grid",
                  gap: "0.3rem",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  alignItems: "start",
                  justifyItems: "center",
                  width: "100%",
                  maxWidth: "640px",
                  margin: "0 auto",
                }}
              >
                <div style={{ gridColumn: "1 / -1" }}>
                  <label className="muted">Address</label>
                  <input
                    className="form-input"
                    name="company-address"
                    value={company.address}
                    onChange={(e) => update("address", e.target.value)}
                    autoComplete="section-company address-line1"
                  />
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label className="muted">(optional)</label>
                  <input
                    className="form-input"
                    value={company.address2 || ""}
                    onChange={(e) => update("address2", e.target.value)}
                    name="company-address2"
                    placeholder="Suite, unit, floor"
                    aria-label="Address line 2"
                    autoComplete="section-company address-line2"
                  />
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label className="muted">City</label>
                  <input
                    className="form-input"
                    name="company-city"
                    value={company.city}
                    onChange={(e) => update("city", e.target.value)}
                    autoComplete="section-company address-level2"
                  />
                </div>
                <div style={{ gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <label className="muted" style={{ flex: "0 0 auto" }}>
                    State
                  </label>
                  <input
                    className="form-input"
                    name="company-state"
                    value={company.state}
                    onChange={(e) => update("state", e.target.value)}
                    style={{ flex: "0 0 60px", minWidth: "50px", maxWidth: "70px" }}
                    autoComplete="section-company address-level1"
                  />
                </div>
                <div style={{ gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <label className="muted" style={{ flex: "0 0 auto" }}>
                    ZIP
                  </label>
                  <input
                    className="form-input"
                    name="company-zip"
                    value={company.zip}
                    onChange={(e) => update("zip", e.target.value)}
                    style={{ flex: "0 0 70px", minWidth: "60px", maxWidth: "90px" }}
                    autoComplete="section-company postal-code"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.45rem" }}>
          <button type="button" className="btn" style={{ minWidth: "110px" }} onClick={loadSettings} disabled={loading || saving}>
            Cancel
          </button>
          <button
            type="button"
            className="btn auth-submit"
            style={{ minWidth: "130px", opacity: saving ? 0.8 : 1 }}
            onClick={handleSave}
            disabled={saving || loading}
            aria-busy={saving}
          >
            {saving ? "Saving..." : "Save Company Info"}
          </button>
        </div>
      </div>
      {toast && (
        <div
          style={{
            position: "fixed",
            top: "14px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(7, 17, 38, 0.92)",
            color: "#fff",
            border: "1px solid rgba(255, 255, 255, 0.22)",
            padding: "0.55rem 0.9rem",
            borderRadius: "10px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
            zIndex: 20,
            minWidth: "240px",
            textAlign: "center",
            fontWeight: 700,
          }}
          role="status"
        >
          {toast}
        </div>
      )}
      </div>
    </AdminLayout>
  );
}


