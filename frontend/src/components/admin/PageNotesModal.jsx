import { useCallback, useEffect, useMemo, useState } from "react";
import AppModal from "../layout/AppModal";
import {
  listPageNotes,
  createPageNote,
  updatePageNote,
  deletePageNote,
} from "../../services/pageNotesService";
import { refreshPageNotesSummary } from "../../services/pageNotesSummaryStore";
import { getDefaultPageNotesModuleKey } from "../../utils/pageNotesConfig";

const STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "done", label: "Done" },
];

const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "med", label: "Medium" },
  { value: "high", label: "High" },
];

const formatTimestamp = (value) => {
  if (!value) return "Unknown time";
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "Unknown time";
    }
    return date.toLocaleString();
  } catch {
    return "Unknown time";
  }
};

const getFriendlyError = (error) => {
  if (!error) return "Something went wrong.";
  if (error.status === 401) return "Please log in to manage notes.";
  if (error.status === 403) return "Insufficient permissions.";
  return error.message || "Unable to complete the request.";
};

export default function PageNotesModal({
  open,
  onClose,
  pageId,
  pageTitle,
  moduleKey,
}) {
  const effectiveModuleKey = moduleKey || getDefaultPageNotesModuleKey();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalError, setModalError] = useState("");
  const [noteText, setNoteText] = useState("");
  const [notePriority, setNotePriority] = useState("med");
  const [saving, setSaving] = useState(false);
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const loadNotes = useCallback(async () => {
    if (!pageId) {
      setNotes([]);
      return;
    }
    setLoading(true);
    setModalError("");
    try {
      const data = await listPageNotes({
        moduleKey: effectiveModuleKey,
        pageId,
        limit: 200,
      });
      setNotes(Array.isArray(data) ? data : []);
    } catch (error) {
      setModalError(getFriendlyError(error));
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, [effectiveModuleKey, pageId]);

  useEffect(() => {
    if (!open) return;
    loadNotes();
  }, [open, loadNotes]);

  const sortedNotes = useMemo(() => {
    return [...notes].sort((a, b) => {
      const timeA = new Date(b.updatedAt || b.createdAt || 0).getTime();
      const timeB = new Date(a.updatedAt || a.createdAt || 0).getTime();
      return timeA - timeB;
    });
  }, [notes]);

  const handleAddNote = async () => {
    if (!pageId) {
      setModalError("Page identifier is required to save a note.");
      return;
    }
    const trimmed = noteText.trim();
    if (!trimmed) {
      setModalError("Note text is required.");
      return;
    }
    setSaving(true);
    setModalError("");
    try {
      const created = await createPageNote({
        moduleKey: effectiveModuleKey,
        pageId,
        text: trimmed,
        priority: notePriority,
      });
      await refreshPageNotesSummary(effectiveModuleKey);
      setNotes((prev) => [created, ...prev]);
      setNoteText("");
      setNotePriority("med");
    } catch (error) {
      setModalError(getFriendlyError(error));
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (noteId, status) => {
    if (!noteId) return;
    setStatusUpdatingId(noteId);
    setModalError("");
    try {
      const updated = await updatePageNote(noteId, { status });
      setNotes((prev) => prev.map((note) => (note._id === updated._id ? updated : note)));
      await refreshPageNotesSummary(effectiveModuleKey);
    } catch (error) {
      setModalError(getFriendlyError(error));
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const handleDelete = async (noteId) => {
    if (!noteId) return;
    setDeletingId(noteId);
    setModalError("");
    try {
      await deletePageNote(noteId);
      setNotes((prev) => prev.filter((note) => note._id !== noteId));
      await refreshPageNotesSummary(effectiveModuleKey);
    } catch (error) {
      setModalError(getFriendlyError(error));
    } finally {
      setDeletingId(null);
    }
  };

  const headerTitle = pageTitle || pageId || "Page";

  return (
    <AppModal
      open={open}
      onClose={onClose}
      title={`Notes — ${headerTitle}`}
      description="Capture internal notes tied to this page."
      size="lg"
      contentClassName="notes-modal-content"
      isBusy={saving || statusUpdatingId !== null || deletingId !== null}
    >
      <div className="notes-modal-form">
        {modalError && <p className="form-error">{modalError}</p>}
        <label className="notes-modal-label">
          <span>Note</span>
          <textarea
            rows={3}
            className="notes-modal-textarea"
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            placeholder="Summarize why this page needs attention..."
          />
        </label>
        <div className="notes-modal-actions">
          <label className="notes-modal-priority">
            <span className="text-xs text-muted">Priority</span>
            <select
              value={notePriority}
              onChange={(event) => setNotePriority(event.target.value)}
            >
              {PRIORITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn auth-submit admin-cta admin-cta--small"
            onClick={handleAddNote}
            disabled={saving || !noteText.trim()}
          >
            {saving ? "Saving..." : "Add note"}
          </button>
        </div>
      </div>

      <div className="notes-list-wrapper">
        {loading ? (
          <p className="muted">Loading notes...</p>
        ) : sortedNotes.length === 0 ? (
          <p className="muted">No notes yet.</p>
        ) : (
          sortedNotes.map((note) => (
            <article key={note._id} className="notes-row">
              <div className="notes-row-body">
                <div className="notes-row-meta">
                  <span className="notes-row-title">{note.text?.slice(0, 40) || "Note"}</span>
                  <span className="notes-row-user">
                    {note.createdBy?.name || note.createdBy?.email || "Staff"}
                  </span>
                  <span className="notes-row-date">
                    {note.updatedAt
                      ? `Updated ${formatTimestamp(note.updatedAt)}`
                      : `Created ${formatTimestamp(note.createdAt)}`}
                  </span>
                </div>
                <p className="notes-row-text">{note.text}</p>
              </div>
              <div className="notes-row-actions">
                <label className="notes-row-status">
                  <select
                    value={note.status || "open"}
                    onChange={(event) => handleUpdateStatus(note._id, event.target.value)}
                    disabled={statusUpdatingId === note._id}
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="action-btn action-btn--small action-btn--danger"
                  onClick={() => handleDelete(note._id)}
                  disabled={deletingId === note._id}
                >
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </AppModal>
  );
}
