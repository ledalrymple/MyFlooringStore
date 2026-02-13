import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import { useUser } from "../context/UserContext";
import { buildDashboardSidebarLinks, normalizeRoleEntry } from "../utils/dashboardSidebarLinks";
import * as ownerService from "../services/ownerService";
import { getSetting, saveSetting } from "../services/settingsService";
import CustomerSettings from "./CustomerSettings";
import OrdersQuotesSettings from "./OrdersQuotesSettings";
import PageEditorModal from "../components/admin/PageEditorModal";
import "../styles/dashboard.css";

const DEFAULT_SETTINGS = {
  companyName: "",
  companyEmail: "",
  companyPhone: "",
  companyAddress: "",
  defaultTaxRate: "",
  defaultWastePercent: "",
  enableMeasurementModule: true,
  enablePurchasingModule: true,
  enableCustomerPortal: true,
  enableActionToolbars: true,
  enableSortToolbars: true,
};

const STAFF_SETTINGS_DEFAULTS = {
  allowStaffProfileEdits: true,
  allowStaffAvatarUploads: true,
  allowSchedulerAccess: true,
  allowTodosAccess: true,
  allowOrderEdits: true,
  allowQuoteEdits: true,
  allowInventoryEdits: true,
  requireOwnerApprovalForRoleChanges: true,
};

