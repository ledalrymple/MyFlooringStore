import { useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { getSetting, saveSetting } from "../services/settingsService";

const QUOTE_STATUS_OPTIONS = ["draft", "sent", "accepted", "rejected", "expired"];
const ORDER_STATUS_OPTIONS = ["pending", "processing", "completed", "cancelled"];

export default function OrdersQuotesSettings({
  embedded = false,
  defaultWastePercent = "",
  onDefaultWastePercentChange,
  onSaveDefaultWastePercent,
}) {
  const navigate = useNavigate();
  const defaults = {
    orderPrefix: "",
    quotePrefix: "",
    defaultOrderStatus: "pending",
    defaultQuoteStatus: "draft",
    autoNumberOrders: true,
    autoNumberQuotes: true,
    allowPrint: true,
    allowEmail: true,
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
      const res = await getSetting("ordersQuotes");
      if (res?.data) {
        const nextSettings = { ...defaults, ...res.data };
        if ((nextSettings.quotePrefix || "").trim() === "Q-") {
          nextSettings.quotePrefix = "";
        }
        if ((nextSettings.orderPrefix || "").trim() === "O-") {
          nextSettings.orderPrefix = "";
        }
        setSettings(nextSettings);
        setUpdatedAt(res?.updatedAt || null);
        setUpdatedBy(res?.updatedBy || null);
        setMessage("");
      }
    } catch (err) {
      console.error("Failed to load order/quote settings", err);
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
      if (hasWasteControls) {
        await onSaveDefaultWastePercent();
      }
      const payload = {
        ...settings,
        quotePrefix: (settings.quotePrefix || "").trim() || "Q-",
        orderPrefix: (settings.orderPrefix || "").trim() || "O-",
      };
      const result = await saveSetting("ordersQuotes", payload);
      setUpdatedAt(result?.updatedAt || new Date().toISOString());
      setUpdatedBy(result?.updatedBy || updatedBy);
      setMessage("Settings saved.");
      setToast("Settings saved.");
    } catch (err) {
      console.error("Failed to save order/quote settings", err);
      setMessage(err?.message || "Save failed. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const quotePreviewNumber = useMemo(
    () => `${settings.quotePrefix || "Q-"}1001`,
    [settings.quotePrefix]
  );
  const isErrorMessage = /fail|could not|unable/i.test(message || "");
  const containerClass = embedded
    ? "orders-quotes-settings orders-quotes-settings--embedded"
    : "panel panel--full-width orders-quotes-settings";
  const hasWasteControls =
    typeof onDefaultWastePercentChange === "function" &&
    typeof onSaveDefaultWastePercent === "function";

  return (
    <div className={containerClass}>
      {!embedded && (
        <div className="admin-toolbar orders-quotes-settings-toolbar">
          <div className="admin-toolbar__left orders-quotes-settings-toolbar-left">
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
            <div className="orders-quotes-settings-title">
              <h3 style={{ margin: 0 }}>Orders & Quotes Settings</h3>
              <span className="muted">
                Configure numbering, defaults, and sharing options.
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="orders-quotes-settings-shell">
        {(message || updatedAt) && (
          <div className="muted orders-quotes-settings-meta">
            <span
              className={
                isErrorMessage
                  ? "orders-quotes-settings-meta-error"
                  : "orders-quotes-settings-meta-ok"
              }
            >
              {message}
            </span>
            {updatedAt && (
              <span className="orders-quotes-settings-meta-time">
                Last updated: {new Date(updatedAt).toLocaleString()}
                {updatedBy ? ` by ${updatedBy}` : ""}
              </span>
            )}
          </div>
        )}

        {loading && <p className="muted orders-quotes-settings-loading">Loading settings...</p>}

        <div className="theme-toolbar-grid orders-quotes-settings-grid">
          <div className="theme-toolbar-row orders-quotes-settings-row">
            <span className="theme-toolbar-title orders-quotes-settings-title-text">
              Numbering
            </span>
            <label className="theme-toolbar-toggle orders-quotes-settings-check">
              <input
                type="checkbox"
                checked={settings.autoNumberQuotes}
                onChange={(e) => update("autoNumberQuotes", e.target.checked)}
              />
              <span>Automatically assign quote numbers</span>
            </label>
            <label className="theme-toolbar-toggle orders-quotes-settings-check">
              <input
                type="checkbox"
                checked={settings.autoNumberOrders}
                onChange={(e) => update("autoNumberOrders", e.target.checked)}
              />
              <span>Automatically assign order numbers</span>
            </label>
            <div className="orders-quotes-settings-field-wrap orders-quotes-settings-field-wrap--inline">
              <label className="owner-field-label">Quote prefix</label>
              <input
                className="form-input owner-field-input"
                value={settings.quotePrefix}
                onChange={(e) => update("quotePrefix", e.target.value)}
                placeholder="Example: Q-1001"
              />
            </div>
            <div className="orders-quotes-settings-field-wrap orders-quotes-settings-field-wrap--inline">
              <label className="owner-field-label">Order prefix</label>
              <input
                className="form-input owner-field-input"
                value={settings.orderPrefix}
                onChange={(e) => update("orderPrefix", e.target.value)}
                placeholder="Example: O-1001"
              />
            </div>
          </div>

          <div className="theme-toolbar-row orders-quotes-settings-row">
            <span className="theme-toolbar-title orders-quotes-settings-title-text">
              Default statuses
            </span>
            <div className="orders-quotes-settings-field-wrap">
              <label className="owner-field-label">Default quote status</label>
              <select
                className="form-input owner-field-input"
                value={settings.defaultQuoteStatus}
                onChange={(e) => update("defaultQuoteStatus", e.target.value)}
              >
                {QUOTE_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
            <div className="orders-quotes-settings-field-wrap">
              <label className="owner-field-label">Default order status</label>
              <select
                className="form-input owner-field-input"
                value={settings.defaultOrderStatus}
                onChange={(e) => update("defaultOrderStatus", e.target.value)}
              >
                {ORDER_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="theme-toolbar-row orders-quotes-settings-row">
            <span className="theme-toolbar-title orders-quotes-settings-title-text">
              Automation & sharing
            </span>
            <label className="theme-toolbar-toggle orders-quotes-settings-check">
              <input
                type="checkbox"
                checked={settings.allowPrint}
                onChange={(e) => update("allowPrint", e.target.checked)}
              />
              <span>Allow print and export</span>
            </label>
            <label className="theme-toolbar-toggle orders-quotes-settings-check">
              <input
                type="checkbox"
                checked={settings.allowEmail}
                onChange={(e) => update("allowEmail", e.target.checked)}
              />
              <span>Allow email sending</span>
            </label>
            {hasWasteControls && (
              <div className="orders-quotes-settings-waste">
                <label className="owner-field-label">Default waste %</label>
                <div className="orders-quotes-settings-waste-row">
                  <input
                    className="form-input owner-field-input orders-quotes-settings-waste-input"
                    placeholder="10"
                    type="number"
                    value={defaultWastePercent}
                    onChange={(e) => onDefaultWastePercentChange(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="orders-quotes-settings-actions">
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
        <div className="orders-quotes-settings-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
