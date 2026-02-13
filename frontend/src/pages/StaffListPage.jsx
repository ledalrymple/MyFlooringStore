import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardToolbar from "../components/DashboardToolbar";
import PageEditorModal from "../components/admin/PageEditorModal";
import { useUser } from "../context/UserContext";
import * as ownerService from "../services/ownerService";
import "../styles/dashboard.css";

const EMPTY_EMPLOYEE_FORM = {
  name: "",
  email: "",
  password: "",
  roles: "staff",
};

export default function StaffListPage() {
  const navigate = useNavigate();
  const { user } = useUser() || {};
  const currentUserEmail = String(user?.email || "").toLowerCase();

  const [staff, setStaff] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [formState, setFormState] = useState(EMPTY_EMPLOYEE_FORM);
  const [showView, setShowView] = useState(false);
  const [viewUser, setViewUser] = useState(null);
  const [showEdit, setShowEdit] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editState, setEditState] = useState({
    name: "",
    email: "",
    password: "",
    roles: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showPageEditor, setShowPageEditor] = useState(false);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const staffUsers = await ownerService.fetchStaffUsers();
      const safeStaff = Array.isArray(staffUsers) ? staffUsers : [];
      setStaff(safeStaff);
    } catch (err) {
      setError(err?.message || "Unable to load staff list.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const handleRefresh = () => {
    setMessage("");
    loadStaff();
  };

  const openAddForm = () => {
    setError("");
    setMessage("");
    setFormState(EMPTY_EMPLOYEE_FORM);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setFormState(EMPTY_EMPLOYEE_FORM);
  };

  const handleFormInput = (key, value) => {
    setFormState((prev) => ({ ...prev, [key]: value }));
  };

  const openView = (member) => {
    setViewUser(member);
    setShowView(true);
  };

  const closeView = () => {
    setShowView(false);
    setViewUser(null);
  };

  const openEdit = (member) => {
    setEditingUser(member);
    setEditState({
      name: member?.name || "",
      email: member?.email || "",
      password: "",
      roles: (member?.roles || []).join(", ") || "staff",
    });
    setShowEdit(true);
  };

  const closeEdit = () => {
    setShowEdit(false);
    setEditingUser(null);
    setEditState({
      name: "",
      email: "",
      password: "",
      roles: "",
    });
  };

  const handleEditInput = (key, value) => {
    setEditState((prev) => ({ ...prev, [key]: value }));
  };

  const handleCreateEmployee = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!formState.email.trim()) {
      setError("Email is required.");
      return;
    }
    if (!formState.password.trim()) {
      setError("Password is required.");
      return;
    }
    const roles = (formState.roles || "")
      .split(",")
      .map((role) => role.trim().toLowerCase())
      .filter(Boolean);
    try {
      setSubmitting(true);
      await ownerService.createStaffUser({
        name: formState.name.trim(),
        email: formState.email.trim().toLowerCase(),
        password: formState.password,
        roles,
      });
      setMessage("Employee added.");
      closeForm();
      loadStaff();
    } catch (err) {
      setError(err?.message || "Failed to add employee.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditEmployee = async (event) => {
    event.preventDefault();
    if (!editingUser?._id) return;
    setError("");
    setMessage("");
    const roles = (editState.roles || "")
      .split(",")
      .map((role) => role.trim().toLowerCase())
      .filter(Boolean);
    if (!roles.length) {
      setError("At least one role is required.");
      return;
    }
    try {
      setSubmitting(true);
      await ownerService.createStaffUser({
        name: editState.name.trim(),
        email: editState.email.trim().toLowerCase(),
        password: editState.password || undefined,
        roles,
      });
      await ownerService.updateUserRoles(editingUser._id, roles);
      setMessage("Employee updated.");
      closeEdit();
      loadStaff();
    } catch (err) {
      setError(err?.message || "Failed to update employee.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEmployee = async (member) => {
    const email = String(member?.email || "").toLowerCase();
    if (!email) {
      setError("Employee email is required for delete.");
      return;
    }
    if (email === currentUserEmail) {
      setError("You cannot delete your own account.");
      return;
    }
    const label = member?.name || member?.email || "this employee";
    if (!window.confirm(`Delete ${label}?`)) return;
    setError("");
    setMessage("");
    try {
      await ownerService.deleteStaffUser(email);
      setMessage("Employee removed.");
      loadStaff();
    } catch (err) {
      setError(err?.message || "Failed to delete employee.");
    }
  };

  const filteredStaff = useMemo(() => {
    const term = (search || "").trim().toLowerCase();
    if (!term) return staff;
    return (staff || []).filter((member) => {
      const roleText = (member.roles || []).join(", ");
      const haystack = `${member.name || ""} ${member.email || ""} ${roleText}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [search, staff]);

  const noResults = !loading && !filteredStaff.length;

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
          <div className="dashboard-header">
            <h1>Employees</h1>
            <p className="muted">Manage staff accounts and role assignments.</p>
          </div>
          <section className="dashboard-grid">
            <div className="panel panel--full-width">
              <DashboardToolbar
                controls={
                  <>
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
                    <h3 className="dashboard-toolbar-title" style={{ margin: 0 }} />
                    <input
                      type="search"
                      className="list-filter"
                      placeholder="Search employees"
                      aria-label="Search employees"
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
                      onClick={openAddForm}
                      aria-label="Add employee"
                      title="Add employee"
                    >
                      <span aria-hidden="true">+</span>
                      <span>Employee</span>
                    </button>
                    <button
                      type="button"
                      className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                      onClick={handleRefresh}
                      aria-label="Refresh employees"
                      title="Refresh"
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

              {error && (
                <p className="muted" style={{ color: "#f87171" }}>
                  {error}
                </p>
              )}
              {message && !error && (
                <p className="muted" style={{ color: "#4ade80" }}>
                  {message}
                </p>
              )}

              <div className="panel-body panel-body--scroll">
                {loading && (
                  <p className="muted" style={{ marginTop: "0.5rem" }}>
                    Loading employees...
                  </p>
                )}
                {noResults && !error && !loading && (
                  <p className="muted" style={{ marginTop: "0.5rem" }}>
                    {staff.length ? "No employees match the search" : "No employees found"}
                  </p>
                )}
                {!!filteredStaff.length && (
                  <div className="table-shell">
                    <div className="admin-list employee-list">
                      {filteredStaff.map((member) => {
                        const display = member.name || member.email || member._id;
                        return (
                          <div key={member._id} className="customer-row employee-row">
                            <div className="customer-main">
                              <span className="customer-name" title={display}>
                                {display}
                              </span>
                              <div className="customer-row-meta">
                                <span>{member.email || "No email"}</span>
                                <span className="customer-email">
                                  Roles: {(member.roles || []).join(", ") || "none"}
                                </span>
                              </div>
                            </div>
                            <div className="vendor-actions">
                              <button
                                type="button"
                                className="action-btn action-btn--small"
                                onClick={() => openView(member)}
                              >
                                View
                              </button>
                              <button
                                type="button"
                                className="action-btn action-btn--small"
                                onClick={() => openEdit(member)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="action-btn action-btn--danger action-btn--small"
                                onClick={() => handleDeleteEmployee(member)}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
      {showForm && (
        <div
          className="admin-popup admin-popup--max-520 admin-popup--visible"
          style={{ opacity: 1, pointerEvents: "auto" }}
        >
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>Add employee</h4>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    fontSize: "0.78rem",
                    color: "hsl(var(--color-muted))",
                    whiteSpace: "nowrap",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={showPageEditor}
                    onChange={(event) => setShowPageEditor(event.target.checked)}
                  />
                  <span>Page Editor</span>
                </label>
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={closeForm}
                aria-label="Close add employee form"
                title="Close"
              >
                x
              </button>
            </div>
            <div className="admin-popup__body">
              <form id="employee-form" className="admin-popup__form" onSubmit={handleCreateEmployee}>
                <div className="inventory-form-grid">
                  <input
                    type="text"
                    placeholder="Full name"
                    value={formState.name}
                    onChange={(e) => handleFormInput("name", e.target.value)}
                  />
                  <input
                    type="email"
                    placeholder="Email"
                    value={formState.email}
                    onChange={(e) => handleFormInput("email", e.target.value)}
                    required
                  />
                  <input
                    type="password"
                    placeholder="Temporary password"
                    value={formState.password}
                    onChange={(e) => handleFormInput("password", e.target.value)}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Roles (comma separated)"
                    value={formState.roles}
                    onChange={(e) => handleFormInput("roles", e.target.value)}
                  />
                </div>
              </form>
            </div>
            <div className="admin-popup__footer" style={{ justifyContent: "flex-end" }}>
              <button
                type="submit"
                form="employee-form"
                className="btn auth-submit admin-submit-btn"
                disabled={submitting}
              >
                {submitting ? "Saving..." : "Add employee"}
              </button>
              <button type="button" className="btn" onClick={closeForm} disabled={submitting}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {showView && viewUser && (
        <div
          className="admin-popup admin-popup--max-520 admin-popup--visible"
          style={{ opacity: 1, pointerEvents: "auto" }}
        >
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>Employee details</h4>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    fontSize: "0.78rem",
                    color: "hsl(var(--color-muted))",
                    whiteSpace: "nowrap",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={showPageEditor}
                    onChange={(event) => setShowPageEditor(event.target.checked)}
                  />
                  <span>Page Editor</span>
                </label>
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={closeView}
                aria-label="Close employee details"
                title="Close"
              >
                x
              </button>
            </div>
            <div className="admin-popup__body">
              <div className="admin-popup__form">
                <label>
                  <span>Name</span>
                  <input type="text" value={viewUser.name || ""} readOnly />
                </label>
                <label>
                  <span>Email</span>
                  <input type="text" value={viewUser.email || ""} readOnly />
                </label>
                <label>
                  <span>Roles</span>
                  <input type="text" value={(viewUser.roles || []).join(", ")} readOnly />
                </label>
                <label>
                  <span>Created</span>
                  <input
                    type="text"
                    value={
                      viewUser.createdAt ? new Date(viewUser.createdAt).toLocaleString() : "Unknown"
                    }
                    readOnly
                  />
                </label>
              </div>
            </div>
            <div className="admin-popup__footer" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn" onClick={closeView}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {showEdit && editingUser && (
        <div
          className="admin-popup admin-popup--max-520 admin-popup--visible"
          style={{ opacity: 1, pointerEvents: "auto" }}
        >
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>Edit employee</h4>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    fontSize: "0.78rem",
                    color: "hsl(var(--color-muted))",
                    whiteSpace: "nowrap",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={showPageEditor}
                    onChange={(event) => setShowPageEditor(event.target.checked)}
                  />
                  <span>Page Editor</span>
                </label>
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={closeEdit}
                aria-label="Close edit employee form"
                title="Close"
              >
                x
              </button>
            </div>
            <div className="admin-popup__body">
              <form id="employee-edit-form" className="admin-popup__form" onSubmit={handleEditEmployee}>
                <div className="inventory-form-grid">
                  <input
                    type="text"
                    placeholder="Full name"
                    value={editState.name}
                    onChange={(e) => handleEditInput("name", e.target.value)}
                  />
                  <input type="email" value={editState.email} readOnly disabled />
                  <input
                    type="password"
                    placeholder="New password (optional)"
                    value={editState.password}
                    onChange={(e) => handleEditInput("password", e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Roles (comma separated)"
                    value={editState.roles}
                    onChange={(e) => handleEditInput("roles", e.target.value)}
                  />
                </div>
              </form>
            </div>
            <div className="admin-popup__footer" style={{ justifyContent: "flex-end" }}>
              <button
                type="submit"
                form="employee-edit-form"
                className="btn auth-submit admin-submit-btn"
                disabled={submitting}
              >
                {submitting ? "Saving..." : "Save employee"}
              </button>
              <button type="button" className="btn" onClick={closeEdit} disabled={submitting}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      <PageEditorModal
        open={showPageEditor}
        onClose={() => setShowPageEditor(false)}
        defaultPageId="staff-list"
      />
    </>
  );
}
