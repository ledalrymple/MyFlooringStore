import { useEffect, useState } from "react";
import { apiDelete, apiGet, apiPost, apiPut } from "../utils/api";
import PopupTemplate from "../components/layout/PopupTemplate";
import { PageShell, PageStack, PageHeader } from "../components/layout/PageShell";

export default function Admin() {
  const [users, setUsers] = useState([]);
  const [themes, setThemes] = useState([]);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [userForm, setUserForm] = useState({ name: "", email: "", password: "", role: "family", isLiveIn: true });
  const [themeForm, setThemeForm] = useState({ name: "", tokens: "" });

  const load = async () => {
    const [userData, themeData] = await Promise.all([apiGet("/api/users"), apiGet("/api/themes")]);
    setUsers(userData);
    setThemes(themeData);
  };

  useEffect(() => {
    load();
  }, []);

  const createUser = async (e) => {
    e.preventDefault();
    await apiPost("/api/users", userForm);
    setUserForm({ name: "", email: "", password: "", role: "family", isLiveIn: true });
    setShowUserModal(false);
    load();
  };

  const removeUser = async (id) => {
    await apiDelete(`/api/users/${id}`);
    load();
  };

  const createTheme = async (e) => {
    e.preventDefault();
    let tokens = {};
    try {
      tokens = themeForm.tokens ? JSON.parse(themeForm.tokens) : {};
    } catch {
      tokens = {};
    }
    await apiPost("/api/themes", { name: themeForm.name, tokens });
    setThemeForm({ name: "", tokens: "" });
    setShowThemeModal(false);
    load();
  };

  const removeTheme = async (id) => {
    await apiDelete(`/api/themes/${id}`);
    load();
  };

  const makeDefault = async (id) => {
    await apiPut(`/api/themes/${id}`, { isDefault: true });
    load();
  };

  return (
    <PageShell>
      <PageStack>
        <PageHeader
          title="Admin"
          subtitle="Manage users and themes."
          actions={
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button className="btn" onClick={() => setShowUserModal(true)}>Add User</button>
              <button className="btn" onClick={() => setShowThemeModal(true)}>Add Theme</button>
            </div>
          }
        />
        <div className="card">
          <h4 className="card-title">Users</h4>
          <div className="table-shell">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Live-in</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td>{u.role}</td>
                    <td>{u.isLiveIn ? "Yes" : "No"}</td>
                    <td><button className="btn ghost" onClick={() => removeUser(u._id)}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <h4 className="card-title">Themes</h4>
          <div className="table-shell">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Default</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {themes.map((t) => (
                  <tr key={t._id}>
                    <td>{t.name}</td>
                    <td>{t.isDefault ? "Yes" : "No"}</td>
                    <td style={{ display: "flex", gap: "0.35rem" }}>
                      <button className="btn" onClick={() => makeDefault(t._id)}>Make Default</button>
                      <button className="btn ghost" onClick={() => removeTheme(t._id)}>Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </PageStack>

      <PopupTemplate
        visible={showUserModal}
        title="Add User"
        onClose={() => setShowUserModal(false)}
        actions={
          <>
            <button className="btn ghost" type="button" onClick={() => setShowUserModal(false)}>Cancel</button>
            <button className="btn primary" type="submit" form="user-form">Create</button>
          </>
        }
      >
        <form id="user-form" onSubmit={createUser} style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          <input className="input" placeholder="Name" value={userForm.name} onChange={(e) => setUserForm((p) => ({ ...p, name: e.target.value }))} required />
          <input className="input" placeholder="Email" value={userForm.email} onChange={(e) => setUserForm((p) => ({ ...p, email: e.target.value }))} required />
          <input className="input" type="password" placeholder="Password" value={userForm.password} onChange={(e) => setUserForm((p) => ({ ...p, password: e.target.value }))} required />
          <select className="select" value={userForm.role} onChange={(e) => setUserForm((p) => ({ ...p, role: e.target.value }))}>
            <option value="owner">Owner</option>
            <option value="family">Family</option>
            <option value="kid">Kid</option>
          </select>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <input type="checkbox" checked={userForm.isLiveIn} onChange={(e) => setUserForm((p) => ({ ...p, isLiveIn: e.target.checked }))} />
            Live-in
          </label>
        </form>
      </PopupTemplate>

      <PopupTemplate
        visible={showThemeModal}
        title="Add Theme"
        onClose={() => setShowThemeModal(false)}
        size="lg"
        actions={
          <>
            <button className="btn ghost" type="button" onClick={() => setShowThemeModal(false)}>Cancel</button>
            <button className="btn primary" type="submit" form="theme-form">Create</button>
          </>
        }
      >
        <form id="theme-form" onSubmit={createTheme} style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          <input className="input" placeholder="Theme name" value={themeForm.name} onChange={(e) => setThemeForm((p) => ({ ...p, name: e.target.value }))} required />
          <textarea className="textarea" rows={6} placeholder='{"color-bg": "#0f172a"}' value={themeForm.tokens} onChange={(e) => setThemeForm((p) => ({ ...p, tokens: e.target.value }))} />
        </form>
      </PopupTemplate>
    </PageShell>
  );
}
