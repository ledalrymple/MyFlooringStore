import { useEffect, useState } from "react";
import { apiGet, apiPost, apiPut } from "../utils/api";
import PopupTemplate from "../components/layout/PopupTemplate";
import { PageShell, PageStack, PageHeader } from "../components/layout/PageShell";

export default function Notes() {
  const [type, setType] = useState("personal");
  const [notes, setNotes] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: "", body: "" });
  const [editNote, setEditNote] = useState(null);
  const [checkItem, setCheckItem] = useState("");

  const load = async () => {
    const data = await apiGet(`/api/notes?type=${type}`);
    setNotes(data);
  };

  useEffect(() => {
    load();
  }, [type]);

  const createNote = async (e) => {
    e.preventDefault();
    await apiPost("/api/notes", { ...form, type });
    setForm({ title: "", body: "" });
    setShowCreate(false);
    load();
  };

  const openEdit = (note) => {
    setEditNote(note);
    setForm({ title: note.title || "", body: note.body || "" });
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    const updated = await apiPut(`/api/notes/${editNote._id}`, { title: form.title, body: form.body });
    setEditNote(updated);
    load();
  };

  const addChecklistItem = async () => {
    if (!checkItem || !editNote) return;
    const updatedChecklist = [...(editNote.checklist || []), { text: checkItem, done: false }];
    const updated = await apiPut(`/api/notes/${editNote._id}`, { checklist: updatedChecklist });
    setEditNote(updated);
    setCheckItem("");
    load();
  };

  const toggleChecklist = async (noteId, itemId) => {
    const updated = await apiPost(`/api/notes/${noteId}/checklist/${itemId}/toggle`);
    setEditNote(updated);
    load();
  };

  return (
    <PageShell>
      <PageStack>
        <PageHeader
          title="Notes"
          subtitle="Personal and household notes with checklists."
          actions={<button className="btn primary" onClick={() => setShowCreate(true)}>New Note</button>}
        />
        <div className="card" style={{ display: "flex", gap: "0.5rem" }}>
          <button className={`btn ${type === "personal" ? "primary" : "ghost"}`} onClick={() => setType("personal")}>Personal</button>
          <button className={`btn ${type === "household" ? "primary" : "ghost"}`} onClick={() => setType("household")}>Household</button>
        </div>
        <div className="page-grid page-grid--single">
          {notes.map((n) => (
            <div className="card" key={n._id}>
              <h4 className="card-title">{n.title || "Untitled"}</h4>
              <p className="muted">{n.body || "No content"}</p>
              <button className="btn" onClick={() => openEdit(n)}>Edit</button>
            </div>
          ))}
        </div>
      </PageStack>

      <PopupTemplate
        visible={showCreate}
        title="New Note"
        onClose={() => setShowCreate(false)}
        actions={
          <>
            <button className="btn ghost" type="button" onClick={() => setShowCreate(false)}>Cancel</button>
            <button className="btn primary" type="submit" form="note-form">Create</button>
          </>
        }
      >
        <form id="note-form" onSubmit={createNote} style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          <input className="input" placeholder="Title" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
          <textarea className="textarea" rows={4} placeholder="Write a note..." value={form.body} onChange={(e) => setForm((p) => ({ ...p, body: e.target.value }))} />
        </form>
      </PopupTemplate>

      <PopupTemplate
        visible={!!editNote}
        title="Edit Note"
        onClose={() => setEditNote(null)}
        size="lg"
        actions={
          <>
            <button className="btn ghost" type="button" onClick={() => setEditNote(null)}>Cancel</button>
            <button className="btn primary" type="submit" form="edit-note-form">Save</button>
          </>
        }
      >
        <form id="edit-note-form" onSubmit={saveEdit} style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          <input className="input" placeholder="Title" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
          <textarea className="textarea" rows={4} placeholder="Write a note..." value={form.body} onChange={(e) => setForm((p) => ({ ...p, body: e.target.value }))} />
          <div className="card" style={{ padding: "0.75rem" }}>
            <strong>Checklist</strong>
            {(editNote?.checklist || []).map((item) => (
              <div key={item._id} style={{ display: "flex", justifyContent: "space-between", marginTop: "0.4rem" }}>
                <span>{item.text}</span>
                <button className="btn ghost" type="button" onClick={() => toggleChecklist(editNote._id, item._id)}>
                  {item.done ? "Undo" : "Done"}
                </button>
              </div>
            ))}
            <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.5rem" }}>
              <input className="input" placeholder="New checklist item" value={checkItem} onChange={(e) => setCheckItem(e.target.value)} />
              <button className="btn" type="button" onClick={addChecklistItem}>Add</button>
            </div>
          </div>
        </form>
      </PopupTemplate>
    </PageShell>
  );
}