export default function OwnerControlPanel() {
  const { user, logout } = useUser() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [staffSettings, setStaffSettings] = useState(STAFF_SETTINGS_DEFAULTS);
  const [staffSettingsLoading, setStaffSettingsLoading] = useState(false);
  const [staffSettingsSaving, setStaffSettingsSaving] = useState(false);
  const [staffSettingsMessage, setStaffSettingsMessage] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [showPageEditor, setShowPageEditor] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [activeTab, setActiveTab] = useState("company");

  const name = user?.name || user?.email || "User";
  const email = user?.email || "";
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const lowerRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const isOwner = lowerRoles.includes("owner");

  const SidebarComponent = () => (
    <Sidebar
      name={name}
      email={email}
      roleLabel={roles.join(", ") || "user"}
      links={buildDashboardSidebarLinks(path, lowerRoles)}
      onNavigate={(href) => navigate(href)}
      onLogout={() => logout()?.finally(() => navigate("/"))}
    />
  );

  useEffect(() => {
    if (!isOwner) return;
    let cancelled = false;
    const load = async () => {
      setStaffSettingsLoading(true);
      setError("");
      try {
        const [ownerSettings, staffSettingDoc] = await Promise.all([
          ownerService.fetchOwnerSettings(),
          getSetting("staff"),
        ]);
        if (cancelled) return;
        setSettings({
          companyName: ownerSettings.companyName || "",
          companyEmail: ownerSettings.companyEmail || "",
          companyPhone: ownerSettings.companyPhone || "",
          companyAddress: ownerSettings.companyAddress || "",
          defaultTaxRate: ownerSettings.defaultTaxRate ?? "",
          defaultWastePercent: ownerSettings.defaultWastePercent ?? "",
          enableMeasurementModule: ownerSettings.enableMeasurementModule ?? true,
          enablePurchasingModule: ownerSettings.enablePurchasingModule ?? true,
          enableCustomerPortal: ownerSettings.enableCustomerPortal ?? true,
          enableActionToolbars: ownerSettings.enableActionToolbars ?? true,
          enableSortToolbars: ownerSettings.enableSortToolbars ?? true,
        });
        setStaffSettings({
          ...STAFF_SETTINGS_DEFAULTS,
          ...(staffSettingDoc?.data || {}),
        });
        setStaffSettingsMessage("");
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Unable to load owner control data.");
        }
      } finally {
        if (!cancelled) {
          setStaffSettingsLoading(false);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [isOwner]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const requestedTab = params.get("tab");
    if (["company", "staff", "customers", "sales", "pageEditor"].includes(requestedTab)) {
      setActiveTab(requestedTab);
    }
  }, [location.search]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    const params = new URLSearchParams(location.search);
    params.set("tab", tabId);
    navigate(`${location.pathname}?${params.toString()}`, { replace: true });
  };

  const handleSettingsSubmit = async (event) => {
    event.preventDefault();
    setSavingSettings(true);
    setMessage("");
    setError("");
    try {
      await ownerService.updateOwnerSettings({
        ...settings,
        defaultTaxRate: settings.defaultTaxRate,
        defaultWastePercent: settings.defaultWastePercent,
      });
      setMessage("Settings saved.");
    } catch (err) {
      setError(err?.message || "Failed to save settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const updateStaffSetting = (key, value) =>
    setStaffSettings((prev) => ({
      ...prev,
      [key]: value,
    }));

  const handleSaveStaffSettings = async () => {
    setStaffSettingsSaving(true);
    setStaffSettingsMessage("");
    setError("");
    try {
      await saveSetting("staff", staffSettings);
      setStaffSettingsMessage("Settings saved.");
    } catch (err) {
      setError(err?.message || "Failed to save staff settings.");
    } finally {
      setStaffSettingsSaving(false);
    }
  };

  const saveDefaultWastePercent = async () => {
    try {
      await ownerService.updateOwnerSettings({
        defaultWastePercent: settings.defaultWastePercent,
      });
    } catch (err) {
      setError(err?.message || "Failed to save sales defaults.");
      throw err;
    }
  };

  if (!isOwner) {
    return (
      <>
        <div className="page-shell">
          <div className="page-stack">
            <div className="panel panel--full-width">
              <h3>Owner Access Required</h3>
              <p style={{ margin: 0 }}>Only owners can access this control panel.</p>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
          <div className="dashboard-header">
            <h1>Owner Control Panel</h1>
            <p className="muted">Manage business defaults and administrative settings.</p>
          </div>
          {error && <p className="form-error">{error}</p>}
          {message && <p className="auth-message">{message}</p>}
          <section className="dashboard-grid page-grid--single">
            <div className="panel panel--full-width owner-tab-panel">
              <div className="owner-tabs">
              {[
                { id: "company", label: "Company Details" },
                { id: "staff", label: "Staff" },
                { id: "customers", label: "Customers" },
                { id: "sales", label: "Sales" },
                { id: "pageEditor", label: "Page Editor" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`owner-tab ${activeTab === tab.id ? "is-active" : ""}`}
                  onClick={() => handleTabChange(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
              {activeTab === "company" && (
                <div className="owner-tab-content owner-tab-content--company">
                  <div className="settings-panel-scroll">
                    <form
                      className="auth-form owner-company-form"
                      onSubmit={handleSettingsSubmit}
                    >
                      <div className="owner-company-grid">
                        <label className="owner-field">
                          <span className="owner-field-label">Company name</span>
                          <input
                            className="form-input owner-field-input"
                            placeholder="734 Floors"
                            value={settings.companyName}
                            onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                          />
                        </label>
                        <label className="owner-field">
                          <span className="owner-field-label">Company email</span>
                          <input
                            className="form-input owner-field-input"
                            placeholder="info@734floors.com"
                            value={settings.companyEmail}
                            onChange={(e) => setSettings({ ...settings, companyEmail: e.target.value })}
                          />
                        </label>
                        <label className="owner-field">
                          <span className="owner-field-label">Company phone</span>
                          <input
                            className="form-input owner-field-input"
                            placeholder="(734) 555-0100"
                            value={settings.companyPhone}
                            onChange={(e) => setSettings({ ...settings, companyPhone: e.target.value })}
                          />
                        </label>
                        <label className="owner-field owner-field--address">
                          <span className="owner-field-label">Company address</span>
                          <input
                            className="form-input owner-field-input"
                            placeholder="123 Main St, Ann Arbor, MI"
                            value={settings.companyAddress}
                            onChange={(e) => setSettings({ ...settings, companyAddress: e.target.value })}
                          />
                        </label>
                        <label className="owner-field owner-field--tax">
                          <span className="owner-field-label">Default tax rate</span>
                          <input
                            className="form-input owner-field-input"
                            placeholder="0"
                            type="number"
                            value={settings.defaultTaxRate}
                            onChange={(e) => setSettings({ ...settings, defaultTaxRate: e.target.value })}
                          />
                        </label>
                      </div>
                      <button
                        type="submit"
                        className="btn auth-submit admin-cta admin-cta--small owner-company-save"
                        disabled={savingSettings}
                      >
                        {savingSettings ? "Saving..." : "Save Settings"}
                      </button>
                    </form>
                  </div>
                </div>
              )}
              {activeTab === "staff" && (
                <div className="owner-tab-content owner-tab-content--staff">
                  <div className="owner-staff-settings">
                    {staffSettingsMessage && (
                      <p className="muted owner-staff-settings-meta">{staffSettingsMessage}</p>
                    )}
                    {staffSettingsLoading ? (
                      <p className="muted">Loading staff settings...</p>
                    ) : (
                      <div className="theme-toolbar-grid owner-staff-settings-grid">
                        <div className="theme-toolbar-row owner-staff-settings-row">
                          <span className="theme-toolbar-title">Account Preferences</span>
                          <label className="theme-toolbar-toggle">
                            <input
                              type="checkbox"
                              checked={Boolean(staffSettings.allowStaffProfileEdits)}
                              onChange={(e) =>
                                updateStaffSetting("allowStaffProfileEdits", e.target.checked)
                              }
                            />
                            <span>Allow staff profile edits</span>
                          </label>
                          <label className="theme-toolbar-toggle">
                            <input
                              type="checkbox"
                              checked={Boolean(staffSettings.allowStaffAvatarUploads)}
                              onChange={(e) =>
                                updateStaffSetting("allowStaffAvatarUploads", e.target.checked)
                              }
                            />
                            <span>Allow staff avatar uploads</span>
                          </label>
                          <label className="theme-toolbar-toggle">
                            <input
                              type="checkbox"
                              checked={Boolean(staffSettings.requireOwnerApprovalForRoleChanges)}
                              onChange={(e) =>
                                updateStaffSetting(
                                  "requireOwnerApprovalForRoleChanges",
                                  e.target.checked
                                )
                              }
                            />
                            <span>Require owner approval for role changes</span>
                          </label>
                        </div>
                        <div className="theme-toolbar-row owner-staff-settings-row">
                          <span className="theme-toolbar-title">Module Access</span>
                          <label className="theme-toolbar-toggle">
                            <input
                              type="checkbox"
                              checked={Boolean(staffSettings.allowSchedulerAccess)}
                              onChange={(e) =>
                                updateStaffSetting("allowSchedulerAccess", e.target.checked)
                              }
                            />
                            <span>Allow scheduler access</span>
                          </label>
                          <label className="theme-toolbar-toggle">
                            <input
                              type="checkbox"
                              checked={Boolean(staffSettings.allowTodosAccess)}
                              onChange={(e) =>
                                updateStaffSetting("allowTodosAccess", e.target.checked)
                              }
                            />
                            <span>Allow todo access</span>
                          </label>
                          <label className="theme-toolbar-toggle">
                            <input
                              type="checkbox"
                              checked={Boolean(staffSettings.allowInventoryEdits)}
                              onChange={(e) =>
                                updateStaffSetting("allowInventoryEdits", e.target.checked)
                              }
                            />
                            <span>Allow inventory edits</span>
                          </label>
                        </div>
                        <div className="theme-toolbar-row owner-staff-settings-row">
                          <span className="theme-toolbar-title">Sales Permissions</span>
                          <label className="theme-toolbar-toggle">
                            <input
                              type="checkbox"
                              checked={Boolean(staffSettings.allowQuoteEdits)}
                              onChange={(e) =>
                                updateStaffSetting("allowQuoteEdits", e.target.checked)
                              }
                            />
                            <span>Allow quote edits</span>
                          </label>
                          <label className="theme-toolbar-toggle">
                            <input
                              type="checkbox"
                              checked={Boolean(staffSettings.allowOrderEdits)}
                              onChange={(e) =>
                                updateStaffSetting("allowOrderEdits", e.target.checked)
                              }
                            />
                            <span>Allow order edits</span>
                          </label>
                        </div>
                      </div>
                    )}
                    <div className="owner-staff-settings-actions">
                      <button
                        type="button"
                        className="btn auth-submit admin-cta admin-cta--small"
                        onClick={handleSaveStaffSettings}
                        disabled={staffSettingsSaving || staffSettingsLoading}
                      >
                        {staffSettingsSaving ? "Saving..." : "Save Settings"}
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {activeTab === "customers" && (
                <div className="owner-tab-content owner-tab-content--customers">
                  <CustomerSettings embedded />
                </div>
              )}
              {activeTab === "sales" && (
                <div className="owner-tab-content owner-tab-content--sales">
                  <OrdersQuotesSettings
                    embedded
                    defaultWastePercent={settings.defaultWastePercent}
                    onDefaultWastePercentChange={(value) =>
                      setSettings({ ...settings, defaultWastePercent: value })
                    }
                    onSaveDefaultWastePercent={saveDefaultWastePercent}
                  />
                </div>
              )}
              {activeTab === "pageEditor" && (
                <div className="owner-tab-content owner-tab-content--sales">
                  <div className="auth-card admin-card" style={{ display: "grid", gap: "0.65rem", padding: "0.75rem" }}>
                    <h4 style={{ margin: 0 }}>Page Editor</h4>
                    <p className="muted" style={{ margin: 0 }}>
                      Edit page layouts with draggable, resizable elements and breakpoint-specific positioning.
                    </p>
                    <div style={{ display: "flex", justifyContent: "flex-start" }}>
                      <button
                        type="button"
                        className="btn auth-submit admin-cta admin-cta--small"
                        onClick={() => setShowPageEditor(true)}
                      >
                        Open Page Editor
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
      <PageEditorModal
        open={showPageEditor}
        onClose={() => setShowPageEditor(false)}
        defaultPageId="owner-settings"
      />
    </>
  );
}




