import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import DashboardToolbar from "../components/DashboardToolbar";
import PageEditorModal from "../components/admin/PageEditorModal";
import { useUser } from "../context/UserContext";
import * as todoService from "../services/todoService";
import { buildDashboardSidebarLinks, normalizeRoleEntry } from "../utils/dashboardSidebarLinks";
import "../styles/dashboard.css";

const STATUS_OPTIONS = [
  { label: "All statuses", value: "" },
  { label: "To do", value: "todo" },
  { label: "In progress", value: "in_progress" },
  { label: "Blocked", value: "blocked" },
  { label: "Done", value: "done" },
];

const PRIORITY_OPTIONS = [
  { label: "Any priority", value: "" },
  { label: "Urgent", value: "urgent" },
  { label: "High", value: "high" },
  { label: "Normal", value: "normal" },
  { label: "Low", value: "low" },
];

const SORT_OPTIONS = [
  { label: "Due date", value: "dueDate" },
  { label: "Priority", value: "priority" },
  { label: "Newest", value: "createdAt" },
];

const PRIORITY_ORDER = {
  urgent: 3,
  high: 2,
  normal: 1,
  low: 0,
};

const formatDate = (value) => {
  if (!value) return "No due date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const capitalize = (value = "") =>
  value.toString().replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());

