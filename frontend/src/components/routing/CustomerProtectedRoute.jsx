import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useCustomer } from "../../context/CustomerContext";

export default function CustomerProtectedRoute({ children }) {
  const { customer, loading, isAuthenticated } = useCustomer();
  const location = useLocation();

  if (loading) return <div className="p-4">Loading...</div>;
  if (!isAuthenticated) return <Navigate to="/customer/login" state={{ from: location }} replace />;

  return children;
}
