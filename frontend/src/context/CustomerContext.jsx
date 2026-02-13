import React, { createContext, useState, useEffect, useContext } from "react";
import { useToasts } from "./ToastContext";
import axiosInstance from "../services/axiosInstance";

const CustomerContext = createContext();

export function useCustomer() {
  return useContext(CustomerContext);
}

export function CustomerProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const { addToast } = useToasts();

  async function fetchMe() {
    setLoading(true);
    try {
      const response = await axiosInstance.get("/api/customers/auth/me");
      setCustomer(response.data?.customer || null);
    } catch (err) {
      if (err?.response?.status === 401) {
        setCustomer(null);
        setLoading(false);
        return;
      }
      console.error("fetchMe customer error", err);
      addToast({ message: "Unable to fetch customer profile.", type: "error" });
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }

  async function login(email, password) {
    setLoading(true);
    setAuthError(null);
    try {
      await axiosInstance.post(
        "/api/customers/auth/login",
        { email, password },
        {
          headers: { "Content-Type": "application/json" },
        }
      );
      await fetchMe();
      return true;
    } catch (error) {
      const serverMessage =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        "Login failed";
      console.error(
        "customer login error",
        serverMessage,
        error?.response?.data ?? error
      );
      setAuthError(serverMessage);
      setCustomer(null);
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    setLoading(true);
    try {
      await axiosInstance.post("/api/customers/auth/logout");
      try {
        window.location.href = "/customer/login";
      } catch (ignoredError) {
        // ignore
      }
    } catch (err) {
      console.error("customer logout error", err);
    } finally {
      setCustomer(null);
      setLoading(false);
    }
  }

  const value = {
    customer,
    loading,
    authError,
    login,
    logout,
    isAuthenticated: !!customer,
  };

  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}
