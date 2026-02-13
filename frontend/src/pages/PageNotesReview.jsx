import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardToolbar from "../components/DashboardToolbar";
import PageEditorModal from "../components/admin/PageEditorModal";
import PageNotesModal from "../components/admin/PageNotesModal";
import * as pageNotesService from "../services/pageNotesService";
import { getDefaultPageNotesModuleKey } from "../utils/pageNotesConfig";

const MODULE_KEY = getDefaultPageNotesModuleKey();
const PAGE_LIMIT = 20;

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "done", label: "Done" },
];

const formatPageLabel = (pageId) => {
  if (!pageId) return "Unknown page";
  return pageId
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();
};

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
};

export default function PageNotesReview() {

  const [notes, setNotes] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [pageFilter, setPageFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [notesModalPage, setNotesModalPage] = useState(null);
  const [editorPageId, setEditorPageId] = useState("");

  const loadNotes = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      try {
        const data = await pageNotesService.listPageNotes({
          moduleKey: MODULE_KEY,
          status: statusFilter || undefined,
          pageId: pageFilter || undefined,
          q: searchQuery || undefined,
          limit: PAGE_LIMIT,
          page: targetPage,
        });
        const list = Array.isArray(data) ? data : [];
        setNotes(list);
        setHasMore(list.length === PAGE_LIMIT);
        setError("");
        setPage(targetPage);
      } catch (err) {
        setError(err?.message || "Unable to load page notes.");
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, pageFilter, searchQuery]
  );

  useEffect(() => {
    loadNotes(1);
  }, [statusFilter, pageFilter, searchQuery, loadNotes]);

  const handleSearchSubmit = () => {
    const trimmed = searchInput.trim();
    setSearchQuery(trimmed);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleSearchSubmit();
    }
  };

  const handleRefresh = useCallback(() => {
    loadNotes(page);
  }, [loadNotes, page]);

  const handlePrev = () => {
    if (page > 1) {
      loadNotes(page - 1);
    }
  };

  const handleNext = () => {
    if (hasMore) {
      loadNotes(page + 1);
    }
  };

  const pageOptions = useMemo(() => {
    const map = new Map();
    notes.forEach((note) => {
      if (!note.pageId) return;
      const label = note.pageTitle || formatPageLabel(note.pageId);
      map.set(note.pageId, label);
    });
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [notes]);

  const sortedNotes = useMemo(() => {
    return [...notes].sort((a, b) => {
      const timeA = new Date(b.updatedAt || b.createdAt || 0).getTime();
      const timeB = new Date(a.updatedAt || a.createdAt || 0).getTime();
      return timeA - timeB;
    });
  }, [notes]);

  const openNotesModal = (note) => {
    if (!note?.pageId) return;
    setNotesModalPage({
      pageId: note.pageId,
      pageTitle: note.pageTitle || formatPageLabel(note.pageId),
    });
  };

  const handleNotesModalClose = useCallback(() => {
    setNotesModalPage(null);
    loadNotes(page);
  }, [loadNotes, page]);

  const openEditor = (targetPageId) => {
    if (!targetPageId) return;
    setEditorPageId(targetPageId);
  };

  return (
    <div className="page-shell">
      <div className="page-stack">
        <div className="dashboard-header">
          <div>
            <h1>Page Notes</h1>
            <p className="muted">Review and manage internal notes across all sales pages.</p>
          </div>
        </div>
        <section className="dashboard-grid">
          <div className="panel panel--full-width">
            <DashboardToolbar
              controls={
                <>
                  <select
                    className="list-select"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <select
                    className="list-select"
                    value={pageFilter}
                    onChange={(event) => setPageFilter(event.target.value)}
                  >
                    <option value="">All pages</option>
                    {pageOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="search"
                    className="list-filter"
                    placeholder="Search text or page"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    onKeyDown={handleSearchKeyDown}
                  />
                </>
              }
              actions={
                <>
                  <button
                    type="button"
                    className="btn admin-cta admin-cta--small"
                    onClick={handleSearchSubmit}
                    disabled={loading}
                  >
                    Search
                  </button>
                  <button
                    type="button"
                    className="btn admin-cta admin-cta--small"
                    onClick={handleRefresh}
                    disabled={loading}
                  >
                    Refresh
                  </button>
                </>
              }
            />
            {error && <p className="form-error">{error}</p>}
            <div className="page-notes-table">
              <div className="page-notes-row page-notes-row--heading">
                <span>Updated</span>
                <span>Page</span>
                <span>Status</span>
                <span>Priority</span>
                <span>Text</span>
                <span>Actions</span>
              </div>
              {loading ? (
                <p className="muted">Loading notes…</p>
              ) : sortedNotes.length === 0 ? (
                <p className="muted">No page notes found for the current filters.</p>
              ) : (
                sortedNotes.map((note) => (
                  <div key={note._id} className="page-notes-row">
                    <span>{formatDateTime(note.updatedAt || note.createdAt)}</span>
                    <span>
                      <strong>{note.pageTitle || formatPageLabel(note.pageId)}</strong>
                      {note.pageId && note.pageId !== (note.pageTitle || note.pageId) ? (
                        <span className="muted" style={{ marginLeft: "0.35rem" }}>
                          ({note.pageId})
                        </span>
                      ) : null}
                    </span>
                    <span>
                      <span
                        className={`page-notes-status page-notes-status--${note.status || "open"}`}
                      >
                        {(note.status || "open").replace("_", " ")}
                      </span>
                    </span>
                    <span>{note.priority || "med"}</span>
                    <span className="page-notes-text">
                      {note.text?.length > 120 ? `${note.text.slice(0, 120)}…` : note.text || "—"}
                    </span>
                    <span className="page-notes-actions">
                      <button
                        type="button"
                        className="action-btn action-btn--small"
                        onClick={() => openEditor(note.pageId)}
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        className="action-btn action-btn--small"
                        onClick={() => openNotesModal(note)}
                      >
                        Open Notes
                      </button>
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="page-notes-pagination">
              <button
                type="button"
                className="btn"
                onClick={handlePrev}
                disabled={loading || page <= 1}
              >
                Previous
              </button>
              <span className="muted">
                Page {page}
                {hasMore ? "" : " (end)"}
              </span>
              <button
                type="button"
                className="btn"
                onClick={handleNext}
                disabled={loading || !hasMore}
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </div>
      <PageEditorModal
        open={Boolean(editorPageId)}
        onClose={() => setEditorPageId("")}
        defaultPageId={editorPageId}
      />
      <PageNotesModal
        open={Boolean(notesModalPage)}
        onClose={handleNotesModalClose}
        pageId={notesModalPage?.pageId}
        pageTitle={notesModalPage?.pageTitle}
        moduleKey={MODULE_KEY}
      />
    </div>
  );
}
