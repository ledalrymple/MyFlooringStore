// frontend/src/layouts/MainLayout.jsx
import React, { useEffect } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

/**
 * MainLayout
 * - Used for dashboard, login, portal, and most internal pages.
 * - Provides:
 *    - Global navbar at the top
 *    - A sidebar area on the left
 *    - Main content area on the right
 *    - Footer at the bottom
 *
 * Layout styling is controlled by:
 *  - src/styles/dashboard.css
 *  - src/index.css
 *  - src/global.css
 */
export default function MainLayout({ children, SidebarComponent }) {
  const Sidebar = SidebarComponent;
  const hasSidebar = Boolean(Sidebar);
  const shellClass = `dashboard-shell${hasSidebar ? "" : " dashboard-shell--no-sidebar"}`;
  const wrapperClass = `app-wrapper${hasSidebar ? " app-wrapper--dashboard" : ""}`;

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    document.body.dataset.dashboardShell = "on";
    document.body.dataset.hasDashboardSidebar = hasSidebar ? "on" : "off";
    return () => {
      delete document.body.dataset.dashboardShell;
      delete document.body.dataset.hasDashboardSidebar;
    };
  }, [hasSidebar]);

  return (
    <div id="layout-root" className={wrapperClass}>
      {/* Global navigation */}
      <Navbar />

      {/* Core shell: sidebar + main content */}
      <div className={shellClass}>
        {/* Sidebar */}
        {hasSidebar && (
          <aside className="dashboard-sidebar">
            <Sidebar />
          </aside>
        )}

        {/* Main page content */}
        <main className="dashboard-main">{children}</main>
      </div>

      {/* Footer */}
      <Footer />
    </div>
  );
}
