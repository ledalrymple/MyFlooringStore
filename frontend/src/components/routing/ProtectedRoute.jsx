import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useUser } from "../../context/UserContext";
import { normalizeRoleEntry } from "../../utils/dashboardSidebarLinks";

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const location = useLocation();
  const { user, isAuthenticated } = useUser() || {};

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const normalizedAllowedRoles = allowedRoles
      .map((role) => normalizeRoleEntry(role))
      .filter(Boolean);
    if (normalizedAllowedRoles.length > 0) {
      const normalizedUserRoles = (Array.isArray(user.roles) ? user.roles : [])
        .map((roleEntry) => normalizeRoleEntry(roleEntry))
        .filter(Boolean);

      const hasAllowedRole = normalizedUserRoles.some((role) =>
        normalizedAllowedRoles.includes(role)
      );

      if (!hasAllowedRole) {
        return <Navigate to="/dashboard" replace />;
      }
    }
  }

  return children;
}
