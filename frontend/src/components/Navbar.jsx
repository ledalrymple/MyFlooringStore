import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useUser } from "../context/UserContext";
import { normalizeRoleEntry } from "../utils/dashboardSidebarLinks";
import "./GlobalNav.css";

export default function NavBar() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useUser() || {};
  const path = location.pathname;
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const normalizedRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const isOwner = normalizedRoles.includes("owner");

  const MAIN_SITE = "https://www.734floors.com";

  const handleLogout = async (e) => {
    e?.preventDefault();
    try {
      await logout?.();
    } catch (err) {
      console.error("Navbar logout error", err);
    } finally {
      setOpen(false);
      navigate("/login", { replace: true });
    }
  };

  const closeMenu = () => setOpen(false);

  const isActive = (href) => path === href || path.startsWith(href + "/");

  return (
    <nav className="global-nav">
      <a href={MAIN_SITE} className="nav-logo">
        734 Floors
      </a>

      <button
        type="button"
        className="menu-toggle"
        aria-label="Toggle navigation"
        onClick={() => setOpen(!open)}
      >
        ☰
      </button>

      <ul className={`nav-links ${open ? "open" : ""}`}>
        {!isAuthenticated && (
          <li>
            <Link
              to="/login"
              className={isActive("/login") ? "active" : ""}
              onClick={closeMenu}
            >
              Login
            </Link>
          </li>
        )}

        {isAuthenticated && (
          <>
            {/* Scheduler */}
            {isAuthenticated && (
              <li>
                <Link
                  to="/dashboard/scheduler"
                  className={isActive("/dashboard/scheduler") ? "active" : ""}
                  onClick={closeMenu}
                >
                  Scheduler
                </Link>
              </li>
            )}

            {/* Todo */}
            {isAuthenticated && (
              <li>
                <Link
                  to="/dashboard/todos"
                  className={isActive("/dashboard/todos") ? "active" : ""}
                  onClick={closeMenu}
                >
                  Todo
                </Link>
              </li>
            )}

            {/* Profile */}
            {isAuthenticated && (
              <li>
                <Link
                  to="/profile"
                  className={isActive("/profile") ? "active" : ""}
                  onClick={closeMenu}
                >
                  Profile
                </Link>
              </li>
            )}

            {/* Logout */}
            <li>
              <a
                href="#logout"
                className="nav-links-logout"
                onClick={handleLogout}
              >
                Logout
              </a>
            </li>
          </>
        )}
      </ul>
    </nav>
  );
}
