import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import api from "../utils/api";
import {
  DEFAULT_THEME_SETTINGS,
  applyThemeToDocument,
  clearStoredTheme,
  getSystemMode,
  normalizeMode,
  normalizeTheme,
  readStoredTheme,
  writeStoredTheme,
} from "./themeUtils";
import {
  applyThemeVariableOverrides,
  readThemeVariableOverrides,
} from "./themeVariableOverrides";

const ThemeContext = createContext(null);

export const ThemeProvider = ({ children }) => {
  const [globalSettings, setGlobalSettings] = useState(DEFAULT_THEME_SETTINGS);
  const [userOverride, setUserOverride] = useState(() => readStoredTheme());
  const [globalPreview, setGlobalPreview] = useState(null);
  const [systemMode, setSystemMode] = useState(getSystemMode());

  useEffect(() => {
    let active = true;
    const loadThemeSettings = async () => {
      try {
        const res = await api.get("/api/theme");
        if (!active) return;
        const next = {
          defaultMode: normalizeMode(res?.data?.defaultMode),
          defaultTheme: normalizeTheme(res?.data?.defaultTheme),
          allowUserOverride:
            typeof res?.data?.allowUserOverride === "boolean"
              ? res.data.allowUserOverride
              : DEFAULT_THEME_SETTINGS.allowUserOverride,
        };
        setGlobalSettings(next);
        if (!next.allowUserOverride) {
          setUserOverride(null);
          clearStoredTheme();
        }
      } catch (err) {
        if (process.env.NODE_ENV !== "production") {
          console.error("Failed to load theme settings", err);
        }
      }
    };
    loadThemeSettings();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event) => {
      setSystemMode(event.matches ? "dark" : "light");
    };
    if (media.addEventListener) {
      media.addEventListener("change", handleChange);
    } else {
      media.addListener(handleChange);
    }
    return () => {
      if (media.removeEventListener) {
        media.removeEventListener("change", handleChange);
      } else {
        media.removeListener(handleChange);
      }
    };
  }, []);

  const allowUserOverride = globalSettings.allowUserOverride;
  const resolvedMode = globalPreview?.mode
    ? normalizeMode(globalPreview.mode)
    : allowUserOverride && userOverride?.mode
      ? userOverride.mode
      : globalSettings.defaultMode;
  const resolvedTheme = globalPreview?.theme
    ? normalizeTheme(globalPreview.theme)
    : allowUserOverride && userOverride?.theme
      ? userOverride.theme
      : globalSettings.defaultTheme;
  const effectiveMode = resolvedMode === "system" ? systemMode : resolvedMode;

  useEffect(() => {
    applyThemeToDocument({
      modePreference: resolvedMode,
      theme: resolvedTheme,
      effectiveMode,
    });
    // While admin is previewing mode/palette, render pure theme defaults.
    // Persisted overrides are reapplied after preview is cleared or saved.
    applyThemeVariableOverrides(globalPreview ? {} : readThemeVariableOverrides());
  }, [resolvedMode, resolvedTheme, effectiveMode, globalPreview]);

  const setUserPreference = (next) => {
    if (!allowUserOverride) return;
    const updated = {
      mode: normalizeMode(next?.mode ?? resolvedMode),
      theme: normalizeTheme(next?.theme ?? resolvedTheme),
    };
    setUserOverride(updated);
    writeStoredTheme(updated);
  };

  const setMode = (mode) => setUserPreference({ mode });
  const setTheme = (theme) => setUserPreference({ theme });
  const clearUserPreference = () => {
    setUserOverride(null);
    clearStoredTheme();
  };

  const setGlobalThemeSettings = (next) => {
    const updated = {
      defaultMode: normalizeMode(next?.defaultMode ?? globalSettings.defaultMode),
      defaultTheme: normalizeTheme(next?.defaultTheme ?? globalSettings.defaultTheme),
      allowUserOverride:
        typeof next?.allowUserOverride === "boolean"
          ? next.allowUserOverride
          : globalSettings.allowUserOverride,
    };
    setGlobalSettings(updated);
    setGlobalPreview(null);
    if (!updated.allowUserOverride) {
      setUserOverride(null);
      clearStoredTheme();
    }
  };

  const setGlobalThemePreview = (next) => {
    const preview = {
      mode: normalizeMode(next?.defaultMode ?? next?.mode ?? globalSettings.defaultMode),
      theme: normalizeTheme(next?.defaultTheme ?? next?.theme ?? globalSettings.defaultTheme),
    };
    setGlobalPreview(preview);
  };

  const clearGlobalThemePreview = () => {
    setGlobalPreview(null);
  };

  const value = useMemo(
    () => ({
      mode: resolvedMode,
      theme: resolvedTheme,
      effectiveMode,
      allowUserOverride,
      globalSettings,
      setMode,
      setTheme,
      setUserPreference,
      clearUserPreference,
      setGlobalThemeSettings,
      setGlobalThemePreview,
      clearGlobalThemePreview,
    }),
    [
      resolvedMode,
      resolvedTheme,
      effectiveMode,
      allowUserOverride,
      globalSettings,
      globalPreview,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);