export default function TodosPage() {
  const { user, logout } = useUser() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;

  const name = user?.name || user?.email || "User";
  const email = user?.email || "";
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const lowerRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const roleLabel = roles.length ? roles.join(", ") : "Staff";
  const isOwner = lowerRoles.includes("owner");

  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [sortKey, setSortKey] = useState("dueDate");
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [newTodo, setNewTodo] = useState({
    title: "",
    dueDate: "",
    priority: "normal",
    tags: "",
  });
  const [showPageEditor, setShowPageEditor] = useState(false);
  const titleInputRef = useRef(null);
  const [showAddPopup, setShowAddPopup] = useState(false);
  const openAddPopup = () => {
    setNewTodo({
      title: "",
      dueDate: "",
      priority: "normal",
      tags: "",
    });
    setShowAddPopup(true);
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setError("");
        const data = await todoService.fetchTodos();
        if (!cancelled) {
          setTodos(
            Array.isArray(data) ? data.filter((item) => !item?.archived) : []
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Unable to load todos");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [refreshIndex]);

  useEffect(() => {
    if (showAddPopup) {
      requestAnimationFrame(() => titleInputRef.current?.focus());
    }
  }, [showAddPopup]);

  const handleCreateTodo = async () => {
    if (!newTodo.title.trim()) return;
    try {
      await todoService.createTodo({
        title: newTodo.title.trim(),
        dueDate: newTodo.dueDate || undefined,
        priority: newTodo.priority,
        tags: newTodo.tags,
      });
      setNewTodo({
        title: "",
        dueDate: "",
        priority: "normal",
        tags: "",
      });
      setRefreshIndex((prev) => prev + 1);
      setShowAddPopup(false);
    } catch (err) {
      setError(err?.message || "Could not create todo");
    }
  };

  const handleToggle = async (todo) => {
    try {
      const updated = await todoService.toggleTodo(todo._id);
      setTodos((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
    } catch (err) {
      setError(err?.message || "Unable to update todo");
    }
  };

  const handleDelete = async (todoId) => {
    try {
      await todoService.deleteTodo(todoId);
      setTodos((prev) => prev.filter((item) => item._id !== todoId));
    } catch (err) {
      const msg = String(err?.message || "");
      // Back-compat fallback: older backend code used todo.remove(), which fails in newer Mongoose.
      if (msg.toLowerCase().includes("todo.remove is not a function")) {
        try {
          await todoService.updateTodo(todoId, { archived: true });
          setTodos((prev) => prev.filter((item) => item._id !== todoId));
          return;
        } catch (archiveErr) {
          setError(archiveErr?.message || "Unable to delete todo");
          return;
        }
      }
      setError(msg || "Unable to delete todo");
    }
  };

  const reloadTodos = () => {
    setRefreshIndex((prev) => prev + 1);
  };

  const filteredTodos = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return todos.filter((todo) => {
      if (statusFilter && todo.status !== statusFilter) return false;
      if (priorityFilter && todo.priority !== priorityFilter) return false;
      if (needle) {
        const haystack = `${todo.title || ""} ${todo.description || ""}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      if (tagFilter) {
        const matchTag = (todo.tags || []).some((tag) =>
          tag.toLowerCase().includes(tagFilter.trim().toLowerCase())
        );
        if (!matchTag) return false;
      }
      return true;
    });
  }, [todos, statusFilter, priorityFilter, search, tagFilter]);

  const sortedTodos = useMemo(() => {
    const list = [...filteredTodos];
    list.sort((a, b) => {
      const aPinned = a.isPinned ? 1 : 0;
      const bPinned = b.isPinned ? 1 : 0;
      if (aPinned !== bPinned) {
        return bPinned - aPinned;
      }

      switch (sortKey) {
        case "priority": {
          const aScore = PRIORITY_ORDER[a.priority] ?? 0;
          const bScore = PRIORITY_ORDER[b.priority] ?? 0;
          if (aScore !== bScore) return bScore - aScore;
          break;
        }
        case "createdAt": {
          const aCreated = new Date(a.createdAt || 0).getTime();
          const bCreated = new Date(b.createdAt || 0).getTime();
          if (aCreated !== bCreated) return bCreated - aCreated;
          break;
        }
        case "dueDate":
        default: {
          const aDue = a.dueDate ? new Date(a.dueDate).getTime() : Number.POSITIVE_INFINITY;
          const bDue = b.dueDate ? new Date(b.dueDate).getTime() : Number.POSITIVE_INFINITY;
          if (aDue !== bDue) return aDue - bDue;
          break;
        }
      }

      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
    return list;
  }, [filteredTodos, sortKey]);

  const SidebarComponent = () => (
    <Sidebar
      name={name}
      email={email}
      roleLabel={roleLabel}
      links={buildDashboardSidebarLinks(path, lowerRoles)}
      onNavigate={(href) => navigate(href)}
      onLogout={() =>
        logout?.().finally(() => {
          navigate("/login", { replace: true });
        })
      }
    />
  );

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
      <div className="dashboard-header">
        <h1>Todos</h1>
        <p className="muted">Track staff tasks, priorities, and due dates.</p>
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
                  <span aria-hidden="true">↩</span>
                  <span>Back</span>
                </button>
                <h3 className="dashboard-toolbar-title" style={{ margin: 0 }}>
                  Todos
                </h3>
                <input
                  type="search"
                  className="list-filter"
                  placeholder="Search todos"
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
                  onClick={openAddPopup}
                >
                  <span aria-hidden="true">+</span>
                  <span>To-do</span>
                </button>
                <button
                  type="button"
                  className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                  onClick={reloadTodos}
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
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="list-select"
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="list-select"
                >
                  {PRIORITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <select
                  value={sortKey}
                  onChange={(e) => setSortKey(e.target.value)}
                  className="list-select"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      Sort by {option.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  className="list-filter"
                  placeholder="Filter tags"
                  value={tagFilter}
                  onChange={(e) => setTagFilter(e.target.value)}
                />
              </>
            }
          />

          <div className="panel-body panel-body--scroll">
            <div className="todo-list">
            {loading && <p className="muted">Loading todos…</p>}
              {error && !loading && (
                <p className="muted" style={{ color: "#f87171" }}>
                  {error}
                </p>
              )}
              {!loading && !error && sortedTodos.length === 0 && (
                <p className="muted">No todos match the current filters.</p>
              )}

              {sortedTodos.map((todo) => (
                <div className="todo-row" key={todo._id}>
                  <div className="row-main">
                    <span className="row-icon" aria-hidden="true">📝</span>
                    <span className="row-primary">{todo.title}</span>
                    <span className="row-sub">
                      <span>{capitalize(todo.priority || "normal")} priority</span>
                      <span>{formatDate(todo.dueDate)}</span>
                    </span>
                    <span className={`status-chip status-${todo.status}`}>
                      {capitalize(todo.status)}
                    </span>
                    <div className="tag-stack">
                      {(todo.tags || []).map((tag) => (
                        <span className="tag-chip" key={`${todo._id}-${tag}`}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="action-btn"
                      onClick={() => handleToggle(todo)}
                    >
                      {todo.status === "done" ? "Reopen" : "Mark Done"}
                    </button>
                    <button
                      type="button"
                      className="action-btn action-btn--danger"
                      onClick={() => handleDelete(todo._id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}

            </div>
          </div>
        </div>
      </section>

        </div>
      </div>

      {showAddPopup && (
        <div className="admin-popup admin-popup--sm admin-popup--visible">
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>Add Todo</h4>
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
                onClick={() => setShowAddPopup(false)}
                aria-label="Close add todo"
                title="Close"
              >
                <span aria-hidden="true">?</span>
              </button>
            </div>
            <div className="admin-popup__body">
              <form
                id="todo-create-form"
                className="auth-form admin-popup__form"
                onSubmit={(event) => {
                  event.preventDefault();
                  handleCreateTodo();
                }}
              >
                <input
                  type="text"
                  placeholder="Title"
                  value={newTodo.title}
                  ref={titleInputRef}
                  onChange={(e) =>
                    setNewTodo((prev) => ({ ...prev, title: e.target.value }))
                  }
                  required
                />
                <input
                  type="date"
                  value={newTodo.dueDate}
                  onChange={(e) =>
                    setNewTodo((prev) => ({ ...prev, dueDate: e.target.value }))
                  }
                />
                <select
                  value={newTodo.priority}
                  onChange={(e) =>
                    setNewTodo((prev) => ({ ...prev, priority: e.target.value }))
                  }
                >
                  {PRIORITY_OPTIONS.filter((option) => option.value).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Tags (comma separated)"
                  value={newTodo.tags}
                  onChange={(e) =>
                    setNewTodo((prev) => ({ ...prev, tags: e.target.value }))
                  }
                />
              </form>
            </div>
            <div className="admin-popup__footer">
              <button
                type="submit"
                form="todo-create-form"
                className="btn auth-submit admin-cta admin-cta--small"
              >
                Add Todo
              </button>
            </div>
          </div>
        </div>
      )}
      <PageEditorModal
        open={showPageEditor}
        onClose={() => setShowPageEditor(false)}
        defaultPageId="todos"
      />
    </>
  );
}




