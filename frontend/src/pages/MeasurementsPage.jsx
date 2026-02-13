import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import { useUser } from "../context/UserContext";
import * as measurementService from "../services/measurementService";
import { buildDashboardSidebarLinks, normalizeRoleEntry } from "../utils/dashboardSidebarLinks";
import "../styles/dashboard.css";

export default function MeasurementsPage() {
  const { user, logout } = useUser() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;
  const [quoteId, setQuoteId] = useState("");
  const [measurements, setMeasurements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [roomForm, setRoomForm] = useState({
    name: "",
    width: "",
    length: "",
    wastePercent: 10,
  });

  const name = user?.name || user?.email || "User";
  const email = user?.email || "";
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const lowerRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const isOwner = lowerRoles.includes("owner");

  const DashboardSidebar = () => (
    <Sidebar
      name={name}
      email={email}
      roleLabel={roles.join(", ") || "user"}
      links={buildDashboardSidebarLinks(path, lowerRoles)}
      onNavigate={(href) => navigate(href)}
      onLogout={() => logout()?.finally(() => navigate("/"))}
    />
  );

  const loadMeasurements = async () => {
    if (!quoteId) {
      setMeasurements([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await measurementService.fetchMeasurements(quoteId);
      setMeasurements(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || "Unable to load measurements.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeasurements();
  }, [quoteId]);

  const handleSave = async (event) => {
    event.preventDefault();
    if (!quoteId) {
      setError("Quote id is required.");
      return;
    }
    const width = Number(roomForm.width);
    const length = Number(roomForm.length);
    const wastePercent = Number(roomForm.wastePercent);
    if (!width || !length) {
      setError("Width and length must be greater than zero.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await measurementService.createMeasurement({
        quoteId,
        name: roomForm.name.trim(),
        width,
        length,
        wastePercent,
      });
      setMeasurements([]);
      setRoomForm({ name: "", width: "", length: "", wastePercent: 10 });
      await loadMeasurements();
    } catch (err) {
      setError(err?.message || "Failed to save measurement.");
    } finally {
      setSaving(false);
    }
  };

  const totalArea = useMemo(
    () => measurements.reduce((sum, room) => sum + (room.totalWithWaste || 0), 0),
    [measurements]
  );

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
      <div className="dashboard-header">
        <h1>Room Measurements</h1>
        <p className="muted">Capture square footage per quote.</p>
      </div>
      <section className="dashboard-grid">
        <div className="panel">
          <h3 style={{ margin: 0 }}>Select quote</h3>
          <input
            className="form-input"
            placeholder="Quote ID"
            value={quoteId}
            onChange={(e) => setQuoteId(e.target.value.trim())}
          />
          <p className="muted" style={{ margin: "0.25rem 0 0" }}>
            Loaded measurements: {measurements.length}
          </p>
        </div>
        <div className="panel">
          <h3 style={{ margin: 0 }}>Totals</h3>
          <p className="muted" style={{ margin: "0.25rem 0 0" }}>
            Total with waste: {totalArea.toFixed(2)} sq ft
          </p>
        </div>
      </section>

      <div className="panel" style={{ marginBottom: "0.75rem" }}>
        <h3 style={{ margin: 0 }}>Add measurement</h3>
        <form className="auth-form" onSubmit={handleSave}>
          <input
            className="form-input"
            placeholder="Room name"
            value={roomForm.name}
            onChange={(e) => setRoomForm((prev) => ({ ...prev, name: e.target.value }))}
          />
          <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
            <input
              className="form-input"
              placeholder="Width"
              type="number"
              value={roomForm.width}
              onChange={(e) => setRoomForm((prev) => ({ ...prev, width: e.target.value }))}
            />
            <input
              className="form-input"
              placeholder="Length"
              type="number"
              value={roomForm.length}
              onChange={(e) => setRoomForm((prev) => ({ ...prev, length: e.target.value }))}
            />
            <input
              className="form-input"
              placeholder="Waste %"
              type="number"
              value={roomForm.wastePercent}
              onChange={(e) => setRoomForm((prev) => ({ ...prev, wastePercent: e.target.value }))}
            />
          </div>
          <button type="submit" className="btn auth-submit" disabled={saving}>
            {saving ? "Saving..." : "Save measurement"}
          </button>
          {error && <p className="form-error">{error}</p>}
        </form>
      </div>

      <section className="dashboard-grid">
        {loading ? (
          <p className="muted">Loading measurements...</p>
        ) : (
          measurements.map((room) => (
            <div key={room._id} className="panel">
              <h3 style={{ margin: 0 }}>{room.name || "Room"}</h3>
              <p className="muted" style={{ margin: "0.25rem 0" }}>
                {room.width} × {room.length} ft
              </p>
              <p className="muted" style={{ margin: "0" }}>
                Total w/waste {Number(room.totalWithWaste || 0).toFixed(2)} sq ft
              </p>
            </div>
          ))
        )}
      </section>
        </div>
      </div>
    </>
  );
}




