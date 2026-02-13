import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiGet, apiPost } from "../utils/api";

const AuthContext = createContext(null);

const applyThemeTokens = (tokens) => {
  if (!tokens) return;
  const root = document.documentElement;
  Object.entries(tokens).forEach(([key, value]) => {
    root.style.setProperty(`--${key}`, value);
  });
};

const applyModeClass = (mode) => {
  const root = document.documentElement;
  if (mode === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [theme, setTheme] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState(() => localStorage.getItem("ledal_mode") || "dark");

  const loadMe = useCallback(async () => {
    try {
      const data = await apiGet("/api/auth/me");
      setUser(data.user);
      setTheme(data.theme);
      applyThemeTokens(data.theme?.tokens);
    } catch {
      setUser(null);
      setTheme(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    applyModeClass(mode);
    localStorage.setItem("ledal_mode", mode);
  }, [mode]);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const login = async (email, password) => {
    const data = await apiPost("/api/auth/login", { email, password });
    setUser(data.user);
    await loadMe();
  };

  const logout = async () => {
    await apiPost("/api/auth/logout");
    setUser(null);
    setTheme(null);
  };

  const value = useMemo(
    () => ({ user, theme, loading, mode, setMode, login, logout, refresh: loadMe }),
    [user, theme, loading, mode, setMode, login, logout, loadMe]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
