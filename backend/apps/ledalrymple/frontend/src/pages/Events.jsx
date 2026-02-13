import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost } from "../utils/api";
import PopupTemplate from "../components/layout/PopupTemplate";
import { PageShell, PageStack, PageHeader } from "../components/layout/PageShell";

const buildMonthGrid = (date) => {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  const startDay = start.getDay();
  const daysInMonth = end.getDate();
  const cells = [];
  for (let i = 0; i < startDay; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(new Date(date.getFullYear(), date.getMonth(), d));
  return cells;
};

export default function Events() {
  const [events, setEvents] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: "", start: "", visibility: "everyone" });
  const [viewMode, setViewMode] = useState("list");
  const [month, setMonth] = useState(() => new Date());

  const load = async () => {
    const data = await apiGet("/api/events");
    setEvents(data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    await apiPost("/api/events", form);
    setShowCreate(false);
    setForm({ title: "", start: "", visibility: "everyone" });
    load();
  };

  const grid = useMemo(() => buildMonthGrid(month), [month]);

  return (
    <PageShell>
      <PageStack>
        <PageHeader
          title="Events"
          subtitle="Calendar and list view of household events."
          actions={
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button className="btn" onClick={() => setViewMode(viewMode === "list" ? "calendar" : "list")}>
                {viewMode === "list" ? "Calendar View" : "List View"}
              </button>
              <button className="btn primary" onClick={() => setShowCreate(true)}>New Event</button>
            </div>
          }
        />

        {viewMode === "list" ? (
          <div className="table-shell card">
            <table className="table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Date</th>
                  <th>Visibility</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e._id}>
                    <td>{e.title}</td>
                    <td>{new Date(e.start).toLocaleString()}</td>
                    <td>{e.visibility}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="card">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.75rem" }}>
              <button className="btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>Prev</button>
              <strong>{month.toLocaleString(undefined, { month: "long", year: "numeric" })}</strong>
              <button className="btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>Next</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "0.35rem" }}>
              {grid.map((day, idx) => (
                <div key={idx} className="card" style={{ padding: "0.5rem", minHeight: "90px" }}>
                  {day && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                      <strong style={{ fontSize: "0.85rem" }}>{day.getDate()}</strong>
                      {events
                        .filter((e) => new Date(e.start).toDateString() === day.toDateString())
                        .slice(0, 2)
                        .map((e) => (
                          <span key={e._id} className="badge">{e.title}</span>
                        ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </PageStack>

      <PopupTemplate
        visible={showCreate}
        title="New Event"
        onClose={() => setShowCreate(false)}
        actions={
          <>
            <button className="btn ghost" type="button" onClick={() => setShowCreate(false)}>Cancel</button>
            <button className="btn primary" type="submit" form="event-form">Create</button>
          </>
        }
      >
        <form id="event-form" onSubmit={handleCreate} style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          <input className="input" placeholder="Title" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required />
          <input className="input" type="datetime-local" value={form.start} onChange={(e) => setForm((p) => ({ ...p, start: e.target.value }))} required />
          <select className="select" value={form.visibility} onChange={(e) => setForm((p) => ({ ...p, visibility: e.target.value }))}>
            <option value="everyone">Everyone</option>
            <option value="livein">Live-in</option>
            <option value="private">Private</option>
          </select>
        </form>
      </PopupTemplate>
    </PageShell>
  );
}
