export const THEME_STORAGE_KEY = "app-theme";

export const DEFAULT_THEME_SETTINGS = {
  defaultMode: "dark",
  defaultTheme: "slate",
  allowUserOverride: true,
};

export const THEME_MODES = ["system", "light", "dark"];
export const THEME_PALETTES = ["slate", "teal", "orange", "purple"];

export const normalizeMode = (value) => {
  const next = typeof value === "string" ? value.toLowerCase().trim() : "";
  return THEME_MODES.includes(next) ? next : DEFAULT_THEME_SETTINGS.defaultMode;
};

export const normalizeTheme = (value) => {
  const next = typeof value === "string" ? value.toLowerCase().trim() : "";
  return THEME_PALETTES.includes(next) ? next : DEFAULT_THEME_SETTINGS.defaultTheme;
};

export const getSystemMode = () => {
  if (typeof window === "undefined" || !window.matchMedia) {
    return "dark";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

export const readStoredTheme = () => {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const mode = normalizeMode(parsed?.mode);
    const theme = normalizeTheme(parsed?.theme);
    return { mode, theme };
  } catch (err) {
    return null;
  }
};

export const writeStoredTheme = (value) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(value));
  } catch (err) {
    // no-op
  }
};

export const clearStoredTheme = () => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
  } catch (err) {
    // no-op
  }
};

export const applyThemeToDocument = ({ modePreference, theme, effectiveMode }) => {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const safeMode = normalizeMode(modePreference);
  const safeTheme = normalizeTheme(theme);
  const resolvedMode = effectiveMode || (safeMode === "system" ? getSystemMode() : safeMode);
  root.dataset.theme = safeTheme;
  root.dataset.mode = resolvedMode;
  root.dataset.modePreference = safeMode;
  root.style.colorScheme = resolvedMode;
};

export const applyThemeBootstrap = () => {
  const stored = readStoredTheme();
  const mode = stored?.mode || DEFAULT_THEME_SETTINGS.defaultMode;
  const theme = stored?.theme || DEFAULT_THEME_SETTINGS.defaultTheme;
  const effectiveMode = mode === "system" ? getSystemMode() : mode;
  applyThemeToDocument({ modePreference: mode, theme, effectiveMode });
};
