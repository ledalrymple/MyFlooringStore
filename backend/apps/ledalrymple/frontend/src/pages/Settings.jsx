import { useEffect, useState } from "react";
import { apiGet, apiPost } from "../utils/api";
import { PageShell, PageStack, PageHeader } from "../components/layout/PageShell";
import { useAuth } from "../context/AuthContext";

export default function Settings() {
  const { refresh, mode, setMode, user } = useAuth();
  const [themes, setThemes] = useState([]);

  const load = async () => {
    const data = await apiGet("/api/themes");
    setThemes(data);
  };

  useEffect(() => {
    load();
  }, []);

  const applyTheme = async (id) => {
    await apiPost(`/api/themes/select/${id}`);
    await refresh();
  };

  return (
    <PageShell>
      <PageStack>
        <PageHeader title="Settings" subtitle="Theme and profile preferences." />
        <div className="card" style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <strong>Mode</strong>
          <button className={`btn ${mode === "light" ? "primary" : "ghost"}`} onClick={() => setMode("light")}>Light</button>
          <button className={`btn ${mode === "dark" ? "primary" : "ghost"}`} onClick={() => setMode("dark")}>Dark</button>
        </div>
        <div className="card">
          <h4 className="card-title">Profile</h4>
          <p className="muted" style={{ margin: 0 }}>Name: {user?.name || "—"}</p>
          <p className="muted" style={{ margin: "0.35rem 0 0" }}>Email: {user?.email || "—"}</p>
          <p className="muted" style={{ margin: "0.35rem 0 0" }}>Role: {user?.role || "—"}</p>
        </div>
        <div className="page-grid page-grid--dashboard">
          {themes.map((theme) => (
            <div className="card" key={theme._id}>
              <h4 className="card-title">{theme.name}</h4>
              <button className="btn" onClick={() => applyTheme(theme._id)}>Select</button>
            </div>
          ))}
        </div>
      </PageStack>
    </PageShell>
  );
}
