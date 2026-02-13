import { useCallback, useEffect, useState } from "react";
import * as noteService from "../services/noteService";

export default function InternalNotesPanel({ targetType, targetId }) {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [newNoteText, setNewNoteText] = useState("");
  const [creating, setCreating] = useState(false);

  const loadNotes = useCallback(async () => {
    if (!targetType || !targetId) {
      setNotes([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await noteService.getNotes({ targetType, targetId });
      setNotes(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || "Unable to load notes");
    } finally {
      setLoading(false);
    }
  }, [targetId, targetType]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleCreate = async (event) => {
    event.preventDefault();
    if (!newNoteText.trim() || creating || !targetType || !targetId) {
      return;
    }
    setCreating(true);
    setError("");
    try {
      await noteService.createNote({
        targetType,
        targetId,
        text: newNoteText.trim(),
      });
      setNewNoteText("");
      await loadNotes();
    } catch (err) {
      setError(err?.message || "Unable to add note");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (noteId) => {
    if (!noteId) return;
    try {
      await noteService.deleteNote(noteId);
      setNotes((prev) => prev.filter((note) => note._id !== noteId));
    } catch (err) {
      setError(err?.message || "Unable to delete note");
    }
  };

  return (
    <div className="notes-panel">
      <div className="notes-panel-header">
        <h3>Internal Notes</h3>
        <span className="notes-panel-count">{notes.length}</span>
      </div>
      <div className="notes-list">
        {loading ? (
          <div className="notes-empty">Loading notes…</div>
        ) : error ? (
          <div className="notes-empty notes-error">{error}</div>
        ) : !notes.length ? (
          <div className="notes-empty">
            No notes yet. Add one to keep the team aligned.
          </div>
        ) : (
          notes.map((note) => (
            <div key={note._id} className="note-item">
              <div className="note-meta">
                <span className="note-user">
                  {note.user?.name || note.user?.email || "User"}
                </span>
                <span className="note-date">
                  {note.createdAt
                    ? new Date(note.createdAt).toLocaleString()
                    : "Unknown date"}
                </span>
              </div>
              <div className="note-text">{note.text}</div>
              <button
                type="button"
                className="note-delete-btn"
                onClick={() => handleDelete(note._id)}
                aria-label="Delete note"
                title="Delete note"
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>
      <form className="note-form" onSubmit={handleCreate}>
        <textarea
          value={newNoteText}
          onChange={(e) => setNewNoteText(e.target.value)}
          placeholder="Add an internal note…"
          rows={2}
        />
        <button type="submit" disabled={!newNoteText.trim() || creating}>
          {creating ? "Saving…" : "Add Note"}
        </button>
      </form>
    </div>
  );
}
