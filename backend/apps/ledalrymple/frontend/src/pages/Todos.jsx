import { useEffect, useState } from "react";
import { apiGet, apiPost } from "../utils/api";
import PopupTemplate from "../components/layout/PopupTemplate";
import { PageShell, PageStack, PageHeader } from "../components/layout/PageShell";

export default function Todos() {
  const [todos, setTodos] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");

  const load = async () => {
    const data = await apiGet("/api/todos");
    setTodos(data);
  };

  useEffect(() => {
    load();
  }, []);

  const createTodo = async (e) => {
    e.preventDefault();
    await apiPost("/api/todos", { title });
    setTitle("");
    setShowCreate(false);
    load();
  };

  const toggleTodo = async (id) => {
    await apiPost(`/api/todos/${id}/toggle`);
    load();
  };

  return (
    <PageShell>
      <PageStack>
        <PageHeader
          title="Todos"
          subtitle="Shared household task list."
          actions={<button className="btn primary" onClick={() => setShowCreate(true)}>New Task</button>}
        />
        <div className="card">
          <ul style={{ margin: 0, paddingLeft: "1.2rem" }}>
            {todos.map((t) => (
              <li key={t._id} style={{ marginBottom: "0.5rem" }}>
                <span style={{ marginRight: "0.5rem" }}>{t.title}</span>
                <button className="btn ghost" type="button" onClick={() => toggleTodo(t._id)}>
                  {t.completed ? "Undo" : "Complete"}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </PageStack>

      <PopupTemplate
        visible={showCreate}
        title="New Todo"
        onClose={() => setShowCreate(false)}
        actions={
          <>
            <button className="btn ghost" type="button" onClick={() => setShowCreate(false)}>Cancel</button>
            <button className="btn primary" type="submit" form="todo-form">Add</button>
          </>
        }
      >
        <form id="todo-form" onSubmit={createTodo} style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          <input className="input" placeholder="Task title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </form>
      </PopupTemplate>
    </PageShell>
  );
}
