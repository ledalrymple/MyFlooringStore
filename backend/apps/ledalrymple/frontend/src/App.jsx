import { Navigate, Route, Routes, NavLink } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Events from "./pages/Events";
import Grocery from "./pages/Grocery";
import Todos from "./pages/Todos";
import Notes from "./pages/Notes";
import Settings from "./pages/Settings";
import Admin from "./pages/Admin";

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page-shell">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function OwnerOnly({ children }) {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role !== "owner") return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  const { user, logout } = useAuth();
  return (
    <div className="app-shell">
      {user && (
        <nav className="navbar">
          <div className="navbar-inner">
            <div style={{ fontWeight: 700 }}>Ledalrymple Hub</div>
            <div className="nav-links">
              <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/dashboard">Dashboard</NavLink>
              <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/events">Events</NavLink>
              <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/grocery">Grocery</NavLink>
              <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/todos">Todos</NavLink>
              <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/notes">Notes</NavLink>
              <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/settings">Settings</NavLink>
              {user.role === "owner" && (
                <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/admin">Admin</NavLink>
              )}
            </div>
            <button className="btn ghost" onClick={logout}>Logout</button>
          </div>
        </nav>
      )}
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <Dashboard />
            </RequireAuth>
          }
        />
        <Route
          path="/events"
          element={
            <RequireAuth>
              <Events />
            </RequireAuth>
          }
        />
        <Route
          path="/grocery"
          element={
            <RequireAuth>
              <Grocery />
            </RequireAuth>
          }
        />
        <Route
          path="/todos"
          element={
            <RequireAuth>
              <Todos />
            </RequireAuth>
          }
        />
        <Route
          path="/notes"
          element={
            <RequireAuth>
              <Notes />
            </RequireAuth>
          }
        />
        <Route
          path="/settings"
          element={
            <RequireAuth>
              <Settings />
            </RequireAuth>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAuth>
              <OwnerOnly>
                <Admin />
              </OwnerOnly>
            </RequireAuth>
          }
        />
        <Route path="/" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
      </Routes>
    </div>
  );
}
