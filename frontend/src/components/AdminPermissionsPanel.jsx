import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardToolbar from "./DashboardToolbar";
import PopupHeaderEditorToggle from "../pageEditor/components/PopupHeaderEditorToggle";
import { PAGE_IDS } from "../pageEditor/pageIds";
import api from "../utils/api";
import "../styles/index.css";

const SORT_KEYS = [
  { value: "key", label: "Key" },
  { value: "createdAt", label: "Created" },
];

const SORT_ORDERS = [
  { value: "asc", label: "Ascending" },
  { value: "desc", label: "Descending" },
];

const EMPTY_FORM = {
  key: "",
  description: "",
};

const formatDate = (value) => {
  if (!value) return "Not available";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
};

export default function AdminPermissionsPanel({ isElevated }) {
  const navigate = useNavigate();
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("key");
  const [sortOrder, setSortOrder] = useState("asc");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [viewPermission, setViewPermission] = useState(null);
  const keyInputRef = useRef(null);

  const loadPermissions = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/admin/permissions");
      setPermissions(res.data || []);
    } catch (err) {
      setError(err?.message || "Unable to load permissions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPermissions();
  }, []);

  useEffect(() => {
    if (showForm && keyInputRef.current) {
      requestAnimationFrame(() => keyInputRef.current?.focus());
    }
  }, [showForm]);

  const closeForm = () => {
    setShowForm(false);
    setForm(EMPTY_FORM);
  };

  const handleFormSubmit = async (event) => {
    event.preventDefault();
    const cleanKey = (form.key || "").trim();
    if (!cleanKey) {
      setError("Permission key is required.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await api.post("/api/admin/permissions", {
        key: cleanKey,
        description: (form.description || "").trim(),
      });
      setMessage("Permission saved.");
      closeForm();
      await loadPermissions();
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          "Failed to save permission."
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredPermissions = useMemo(() => {
    const needle = (search || "").trim().toLowerCase();
    if (!needle) return permissions;
    return permissions.filter((permission) => {
      const haystack = [
        permission.key,
        permission.description,
      ]
        .filter(Boolean)
        .map((value) => value.toLowerCase());
      return haystack.some((value) => value.includes(needle));
    });
  }, [permissions, search]);

  const sortedPermissions = useMemo(() => {
    const list = [...filteredPermissions];
    list.sort((a, b) => {
      const aValue =
        sortKey === "createdAt"
          ? new Date(a.createdAt || 0).getTime()
          : (a.key || "").toLowerCase();
      const bValue =
        sortKey === "createdAt"
          ? new Date(b.createdAt || 0).getTime()
          : (b.key || "").toLowerCase();
      if (aValue === bValue) return 0;
      const comparison =
        sortKey === "createdAt"
          ? aValue - bValue
          : aValue.localeCompare(bValue);
      return sortOrder === "asc" ? comparison : -comparison;
    });
    return list;
  }, [filteredPermissions, sortKey, sortOrder]);

  const handleCopyKey = async (value) => {
    if (!value) return;
    try {
      await navigator.clipboard?.writeText?.(value);
      setMessage("Permission key copied.");
    } catch {
      setMessage("Permission key copied (manual).");
    }
  };

  if (!isElevated) {
    return (
      <div className="panel">
        <h3>Access Required</h3>
        <p style={{ margin: 0 }}>
          Owner access is required to manage permissions.
        </p>
      </div>
    );
  }

  return (
    <div
      className="panel panel--full-width"
      style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}
    >
      <DashboardToolbar
        controls={
          <>
            <button
              type="button"
              className="btn admin-back-btn admin-cta--small toolbar-action"
              onClick={() => navigate(-1)}
              title="Back"
              aria-label="Go back"
            >
              <span aria-hidden="true">↩</span>
              <span>Back</span>
            </button>
            <h3 className="dashboard-toolbar-title" style={{ margin: 0 }}>
              Permissions
            </h3>
            <input
              type="search"
              className="list-filter"
              placeholder="Search permissions"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </>
        }
        actions={
          <>
            <button
              type="button"
              className="btn auth-submit admin-cta admin-cta--small toolbar-action"
              onClick={loadPermissions}
              aria-label="Refresh permissions"
              title="Refresh permissions"
            >
              <span aria-hidden="true">
  <svg
    viewBox="0 0 20 20"
    width="12"
    height="12"
    fill="currentColor"
    style={{ display: "block" }}
  >
    <path d="M10 3a7 7 0 1 1-6.32 4H2.5a.75.75 0 0 1 0-1.5h3.25a.75.75 0 0 1 .75.75V8.5a.75.75 0 0 1-1.5 0V7.5A5.5 5.5 0 1 0 10 4.5a.75.75 0 0 1 0-1.5z" />
  </svg>
</span>
              <span>Refresh</span>
            </button>
            <button
              type="button"
              className="btn auth-submit admin-cta admin-cta--small toolbar-action"
              onClick={() => setShowForm((prev) => !prev)}
              aria-label={showForm ? "Close form" : "Add permission"}
              title={showForm ? "Close" : "Add permission"}
            >
              <span aria-hidden="true">+</span>
              <span>{showForm ? "X" : "Permission"}</span>
            </button>
          </>
        }
      />
      <DashboardToolbar
        className="panel-toolbar-subline"
        controls={
          <>
            <select
              className="list-select"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value)}
            >
              {SORT_KEYS.map((option) => (
                <option key={option.value} value={option.value}>
                  Sort by {option.label}
                </option>
              ))}
            </select>
            <select
              className="list-select"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            >
              {SORT_ORDERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </>
        }
      />

      <div className={`admin-popup ${showForm ? "admin-popup--visible" : "admin-popup--hidden"}`}>
        <div className="admin-popup__panel">
          <div className="admin-popup__header">
            <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
              <h4 style={{ margin: 0 }}>Add Permission</h4>
                <PopupHeaderEditorToggle pageId={PAGE_IDS.PERMISSIONS} />
            </div>
            <button
              type="button"
              className="btn admin-popup__close"
              onClick={() => setShowForm(false)}
              aria-label="Close permission form"
              title="Close"
            >
              <span aria-hidden="true">X</span>
            </button>
          </div>
          <div className="admin-popup__body">
            <form id="permission-form" className="auth-form admin-popup__form" onSubmit={handleFormSubmit}>
              <input
                ref={keyInputRef}
                className="form-input"
                placeholder="Permission key (e.g. inventory:read)"
                value={form.key}
                onChange={(e) => setForm((prev) => ({ ...prev, key: e.target.value }))}
                required
              />
              <input
                className="form-input"
                placeholder="Description"
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
              />
            </form>
          </div>
          <div className="admin-popup__footer">
            <button
              className="btn auth-submit admin-submit-btn popup-action-btn"
              type="submit"
              form="permission-form"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Permission"}
            </button>
          </div>
        </div>
      </div>


      {viewPermission && (
        <div className="admin-popup admin-popup--visible">
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>Permission detail</h4>
                <PopupHeaderEditorToggle pageId={PAGE_IDS.PERMISSIONS} />
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => setViewPermission(null)}
                aria-label="Close permission detail"
                title="Close"
              >
                <span aria-hidden="true">X</span>
              </button>
            </div>
            <div className="admin-popup__body">
              <div className="auth-form admin-popup__form">
                <div className="popup-card__section">
                  <div>
                    <strong>Key</strong>
                    <p className="muted">{viewPermission.key}</p>
                  </div>
                  <div>
                    <strong>Description</strong>
                    <p className="muted">
                      {viewPermission.description || "No description"}
                    </p>
                  </div>
                  <div>
                    <strong>Created</strong>
                    <p className="muted">{formatDate(viewPermission.createdAt)}</p>
                  </div>
                  <div>
                    <strong>Updated</strong>
                    <p className="muted">{formatDate(viewPermission.updatedAt)}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="admin-popup__footer">
              <button
                type="button"
                className="btn auth-submit admin-card__action-btn"
                onClick={() => handleCopyKey(viewPermission.key)}
              >
                Copy key
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setViewPermission(null)}
              >X</button>
            </div>
          </div>
        </div>
      )}

      {error && <p className="form-error">{error}</p>}
      {message && !error && <p className="auth-message">{message}</p>}

      <div className="panel-body panel-body--scroll">
        <div className="table-shell">
          <div className="admin-list">
          {loading && <p className="muted">Loading permissions...</p>}
          {!loading && !sortedPermissions.length && (
            <p className="muted">No permissions found.</p>
          )}
          {sortedPermissions.map((permission) => (
            <div key={permission._id || permission.key} className="customer-row">
              <div className="customer-main">
                <span className="customer-name">{permission.key}</span>
                <span className="customer-email">
                  {permission.description || "No description"}
                </span>
              </div>
              <div className="customer-actions">
                <button
                  type="button"
                  className="btn auth-submit action-btn action-btn--small"
                  onClick={() => {
                    setShowForm(false);
                    setViewPermission(permission);
                  }}
                  title="View permission"
                  aria-label={`View ${permission.key}`}
                >
                  View
                </button>
                <button
                  type="button"
                  className="btn auth-submit action-btn action-btn--small"
                  onClick={() => handleCopyKey(permission.key)}
                  title="Copy permission key"
                  aria-label={`Copy ${permission.key}`}
                >
                  Copy
                </button>
              </div>
            </div>
          ))}
          </div>
        </div>
      </div>
    </div>
  );
}

