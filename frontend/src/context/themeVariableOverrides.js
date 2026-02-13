export const THEME_VARIABLE_OVERRIDES_KEY = "app-theme-variables";
const THEME_VARIABLE_OVERRIDES_VERSION = 2;

export const THEME_VARIABLE_KEYS = [
  "--color-text",
  "--color-border",
  "--color-title",
  "--button-gradient-start",
  "--button-gradient-end",
  "--button-gradient-angle",
  "--button-radius",
  "--button-shadow",
  "--navbar-gradient-angle",
  "--navbar-gradient-start",
  "--navbar-gradient-end",
  "--navbar-text",
  "--navbar-link",
  "--navbar-link-hover",
  "--navbar-link-active",
  "--navbar-border",
  "--navbar-title",
  "--navbar-title-size",
  "--navbar-title-weight",
  "--navbar-title-letter-spacing",
  "--navbar-height",
  "--panel-bg",
  "--panel-border",
  "--panel-radius",
  "--panel-shadow",
  "--dashboard-main-gradient-angle",
  "--dashboard-main-gradient-start",
  "--dashboard-main-gradient-end",
  "--dashboard-main-padding-x",
  "--dashboard-main-padding-y",
  "--dashboard-header-bg-start",
  "--dashboard-header-bg-end",
  "--dashboard-header-border",
  "--dashboard-header-radius",
  "--dashboard-header-height",
  "--dashboard-title-color",
  "--dashboard-title-size",
  "--dashboard-title-weight",
  "--dashboard-title-letter-spacing",
  "--input-bg",
  "--input-border",
  "--input-text",
  "--input-placeholder",
  "--input-radius",
  "--input-height",
  "--input-shadow",
  "--accent-chip-bg",
  "--accent-chip-border",
  "--accent-chip-text",
  "--accent-chip-radius",
  "--accent-chip-shadow",
  "--status-success-bg",
  "--status-success-border",
  "--status-success-text",
  "--status-warning-bg",
  "--status-warning-border",
  "--status-warning-text",
  "--status-danger-bg",
  "--status-danger-border",
  "--status-danger-text",
  "--status-pill-radius",
  "--status-pill-shadow",
  "--app-bg-start",
  "--app-bg-mid",
  "--app-bg-end",
  "--sidebar-card-bg",
  "--sidebar-card-border",
  "--sidebar-name",
  "--sidebar-role",
  "--sidebar-nav-bg",
  "--sidebar-section-text",
  "--sidebar-divider",
  "--sidebar-link",
  "--sidebar-link-hover-bg",
  "--sidebar-link-active-bg",
  "--sidebar-sublink",
  "--sidebar-sublink-hover-bg",
  "--sidebar-sublink-active-bg",
  "--template-border-width",
  "--template-border-style",
  "--template-border-alpha",
  "--template-border-color",
];

const isBrowser = () => typeof window !== "undefined";

export const readThemeVariableOverrides = () => {
  if (!isBrowser()) return {};
  try {
    const raw = window.localStorage.getItem(THEME_VARIABLE_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    let source = parsed;
    if (
      parsed.version === THEME_VARIABLE_OVERRIDES_VERSION &&
      parsed.overrides &&
      typeof parsed.overrides === "object"
    ) {
      source = parsed.overrides;
    } else {
      const legacyKeys = Object.keys(parsed);
      // Legacy snapshots were full computed-style dumps that break mode/palette behavior.
      if (legacyKeys.length > 25) {
        try {
          window.localStorage.removeItem(THEME_VARIABLE_OVERRIDES_KEY);
        } catch {
          // no-op
        }
        return {};
      }
    }
    const sanitized = {};
    Object.entries(source).forEach(([key, value]) => {
      if (!THEME_VARIABLE_KEYS.includes(key)) return;
      if (typeof value !== "string") return;
      sanitized[key] = value;
    });
    return sanitized;
  } catch {
    return {};
  }
};

export const writeThemeVariableOverrides = (overrides) => {
  if (!isBrowser()) return;
  const sanitized = {};
  Object.entries(overrides || {}).forEach(([key, value]) => {
    if (!THEME_VARIABLE_KEYS.includes(key)) return;
    if (typeof value !== "string") return;
    const trimmed = value.trim();
    if (!trimmed) return;
    sanitized[key] = trimmed;
  });
  try {
    window.localStorage.setItem(
      THEME_VARIABLE_OVERRIDES_KEY,
      JSON.stringify({
        version: THEME_VARIABLE_OVERRIDES_VERSION,
        overrides: sanitized,
      })
    );
  } catch {
    // no-op
  }
};

export const applyThemeVariableOverrides = (overrides) => {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const source = overrides || {};
  THEME_VARIABLE_KEYS.forEach((key) => {
    const value = source[key];
    if (typeof value === "string" && value.trim()) {
      root.style.setProperty(key, value.trim());
      return;
    }
    root.style.removeProperty(key);
  });
};
