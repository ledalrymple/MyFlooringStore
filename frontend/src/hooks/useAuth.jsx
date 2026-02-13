import React, { createContext, useState, useEffect, useContext } from "react";
import { useToasts } from "./ToastContext";
import { fetchOwnerSettings } from "../services/ownerService";
import axiosInstance from "../services/axiosInstance";

const UserContext = createContext();

export function useUser() {
  return useContext(UserContext);
}

export function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [ownerSettings, setOwnerSettings] = useState(null);
  const { addToast } = useToasts();
  const isFighterClanHost =
    typeof window !== "undefined" &&
    ["fighter-clan.com", "www.fighter-clan.com"].includes(window.location.hostname);

  // Restore session on load
  async function fetchMe() {
    if (isFighterClanHost) {
      setUser(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const response = await axiosInstance.get("/api/users/auth/me");
      setUser(response.data?.user || null);
    } catch (err) {
      if (err?.response?.status === 401) {
        // Unauthorized: just clear user, no toast
        setUser(null);
        return;
      }
      console.error("fetchMe error", err);
      addToast({ message: "Unable to fetch user profile.", type: "error" });
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;

    async function loadOwnerSettings() {
      if (!user) {
        setOwnerSettings(null);
        return;
      }

      try {
        const data = await fetchOwnerSettings();
        if (active) {
          setOwnerSettings(data);
        }
      } catch (err) {
        console.warn("Failed to load owner settings", err);
        if (active) {
          setOwnerSettings(null);
        }
      }
    }

    loadOwnerSettings();

    return () => {
      active = false;
    };
  }, [user]);

  async function refreshOwnerSettings() {
    if (!user) {
      setOwnerSettings(null);
      return;
    }
    try {
      const data = await fetchOwnerSettings();
      setOwnerSettings(data);
    } catch (err) {
      console.warn("Failed to refresh owner settings", err);
    }
  }

  // Login
  async function login(email, password) {
    if (isFighterClanHost) {
      setAuthError("Use fighter-clan.com login on this domain.");
      return false;
    }
    setLoading(true);
    setAuthError(null);
    try {
      const response = await axiosInstance.post("/api/users/auth/login", {
        email,
        password,
      });

      if (!response?.data?.user) {
        setAuthError(response?.data?.message || "Login failed");
        return false;
      }

      setUser(response.data.user || null);
      return true;
    } catch (err) {
      console.error("login error", err);
      setAuthError(err?.response?.data?.message || "Login failed");
      return false;
    } finally {
      setLoading(false);
    }
  }

  // Register
  async function register({ email, password, name }) {
    if (isFighterClanHost) {
      setAuthError("Use fighter-clan.com login on this domain.");
      return false;
    }
    setLoading(true);
    setAuthError(null);
    try {
      const response = await axiosInstance.post("/api/users/auth/register", {
        email,
        password,
        name,
      });

      if (!response?.data?.user) {
        setAuthError(response?.data?.message || "Registration failed");
        return false;
      }

      setUser(response.data.user || null);
      return true;
    } catch (err) {
      console.error("register error", err);
      setAuthError(err?.response?.data?.message || "Registration failed");
      return false;
    } finally {
      setLoading(false);
    }
  }

  // Logout (no hard redirect — let callers decide navigation)
  async function logout() {
    if (isFighterClanHost) {
      setUser(null);
      setAuthError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      await axiosInstance.post("/api/users/auth/logout");
    } catch (err) {
      console.error("logout error", err);
    } finally {
      setUser(null);
      setAuthError(null);
      setLoading(false);
    }
  }

  const value = {
    user,
    loading,
    authError,
    ownerSettings,
    refreshOwnerSettings,
    login,
    register,
    logout,
    refreshUser: fetchMe,
    isAuthenticated: !!user,
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

