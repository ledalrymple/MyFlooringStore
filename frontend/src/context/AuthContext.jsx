import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import axiosInstance from "../services/axiosInstance";

// LEGACY - do not use in live app
const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState({
    loading: true,
    isAuthenticated: false,
    actor: null,      // "user" | "customer" | null
    profile: null,    // object from /me
  });

  // Attempt to fetch current session (cookie-based)
  const fetchMe = useCallback(async () => {
    try {
      // Try user first
      try {
        const userRes = await axiosInstance.get("/api/users/me");
        if (userRes?.data) {
          setAuth({ loading: false, isAuthenticated: true, actor: "user", profile: userRes.data });
          return;
        }
      } catch (err) {
        if (err?.status === 401) { setAuth({ loading: false, isAuthenticated: false, actor: null, profile: null }); return; }
        // ignore and try customer next
      }

      // Then customer
      try {
        const custRes = await axiosInstance.get("/api/customers/me");
        if (custRes?.data) {
          setAuth({ loading: false, isAuthenticated: true, actor: "customer", profile: custRes.data });
          return;
        }
      } catch (err) {
        if (err?.status === 401) { setAuth({ loading: false, isAuthenticated: false, actor: null, profile: null }); return; }
        // ignore
      }

      setAuth({ loading: false, isAuthenticated: false, actor: null, profile: null });
    } catch {
      setAuth({ loading: false, isAuthenticated: false, actor: null, profile: null });
    }
  }, []);

  // role: "user" | "customer"
  const login = async ({ email, password, role, remember }) => {
    const endpoint = role === "customer" ? "/api/customers/login" : "/api/users/login";
    const res = await axiosInstance.post(endpoint, { email, password, remember }); // backend can set longer cookie if remember=true

    // After cookie set, fetch profile via /me
    if (role === "customer") {
      const me = await axiosInstance.get("/api/customers/me");
      setAuth({ loading: false, isAuthenticated: true, actor: "customer", profile: me.data });
    } else {
      const me = await axiosInstance.get("/api/users/me");
      setAuth({ loading: false, isAuthenticated: true, actor: "user", profile: me.data });
    }
    return res.data; // return for caller decisions if needed
  };

  const logout = async () => {
    try {
      // try both; whichever succeeds clears its cookie
      await Promise.allSettled([axiosInstance.post("/api/users/logout"), axiosInstance.post("/api/customers/logout")]);
    } finally {
      const actor = auth?.actor;
      setAuth({ loading: false, isAuthenticated: false, actor: null, profile: null });
      // redirect to appropriate login page after clearing auth
      try {
        if (actor === "customer") {
          window.location.replace("/customer/login");
        } else {
          window.location.replace("/login");
        }
      } catch (ignoredError) {
        // ignore
      }
    }
  };

  return (
    <AuthContext.Provider value={{ auth, login, logout, fetchMe }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
