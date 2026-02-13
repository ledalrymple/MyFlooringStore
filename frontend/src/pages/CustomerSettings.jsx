import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { getSetting, saveSetting } from "../services/settingsService";

export default function CustomerSettings({ embedded = false }) {
  const navigate = useNavigate();
  const defaults = {
    allowQuickSignup: true,
    requireEmailOnSignup: false,
    allowGuestNotes: true,
    defaultContactMethod: "phone",
    notifyOnNewRequest: true,
    allowSmsUpdates: true,
    allowProfileEdits: true,
    showPhoneOnOrders: true,
  };

  const [settings, setSettings] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [updatedBy, setUpdatedBy] = useState(null);
  const [toast, setToast] = useState("");

  const update = (key, value) => setSettings((prev) => ({ ...prev, [key]: value }));

  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await getSetting("customers");
      if (res?.data) {
        setSettings({ ...defaults, ...res.data });
        setUpdatedAt(res?.updatedAt || null);
        setUpdatedBy(res?.updatedBy || null);
        setMessage("");
      }
    } catch (err) {
      console.error("Failed to load customer settings", err);
      setMessage(err?.message || "Could not load settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleSave = async () => {
    try {
      setSaving(true);
      setMessage("");
      const result = await saveSetting("customers", settings);
      setUpdatedAt(result?.updatedAt || new Date().toISOString());
      setUpdatedBy(result?.updatedBy || updatedBy);
      setMessage("Settings saved.");
      setToast("Settings saved.");
    } catch (err) {
      console.error("Failed to save customer settings", err);
      setMessage(err?.message || "Save failed. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const containerClass = embedded
    ? "customer-settings customer-settings--embedded"
    : "panel panel--full-width customer-settings";
  const isErrorMessage = /fail|could not|unable/i.test(message || "");

  return (
    <div className={containerClass}>
      {!embedded && (
        <div className="admin-toolbar customer-settings-toolbar">
          <div className="admin-toolbar__left customer-settings-toolbar-left">
            <button
              type="button"
              className="btn admin-back-btn admin-cta--small toolbar-action"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              title="Back"
            >
              <span aria-hidden="true">{"\u21A9"}</span>
              <span>Back</span>
            </button>
            <div className="customer-settings-title">
              <h3 style={{ margin: 0 }}>Customer Settings</h3>
              <span className="muted">Configure customer intake defaults and portal options.</span>
            </div>
          </div>
        </div>
      )}

      <div className="customer-settings-shell">
        {(message || updatedAt) && (
          <div className="muted customer-settings-meta">
            <span className={isErrorMessage ? "customer-settings-meta-error" : "customer-settings-meta-ok"}>
              {message}
            </span>
            {updatedAt && (
              <span className="customer-settings-meta-time">
                Last updated: {new Date(updatedAt).toLocaleString()}
                {updatedBy ? ` by ${updatedBy}` : ""}
              </span>
            )}
          </div>
        )}

        {loading && <p className="muted customer-settings-loading">Loading settings...</p>}

        <div className="theme-toolbar-grid customer-settings-grid">
          <div className="theme-toolbar-row customer-settings-row">
            <span className="theme-toolbar-title customer-settings-title-text">Intake & signup</span>
            <label className="theme-toolbar-toggle customer-settings-check">
              <input
                type="checkbox"
                checked={settings.allowQuickSignup}
                onChange={(e) => update("allowQuickSignup", e.target.checked)}
              />
              <span>Allow quick signup (name + phone)</span>
            </label>
            <label className="theme-toolbar-toggle customer-settings-check">
              <input
                type="checkbox"
                checked={settings.requireEmailOnSignup}
                onChange={(e) => update("requireEmailOnSignup", e.target.checked)}
              />
              <span>Require email on signup</span>
            </label>
            <label className="theme-toolbar-toggle customer-settings-check">
              <input
                type="checkbox"
                checked={settings.allowGuestNotes}
                onChange={(e) => update("allowGuestNotes", e.target.checked)}
              />
              <span>Allow customer notes during intake</span>
            </label>
          </div>

          <div className="theme-toolbar-row customer-settings-row">
            <span className="theme-toolbar-title customer-settings-title-text">Communication</span>
            <div className="customer-settings-select-wrap">
              <label className="owner-field-label">Default contact method</label>
              <select
                className="form-input owner-field-input"
                value={settings.defaultContactMethod}
                onChange={(e) => update("defaultContactMethod", e.target.value)}
              >
                <option value="phone">Phone</option>
                <option value="sms">Text message</option>
                <option value="email">Email</option>
              </select>
            </div>
            <label className="theme-toolbar-toggle customer-settings-check">
              <input
                type="checkbox"
                checked={settings.notifyOnNewRequest}
                onChange={(e) => update("notifyOnNewRequest", e.target.checked)}
              />
              <span>Notify staff on new customer request</span>
            </label>
            <label className="theme-toolbar-toggle customer-settings-check">
              <input
                type="checkbox"
                checked={settings.allowSmsUpdates}
                onChange={(e) => update("allowSmsUpdates", e.target.checked)}
              />
              <span>Allow SMS updates to customers</span>
            </label>
          </div>

          <div className="theme-toolbar-row customer-settings-row">
            <span className="theme-toolbar-title customer-settings-title-text">Data & visibility</span>
            <label className="theme-toolbar-toggle customer-settings-check">
              <input
                type="checkbox"
                checked={settings.showPhoneOnOrders}
                onChange={(e) => update("showPhoneOnOrders", e.target.checked)}
              />
              <span>Show phone on orders and quotes</span>
            </label>
            <label className="theme-toolbar-toggle customer-settings-check">
              <input
                type="checkbox"
                checked={settings.allowProfileEdits}
                onChange={(e) => update("allowProfileEdits", e.target.checked)}
              />
              <span>Allow customers to edit their profile</span>
            </label>
          </div>
        </div>

        <div className="customer-settings-actions">
          <button
            type="button"
            className="btn auth-submit admin-cta admin-cta--small"
            onClick={handleSave}
            disabled={saving || loading}
            aria-busy={saving}
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </div>

      {toast && (
        <div className="customer-settings-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
