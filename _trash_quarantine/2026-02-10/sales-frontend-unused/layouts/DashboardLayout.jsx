import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "./MainLayout";
import Sidebar from "../components/Sidebar";
import { useUser } from "../context/UserContext";
import { useCustomer } from "../context/CustomerContext";
import { getDashboardLinks, normalizeRoleEntry } from "../utils/dashboardSidebarLinks";

export default function DashboardLayout({ children }) {
  const { user, logout } = useUser() || {};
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
      {children}
    </MainLayout>
  );
}
