import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardToolbar from "./DashboardToolbar";
import PopupHeaderEditorToggle from "../pageEditor/components/PopupHeaderEditorToggle";
import { PAGE_IDS } from "../pageEditor/pageIds";
import api from "../utils/api";
import "../styles/index.css";

const SORT_FIELDS = [
  { value: "name", label: "Name" },
  { value: "createdAt", label: "Created" },
];

const SORT_ORDERS = [
  { value: "asc", label: "Ascending" },
  { value: "desc", label: "Descending" },
];

export default function AdminRolesPanel({ isElevated }) {
  const navigate = useNavigate();
  const [roles, setRoles] = useState([]);
  const [perms, setPerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [roleForm, setRoleForm] = useState({ name: "", description: "" });
  const [roleFormPerms, setRoleFormPerms] = useState([]);
  const [baselinePerms, setBaselinePerms] = useState([]);
  const [savingRole, setSavingRole] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [sortField, setSortField] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");
  const addRoleNameRef = useRef(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [rRes, pRes] = await Promise.all([api.get("/api/admin/roles"), api.get("/api/admin/permissions")]);
      setRoles(rRes.data || []);
      setPerms(pRes.data || []);
    } catch {
      setError("Unable to load roles/permissions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const deleteRole = async (name, id) => {
    if (!window.confirm(`Delete role ${name}? This cannot be undone.`)) return;
    setError("");
    setMessage("");
    try {
      const ident = id || name;
      await api.delete(`/api/admin/roles/${encodeURIComponent(ident)}`);
      setRoles((prev) => prev.filter((r) => r._id !== id && r.name !== name));
      setMessage("Role deleted.");
    } catch (err) {
      const msg = err?.response?.data?.error || "Failed to delete role.";
      setError(msg);
      await load();
    }
  };

  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
    setEditingId(null);
    setRoleForm({ name: "", description: "" });
    setRoleFormPerms([]);
    setBaselinePerms([]);
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    setSavingRole(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        name: roleForm.name.trim(),
        description: roleForm.description.trim(),
      };
      const selectedPerms = roleFormPerms || [];
      if (editing) {
        const ident = editingId || editing;
        await api.patch(`/api/admin/roles/${encodeURIComponent(ident)}`, payload);
        const base = new Set(baselinePerms || []);
        const sel = new Set(selectedPerms || []);
        const add = [...sel].filter((p) => !base.has(p));
        const remove = [...base].filter((p) => !sel.has(p));
        if (add.length || remove.length) {
          await api.patch(`/api/admin/roles/${encodeURIComponent(ident)}/permissions`, { add, remove });
        }
        setMessage("Role updated.");
      } else {
        await api.post("/api/admin/roles", { ...payload, permissions: selectedPerms });
        setMessage("Role created.");
      }
      closeForm();
      await load();
    } catch {
      setError(editing ? "Failed to update role." : "Failed to create role.");
    } finally {
      setSavingRole(false);
    }
  };

  const startEdit = (role) => {
    if ((role.name || "").toLowerCase() === "owner") return;
    setEditing(role.name);
    setEditingId(role._id || null);
    setRoleForm({ name: role.name, description: role.description || "" });
    setRoleFormPerms(role.permissions || []);
    setBaselinePerms(role.permissions || []);
    setShowForm(true);
  };

  useEffect(() => {
    if (showForm && addRoleNameRef.current) {
      requestAnimationFrame(() => addRoleNameRef.current?.focus());
    }
  }, [showForm]);

  const rank = (r) => {
    const n = (r?.name || "").toLowerCase();
    if (n === "owner") return 0;
    if (n === "admin") return 1;
    return 2;
  };

  const filteredRoles = useMemo(() => {
    const term = (search || "").trim().toLowerCase();
    return roles.filter((role) => {
      const n = (role.name || "").toLowerCase();
      if (filterType === "core" && !["owner", "admin"].includes(n)) return false;
      if (filterType === "custom" && ["owner", "admin"].includes(n)) return false;
      if (!term) return true;
      const haystack = [
        role.name,
        role.description,
        ...(role.permissions || []),
      ]
        .filter(Boolean)
        .map((value) => value.toString().toLowerCase());
      return haystack.some((value) => value.includes(term));
    });
  }, [roles, search, filterType]);

  const sortedRoles = useMemo(() => {
    return [...filteredRoles].sort((a, b) => {
      const r = rank(a) - rank(b);
      if (r !== 0) return r;
      const getValue = (role) => {
        if (sortField === "createdAt") {
          return new Date(role.createdAt || 0).getTime();
        }
        return (role.name || "").toLowerCase();
      };
      const aValue = getValue(a);
      const bValue = getValue(b);
      const comparison =
        typeof aValue === "number" && typeof bValue === "number"
          ? aValue - bValue
          : (aValue || "").localeCompare(bValue || "");
      return sortOrder === "asc" ? comparison : -comparison;
    });
  }, [filteredRoles, sortField, sortOrder]);

  if (!isElevated) {
    return (
      <div className="panel">
        <h3>Access Required</h3>
        <p style={{ margin: 0 }}>Owner or admin role is required to manage roles.</p>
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
              Roles
            </h3>
            <input
              type="search"
              className="list-filter"
              placeholder="Search roles or permissions"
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
              onClick={load}
              aria-label="Refresh roles"
              title="Refresh roles"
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
              onClick={() => {
                if (showForm) {
                  closeForm();
                } else {
                  setEditing(null);
                  setEditingId(null);
                  setRoleForm({ name: "", description: "" });
                  setRoleFormPerms([]);
                  setBaselinePerms([]);
                  setShowForm(true);
                }
              }}
              aria-label={showForm ? "Close role form" : "Add role"}
              title={showForm ? "Close form" : "Add role"}
            >
              <span aria-hidden="true">+</span>
              <span>{showForm ? "X" : "Role"}</span>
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
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="all">All roles</option>
              <option value="core">Core (owner/admin)</option>
              <option value="custom">Custom only</option>
            </select>
            <select
              className="list-select"
              value={sortField}
              onChange={(e) => setSortField(e.target.value)}
            >
              {SORT_FIELDS.map((option) => (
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
              <h4 style={{ margin: 0 }}>{editingRole ? "Edit Role" : "Add Role"}</h4>
              <PopupHeaderEditorToggle pageId={PAGE_IDS.ROLES} />
            </div>
            <button
              type="button"
              className="btn admin-popup__close"
              onClick={() => setShowForm(false)}
              aria-label="Close add role"
              title="Close"
            >
              <span aria-hidden="true">X</span>
            </button>
          </div>
          <div className="admin-popup__body">
            <form id="role-form" className="auth-form admin-popup__form" onSubmit={handleSaveRole}>
              <input
                type="text"
                className="form-input"
                placeholder="Role name"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <textarea
                className="form-input"
                placeholder="Description"
                rows={3}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              />
              <div className="admin-checkbox-grid">
                {permissions.map((permission) => (
                  <label key={permission._id || permission.key}>
                    <input
                      type="checkbox"
                      checked={(form.permissions || []).includes(permission.key)}
                      onChange={(e) => handlePermissionToggle(permission.key, e.target.checked)}
                    />
                    <span>{permission.key}</span>
                  </label>
                ))}
              </div>
            </form>
          </div>
          <div className="admin-popup__footer">
            <button
              className="btn auth-submit admin-submit-btn popup-action-btn"
              type="submit"
              form="role-form"
              disabled={saving}
            >
              {saving ? "Saving..." : editingRole ? "Update Role" : "Save Role"}
            </button>
          </div>
        </div>
      </div>

      <div className="panel-body panel-body--scroll">
        <div className="table-shell">
          <div className="admin-list">
          {!sortedRoles.length && !loading && <p className="muted">No roles found.</p>}
          {sortedRoles.map((role) => (
            <div key={role._id || role.name} className="customer-row">
              <div className="customer-main">
                <span className="customer-name">{role.name}</span>
                <div className="inventory-row-meta">
                  <span className="customer-email">
                    {role.description || "No description"}
                  </span>
                  {(role.permissions || []).length ? (
                    <span className="tag-chip" style={{ borderColor: "rgba(0, 196, 255, 0.35)" }}>
                      {(role.permissions || []).length} perms
                    </span>
                  ) : (
                    <span className="tag-chip" style={{ borderColor: "rgba(156, 163, 175, 0.4)" }}>
                      No perms
                    </span>
                  )}
                </div>
              </div>
              <div className="customer-actions">
                {(role.name || "").toLowerCase() !== "owner" && (
                  <button
                    type="button"
                    className="btn auth-submit action-btn action-btn--small"
                    onClick={() => startEdit(role)}
                    title="Edit role"
                    aria-label={`Edit ${role.name}`}
                  >
                    <span aria-hidden="true">✏️</span>
                    <span>Edit</span>
                  </button>
                )}
                {!["owner", "admin"].includes((role.name || "").toLowerCase()) && (
                  <button
                    type="button"
                    className="btn auth-submit action-btn action-btn--danger action-btn--small"
                    onClick={() => deleteRole(role.name, role._id)}
                    title="Delete role"
                    aria-label={`Delete ${role.name}`}
                  >
                    <span aria-hidden="true">🗑️</span>
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>
          ))}
          </div>
        </div>
      </div>
    </div>
  );
}
