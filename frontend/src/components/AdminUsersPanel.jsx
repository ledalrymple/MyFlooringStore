import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardToolbar from "./DashboardToolbar";
import PopupHeaderEditorToggle from "../pageEditor/components/PopupHeaderEditorToggle";
import { PAGE_IDS } from "../pageEditor/pageIds";
import api from "../utils/api";
import "../styles/index.css";

const USER_SORT_OPTIONS = [
  { value: "name", label: "Name" },
  { value: "email", label: "Email" },
];

export default function AdminUsersPanel({ isElevated }) {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ name: "", email: "", roles: [] });
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingEmail, setEditingEmail] = useState(null);
  const [baselineRoles, setBaselineRoles] = useState([]);
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState("all");
  const [sortKey, setSortKey] = useState("name");
  const addUserNameRef = useRef(null);

  const roleOptions = useMemo(() => roles.map((r) => r.name), [roles]);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [uRes, rRes] = await Promise.all([api.get("/api/admin/users"), api.get("/api/admin/roles")]);
      setUsers(uRes.data || []);
      setRoles(rRes.data || []);
    } catch {
      setError("Unable to load users/roles.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const closeForm = () => {
    setShowForm(false);
    setEditingEmail(null);
    setBaselineRoles([]);
    setForm({ name: "", email: "", roles: [] });
  };

  const handleRoleCheck = (role, checked) => {
    setForm((prev) => {
      const next = new Set(prev.roles || []);
      if (checked) next.add(role);
      else next.delete(role);
      return { ...prev, roles: Array.from(next) };
    });
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const email = form.email.trim().toLowerCase();
      const name = form.name.trim();
      if (editingEmail) {
        const base = new Set(baselineRoles || []);
        const sel = new Set(form.roles || []);
        const add = [...sel].filter((r) => !base.has(r));
        const remove = [...base].filter((r) => !sel.has(r));
        if (add.length || remove.length) {
          await api.patch(`/api/admin/users/${encodeURIComponent(editingEmail)}/roles`, { add, remove });
        }
        setMessage("User updated.");
      } else {
        await api.post("/api/admin/users", { name, email, roles: form.roles });
        setMessage("User saved.");
      }
      closeForm();
      await load();
    } catch {
      setError("Failed to save user.");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (user) => {
    setEditingEmail(user.email);
    setForm({
      name: user.name || "",
      email: user.email || "",
      roles: user.roles || [],
    });
    setBaselineRoles(user.roles || []);
    setShowForm(true);
  };

  const deleteUser = async (email) => {
    if (!window.confirm(`Delete user ${email}? This cannot be undone.`)) return;
    setError("");
    setMessage("");
    try {
      await api.delete(`/api/admin/users/${encodeURIComponent(email)}`);
      setUsers((prev) => prev.filter((u) => u.email !== email));
      setMessage("User deleted.");
    } catch {
      setError("Failed to delete user.");
      await load();
    }
  };

  useEffect(() => {
    if (showForm && addUserNameRef.current) {
      requestAnimationFrame(() => addUserNameRef.current?.focus());
    }
  }, [showForm]);

  const filteredUsers = users.filter((u) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    const nameMatch = (u.name || "").toLowerCase().includes(term);
    const emailMatch = (u.email || "").toLowerCase().includes(term);
    const roleMatch = (u.roles || []).some((r) => (r || "").toLowerCase().includes(term));
    return nameMatch || emailMatch || roleMatch;
  });

  const roleFilteredUsers = filteredUsers.filter((u) => {
    if (filterRole === "all") return true;
    return (u.roles || []).map((r) => (r || "").toLowerCase()).includes(filterRole.toLowerCase());
  });

  const sortedUsers = useMemo(() => {
    const list = [...roleFilteredUsers];
    list.sort((a, b) => {
      const aValue = (sortKey === "email" ? a.email : a.name || "").toLowerCase();
      const bValue = (sortKey === "email" ? b.email : b.name || "").toLowerCase();
      return aValue.localeCompare(bValue);
    });
    return list;
  }, [roleFilteredUsers, sortKey]);

  if (!isElevated) {
    return (
      <div className="panel">
        <h3>Access Required</h3>
        <p style={{ margin: 0 }}>Owner or admin role is required to manage users.</p>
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
            <input
              type="search"
              className="list-filter"
              placeholder="Search users or roles"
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
              onClick={() => {
                if (showForm) {
                  closeForm();
                } else {
                  setEditingEmail(null);
                  setBaselineRoles([]);
                  setForm({ name: "", email: "", roles: [] });
                  setShowForm(true);
                }
              }}
              aria-label={showForm ? "Close user form" : "Add user"}
              title={showForm ? "Close form" : "Add user"}
            >
              <span aria-hidden="true">+</span>
              <span>{showForm ? "X" : "User"}</span>
            </button>
            <button
              type="button"
              className="btn auth-submit admin-cta admin-cta--small toolbar-action"
              onClick={load}
              aria-label="Refresh users"
              title="Refresh users"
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
          </>
        }
      />
      <DashboardToolbar
        className="panel-toolbar-subline"
        controls={
          <>
            <div className="panel-toolbar-subline-group">
              <select className="list-select" value={filterRole} onChange={(e) => setFilterRole(e.target.value)}>
                <option value="all">All roles</option>
                {roleOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="panel-toolbar-subline-group">
              <span className="muted" style={{ fontSize: "0.75rem" }}>
                Sort by
              </span>
              <select className="list-select" value={sortKey} onChange={(e) => setSortKey(e.target.value)}>
                {USER_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    Sort by {option.label}
                  </option>
                ))}
              </select>
            </div>
          </>
        }
      />
      <div className={`admin-popup ${showForm ? "admin-popup--visible" : "admin-popup--hidden"}`}>
        <div className="admin-popup__panel">
          <div className="admin-popup__header">
            <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
              <h4 style={{ margin: 0 }}>{editingEmail ? "Edit User" : "Add User"}</h4>
              <PopupHeaderEditorToggle pageId={PAGE_IDS.USERS} />
            </div>
            <button
              type="button"
              className="btn admin-popup__close"
              onClick={() => setShowForm(false)}
              aria-label="Close add user"
              title="Close"
            >
              <span aria-hidden="true">X</span>
            </button>
          </div>
          <div className="admin-popup__body">
            <form id="admin-user-form" className="auth-form admin-popup__form" onSubmit={handleSaveUser}>
              <input
                type="text"
                className="form-input"
                placeholder="Name"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                ref={addUserNameRef}
              />
              <input
                type="email"
                className="form-input"
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                required
              />
              <div className="admin-checkbox-grid admin-checkbox-grid--compact">
                {roleOptions.map((role) => (
                  <label key={role}>
                    <input type="checkbox" checked={(form.roles || []).includes(role)} onChange={(e) => handleRoleCheck(role, e.target.checked)} />
                    <span>{role}</span>
                  </label>
                ))}
              </div>
            </form>
          </div>
          <div className="admin-popup__footer">
            <button
              className="btn auth-submit admin-submit-btn popup-action-btn"
              type="submit"
              form="admin-user-form"
              disabled={saving}
            >
              {saving ? "Saving..." : editingEmail ? "Update User" : "Save User"}
            </button>
          </div>
        </div>
      </div>
      <div className="panel-body panel-body--scroll">
        {loading && <p className="muted">Loading...</p>}
        {error && <p className="form-error">{error}</p>}
        {message && <p className="auth-message">{message}</p>}

        <div className="table-shell">
          <div className="admin-list">
          {!sortedUsers.length && !loading && <p className="muted">No users found.</p>}
          {sortedUsers.map((u) => (
            <div key={u.email} className="customer-row">
              <div className="customer-main">
                <span className="customer-name" title={u.name || u.email}>
                  {u.name || u.email}
                </span>
                <span className="customer-email" title={u.email}>
                  {u.email}
                </span>
                <div className="inventory-row-meta">
                  {(u.roles || []).map((role) => (
                    <span key={`${u.email}-${role}`}>{role}</span>
                  ))}
                  {!u.roles?.length && <span>No roles</span>}
                </div>
              </div>
              <div className="customer-actions">
                <button
                  type="button"
                  className="btn auth-submit action-btn action-btn--small"
                  onClick={() => startEdit(u)}
                  title="Edit user"
                  aria-label={`Edit ${u.email}`}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn auth-submit action-btn action-btn--danger action-btn--small"
                  onClick={() => deleteUser(u.email)}
                  title="Delete user"
                  aria-label={`Delete ${u.email}`}
                >
                  Delete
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
