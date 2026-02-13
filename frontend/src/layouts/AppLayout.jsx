import React, { useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import MainLayout from "./MainLayout";
import Sidebar from "../components/Sidebar";
import { useUser } from "../context/UserContext";
import { useCustomer } from "../context/CustomerContext";
import { getDashboardLinks, normalizeRoleEntry } from "../utils/dashboardSidebarLinks";

export default function AppLayout() {
  const { user, logout, ownerSettings } = useUser() || {};
  const { customer } = useCustomer() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;

  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const normalizedRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const roleLabel = roles.length ? roles.join(", ") : user ? "Staff" : customer ? "Customer" : "User";
  const name =
    user?.name ||
    user?.email ||
    customer?.name ||
    customer?.email ||
    "User";
  const email = user?.email || customer?.email || "";

  const links = getDashboardLinks({ path, user, customer });
  const enableActionToolbars = ownerSettings?.enableActionToolbars ?? true;
  const enableSortToolbars = ownerSettings?.enableSortToolbars ?? true;
  const enableSearchToolbars = ownerSettings?.enableSearchToolbars ?? true;

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.dataset.actionToolbars = enableActionToolbars ? "on" : "off";
    document.body.dataset.sortToolbars = enableSortToolbars ? "on" : "off";
    document.body.dataset.searchToolbars = enableSearchToolbars ? "on" : "off";

    return () => {
      delete document.body.dataset.actionToolbars;
      delete document.body.dataset.sortToolbars;
      delete document.body.dataset.searchToolbars;
    };
  }, [enableActionToolbars, enableSortToolbars, enableSearchToolbars]);

  const handleLogout = async () => {
    try {
      await logout?.();
    } catch (err) {
      console.error("Logout error", err);
    } finally {
      navigate("/login", { replace: true });
    }
  };

  const SidebarComponent = () => (
    <Sidebar
      name={name}
      email={email}
      roleLabel={roleLabel}
      links={links}
      onNavigate={(href) => navigate(href)}
      onLogout={handleLogout}
    />
  );

  return (
    <MainLayout SidebarComponent={SidebarComponent}>
      <Outlet />
    </MainLayout>
  );
}
