import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardToolbar from "../components/DashboardToolbar";
import PageEditorModal from "../components/admin/PageEditorModal";
import * as noteService from "../services/noteService";
import "../styles/dashboard.css";

const TARGET_TYPES = [
  { label: "Customer", value: "customer" },
  { label: "Order", value: "order" },
  { label: "Quote", value: "quote" },
];

const SORT_OPTIONS = [
  { label: "Newest", value: "desc" },
  { label: "Oldest", value: "asc" },
  { label: "Record (A-Z)", value: "record" },
];

export default function NotesPage() {
  const navigate = useNavigate();

  const [targetType, setTargetType] = useState("customer");
  const [recordId, setRecordId] = useState("");
  const [activeTarget, setActiveTarget] = useState(null);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("desc");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showPageEditor, setShowPageEditor] = useState(false);
  const [noteForm, setNoteForm] = useState({
    targetType: "customer",
    targetId: "",
    text: "",
  });
  const [detailNote, setDetailNote] = useState(null);

  const loadNotesForTarget = useCallback(async (target) => {
    if (!target) {
      setNotes([]);
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const data = await noteService.getNotes({
        targetType: target.type,
        targetId: target.id,
      });
      setNotes(Array.isArray(data) ? data : []);
    } catch (err) {
      setLoadError(err?.message || "Unable to load notes.");
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotesForTarget(activeTarget);
  }, [activeTarget, loadNotesForTarget]);

  const filteredNotes = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const compareText = (value) => (value || "").toString().toLowerCase();
    let list = [...notes];
    if (normalizedSearch) {
      list = list.filter((note) => {
        return (
          compareText(note.text).includes(normalizedSearch) ||
          compareText(note.user?.name).includes(normalizedSearch) ||
          compareText(note.user?.email).includes(normalizedSearch) ||
          compareText(note.targetId).includes(normalizedSearch)
        );
      });
    }

    list.sort((a, b) => {
      if (sortOrder === "record") {
        const keyA = `${a.targetType}-${a.targetId}`.toLowerCase();
        const keyB = `${b.targetType}-${b.targetId}`.toLowerCase();
        return keyA.localeCompare(keyB);
      }
      const dateA = new Date(a.createdAt || 0).getTime();
      const dateB = new Date(b.createdAt || 0).getTime();
      return sortOrder === "asc" ? dateA - dateB : dateB - dateA;
    });
    return list;
  }, [notes, search, sortOrder]);

  const handleRecordSubmit = (event) => {
    event.preventDefault();
    const trimmed = recordId.trim();
    if (!trimmed) {
      setLoadError("Record ID is required.");
      return;
    }
    setActiveTarget({ type: targetType, id: trimmed });
    setLoadError("");
  };

  const handleRefresh = () => {
    if (activeTarget) {
      loadNotes();
    }
  };

  const openModal = () => {
    setModalError("");
    setNoteForm({
      targetType,
      targetId: recordId.trim(),
      text: "",
    });
    setModalOpen(true);
    setDetailNote(null);
  };

  const handleSaveNote = async (event) => {
    event.preventDefault();
    const trimmedTargetType = noteForm.targetType?.trim() || "";
    const trimmedTargetId = noteForm.targetId?.trim() || "";
    const trimmedText = noteForm.text?.trim() || "";

    if (!trimmedTargetType) {
      setModalError("Record type is required.");
      return;
    }
    if (!trimmedTargetId) {
      setModalError("Record ID is required.");
      return;
    }
    if (!trimmedText) {
      setModalError("Note text is required.");
      return;
    }
    setSaving(true);
    setModalError("");
    try {
      await noteService.createNote({
        targetType: noteForm.targetType,
        targetId: noteForm.targetId.trim(),
        text: noteForm.text.trim(),
      });
      setModalOpen(false);
      const newTarget = {
        type: trimmedTargetType,
        id: trimmedTargetId,
      };
      setActiveTarget(newTarget);
      loadNotesForTarget(newTarget);
    } catch (err) {
      setModalError(err?.message || "Unable to save note.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (noteId) => {
    if (!noteId) return;
    try {
      await noteService.deleteNote(noteId);
      setNotes((current) => current.filter((note) => note._id !== noteId));
    } catch (err) {
      setLoadError(err?.message || "Unable to delete note.");
    }
  };

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
      <div className="dashboard-header">
        <div>
          <h1>Notes</h1>
          <p className="muted">Search, review, and capture internal notes per record.</p>
        </div>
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
                >
                  <span aria-hidden="true">‹</span>
                  <span>Back</span>
                </button>
                <h3 className="dashboard-toolbar-title" style={{ margin: 0 }}>
                  
                </h3>
                <input
                  type="search"
                  className="list-filter"
                  placeholder="Search text, user, or ID"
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
                  onClick={openModal}
                >
                  <span aria-hidden="true">+</span>
                  <span>Add note</span>
                </button>
                <button
                  type="button"
                  className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                  onClick={handleRefresh}
                  disabled={!activeTarget}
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
                <select
                  value={targetType}
                  onChange={(event) => setTargetType(event.target.value)}
                  className="list-select"
                >
                  {TARGET_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  className="list-filter"
                  value={recordId}
                  placeholder="Record ID"
                  onChange={(event) => setRecordId(event.target.value)}
                />
              </>
            }
            actions={
              <>
                <select
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value)}
                  className="list-select"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                  onClick={handleRecordSubmit}
                >
                  Load notes
                </button>
              </>
            }
          />

          <div className="notes-list-wrapper">
            {loadError && (
              <p className="muted" style={{ color: "#fda4af" }}>
                {loadError}
              </p>
            )}
            {!activeTarget && !loadError && (
              <p className="muted">Select a record and click “Load notes” to begin.</p>
            )}
            {loading && <p className="muted">Loading notes…</p>}
            {!loading && activeTarget && !filteredNotes.length && (
              <p className="muted">No notes found for this record yet.</p>
            )}
            {filteredNotes.map((note) => (
              <article key={note._id} className="notes-row">
                <div className="notes-row-body">
                  <div className="notes-row-meta">
                    <span className="notes-row-title">
                      {note.targetType} · {note.targetId}
                    </span>
                    <span className="notes-row-user">
                      {note.user?.name || note.user?.email || "Staff member"}
                    </span>
                    <span className="notes-row-date">
                      {note.createdAt
                        ? new Date(note.createdAt).toLocaleString()
                        : "Unknown date"}
                    </span>
                  </div>
                  <p className="notes-row-text">{note.text}</p>
                </div>
                <div className="notes-row-actions">
                  <button
                    type="button"
                    className="action-btn action-btn--small"
                    onClick={() => {
                      setDetailNote(note);
                      setModalOpen(false);
                    }}
                  >
                    View
                  </button>
                  <button
                    type="button"
                    className="action-btn action-btn--small action-btn--danger"
                    onClick={() => handleDelete(note._id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

        </div>
      </div>

      {modalOpen && (
        <div
          className="admin-popup admin-popup--max-520 admin-popup--visible"
          role="presentation"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="admin-popup__panel"
            role="dialog"
            aria-modal="true"
            aria-label="Add internal note"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-popup__header notes-modal-header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h3>Add internal note</h3>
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
                className="admin-popup__close"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
              >
                ??
              </button>
            </div>
            <div className="admin-popup__body">
              <form id="notes-modal-form" className="notes-modal-form admin-popup__form" onSubmit={handleSaveNote}>
                <label>
                  Record type
                  <select
                    value={noteForm.targetType}
                    onChange={(event) =>
                      setNoteForm((prev) => ({ ...prev, targetType: event.target.value }))
                    }
                  >
                    {TARGET_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Record ID
                  <input
                    type="text"
                    value={noteForm.targetId}
                    onChange={(event) =>
                      setNoteForm((prev) => ({ ...prev, targetId: event.target.value }))
                    }
                  />
                </label>
                <label>
                  Note
                  <textarea
                    rows={4}
                    value={noteForm.text}
                    onChange={(event) =>
                      setNoteForm((prev) => ({ ...prev, text: event.target.value }))
                    }
                    placeholder="Summarize the internal context..."
                  />
                </label>
                {modalError && <p className="muted" style={{ color: "#fda4af" }}>{modalError}</p>}
              </form>
            </div>
            <div className="admin-popup__footer notes-modal-footer">
              <button
                type="button"
                className="btn action-btn action-btn--small"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="notes-modal-form"
                className="btn auth-submit admin-cta admin-cta--small"
                disabled={saving}
              >
                {saving ? "Saving???" : "Save note"}
              </button>
            </div>
          </div>
        </div>
      )}

      {detailNote && (
        <div
          className="admin-popup admin-popup--max-520 admin-popup--visible"
          role="presentation"
          onClick={() => setDetailNote(null)}
        >
          <div
            className="admin-popup__panel"
            role="dialog"
            aria-modal="true"
            aria-label="Note details"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-popup__header notes-modal-header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h3>Note details</h3>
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
                className="admin-popup__close"
                onClick={() => setDetailNote(null)}
                aria-label="Close"
              >
                ??
              </button>
            </div>
            <div className="admin-popup__body">
              <div className="notes-modal-details">
                <p className="notes-row-title">
                  {detailNote.targetType} ?? {detailNote.targetId}
                </p>
                <p className="notes-row-meta">
                  {detailNote.user?.name || detailNote.user?.email || "Staff member"}
                </p>
                <p className="notes-row-date">
                  {detailNote.createdAt
                    ? new Date(detailNote.createdAt).toLocaleString()
                    : "Unknown"}
                </p>
                <p className="notes-row-text">{detailNote.text}</p>
              </div>
            </div>
            <div className="admin-popup__footer notes-modal-footer">
              <button
                type="button"
                className="btn action-btn action-btn--small"
                onClick={() => setDetailNote(null)}
              >X</button>
            </div>
          </div>
        </div>
      )}
      <PageEditorModal
        open={showPageEditor}
        onClose={() => setShowPageEditor(false)}
        defaultPageId="notes"
      />
    </>
  );
}




