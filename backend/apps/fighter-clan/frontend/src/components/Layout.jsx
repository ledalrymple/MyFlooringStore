import { NavLink, Outlet } from 'react-router-dom';

const navItems = [
  { to: '/war/overview', label: 'Overview' },
  { to: '/war/bases', label: 'Bases' },
  { to: '/war/events', label: 'Events' },
  { to: '/war/notes', label: 'Notes' },
  { to: '/war/recurring', label: 'Recurring' },
  { to: '/war/activity', label: 'Activity' },
  { to: '/war/tools', label: 'Tools' },
];

export default function Layout() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">FC</div>
          <div>
            <div className="brand-title">FighterClan</div>
            <div className="brand-sub">War Commander</div>
          </div>
        </div>
        <nav className="nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `nav-link${isActive ? ' active' : ''}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <a className="button ghost" href="/login/">
            Switch user
          </a>
        </div>
      </aside>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
