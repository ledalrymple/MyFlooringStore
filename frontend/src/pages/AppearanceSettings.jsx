import { useEffect, useMemo, useRef, useState } from "react";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { normalizeRoleEntry } from "../utils/dashboardSidebarLinks";
import { fetchAdminThemeSettings, updateAdminThemeSettings } from "../services/themeService";
import { fetchOwnerSettings, updateOwnerSettings } from "../services/ownerService";
import {
  THEME_VARIABLE_KEYS,
  applyThemeVariableOverrides,
  readThemeVariableOverrides,
  writeThemeVariableOverrides,
} from "../context/themeVariableOverrides";
import "../styles/dashboard.css";

const DEFAULT_FORM = {
  defaultMode: "dark",
  defaultTheme: "slate",
  allowUserOverride: true,
};

const DEFAULT_TOOLBAR_SETTINGS = {
  enableActionToolbars: true,
  enableSortToolbars: true,
  enableSearchToolbars: true,
  enableMeasurementModule: true,
  enablePurchasingModule: true,
  enableCustomerPortal: true,
};

const PALETTE_CONTROLLED_VARIABLE_KEYS = [
  "--app-bg-start",
  "--app-bg-mid",
  "--app-bg-end",
  "--navbar-gradient-start",
  "--navbar-gradient-end",
  "--navbar-border",
  "--navbar-title",
  "--panel-bg",
  "--panel-border",
  "--sidebar-bg",
  "--sidebar-border",
  "--sidebar-card-bg",
  "--sidebar-card-border",
  "--sidebar-nav-bg",
  "--sidebar-link-hover-bg",
  "--sidebar-link-active-bg",
  "--sidebar-sublink-hover-bg",
  "--sidebar-sublink-active-bg",
  "--input-bg",
  "--input-border",
  "--input-placeholder",
  "--dashboard-gradient-start",
  "--dashboard-gradient-end",
  "--dashboard-main-gradient-start",
  "--dashboard-main-gradient-end",
  "--dashboard-header-bg-start",
  "--dashboard-header-bg-end",
  "--dashboard-header-border",
  "--dashboard-title-color",
];

const STATUS_POPUP_CONFIG = {
  success: {
    label: "Success",
    bgKey: "successBg",
    borderKey: "successBorder",
    textKey: "successText",
  },
  warning: {
    label: "Warning",
    bgKey: "warningBg",
    borderKey: "warningBorder",
    textKey: "warningText",
  },
  danger: {
    label: "Danger",
    bgKey: "dangerBg",
    borderKey: "dangerBorder",
    textKey: "dangerText",
  },
};

export default function AppearanceSettings() {
  const { user, refreshOwnerSettings } = useUser() || {};
  const {
    globalSettings,
    setGlobalThemeSettings,
    clearUserPreference,
    setGlobalThemePreview,
    clearGlobalThemePreview,
  } = useTheme() || {};

  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const lowerRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const isOwner = lowerRoles.includes("owner");
  const isAdmin = lowerRoles.includes("admin");
  const canManageTheme = isOwner || isAdmin;

  const [form, setForm] = useState({
    ...DEFAULT_FORM,
    ...(globalSettings || {}),
  });
  const [toolbarSettings, setToolbarSettings] = useState(DEFAULT_TOOLBAR_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toolbarSaving, setToolbarSaving] = useState(false);
  const [variablesSaving, setVariablesSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const messageTimerRef = useRef(null);
  const savedThemeSettingsRef = useRef(DEFAULT_FORM);
  const previewDirtyRef = useRef(false);
  const clearPreviewRef = useRef(clearGlobalThemePreview);
  const [showPopup, setShowPopup] = useState(false);
  const [detailPopup, setDetailPopup] = useState(null);
  const [navbarPopup, setNavbarPopup] = useState(false);
  const [surfacePopup, setSurfacePopup] = useState(false);
  const [dashboardPopup, setDashboardPopup] = useState(false);
  const [titlePopup, setTitlePopup] = useState(false);
  const [siteTitlePopup, setSiteTitlePopup] = useState(false);
  const [inputPopup, setInputPopup] = useState(false);
  const [accentPopup, setAccentPopup] = useState(false);
  const [statusPopup, setStatusPopup] = useState(false);
  const [statusPopupTarget, setStatusPopupTarget] = useState("success");
  const [backgroundPopup, setBackgroundPopup] = useState(false);
  const [sidebarPopup, setSidebarPopup] = useState(false);
  const [sidebarPopupTarget, setSidebarPopupTarget] = useState("main");
  const [borderPopup, setBorderPopup] = useState(false);
  const [textPopup, setTextPopup] = useState(false);
  const [isBorderHoverActive, setIsBorderHoverActive] = useState(false);
  const [userCardPopup, setUserCardPopup] = useState(false);
  const [buttonGradient, setButtonGradient] = useState({
    angle: 90,
    start: "#4f8dff",
    end: "#38bdf8",
  });
  const [buttonRadius, setButtonRadius] = useState(6);
  const [buttonShadow, setButtonShadow] = useState("none");
  const [navbarSettings, setNavbarSettings] = useState({
    angle: 90,
    start: "#0b1b3a",
    end: "#142b5a",
    text: "#e2e8f0",
    link: "#e2e8f0",
    hover: "#38bdf8",
    active: "#38bdf8",
    border: "#334155",
    title: "#38bdf8",
    titleSize: 1.2,
    titleWeight: 700,
    titleSpacing: 0.01,
    height: 60,
  });
  const [surfaceSettings, setSurfaceSettings] = useState({
    background: "#111827",
    border: "#1f2937",
    radius: 12,
    shadow: "soft",
  });
  const [dashboardSettings, setDashboardSettings] = useState({
    angle: 160,
    start: "#1f2937",
    end: "#0f172a",
    paddingX: 0.9,
    paddingY: 0.75,
    headerStart: "#0f172a",
    headerEnd: "#111827",
    headerBorder: "#334155",
    headerRadius: 16,
    headerHeight: 66,
    titleColor: "#e2e8f0",
    titleSize: 1.25,
    titleWeight: 700,
    titleSpacing: 0.01,
  });
  const [inputSettings, setInputSettings] = useState({
    background: "#111827",
    border: "#334155",
    text: "#e2e8f0",
    placeholder: "#94a3b8",
    radius: 8,
    height: 36,
    shadow: "none",
  });
  const [accentSettings, setAccentSettings] = useState({
    background: "#38bdf8",
    border: "#38bdf8",
    text: "#0b1b3a",
    radius: 999,
    shadow: "none",
  });
  const [statusSettings, setStatusSettings] = useState({
    successBg: "#22c55e",
    successBorder: "#22c55e",
    successText: "#0b1b3a",
    warningBg: "#f59e0b",
    warningBorder: "#f59e0b",
    warningText: "#0b1b3a",
    dangerBg: "#ef4444",
    dangerBorder: "#ef4444",
    dangerText: "#0b1b3a",
    radius: 999,
    shadow: "none",
  });
  const [backgroundSettings, setBackgroundSettings] = useState({
    start: "#0b1b3a",
    mid: "#0b1b3a",
    end: "#0b1b3a",
  });
  const [sidebarSettings, setSidebarSettings] = useState({
    cardBg: "#0f172a",
    cardBorder: "#334155",
    name: "#e2e8f0",
    role: "#94a3b8",
    navBg: "#0f172a",
    sectionText: "#94a3b8",
    divider: "#334155",
    link: "#e2e8f0",
    linkHoverBg: "#1e293b",
    linkActiveBg: "#1e40af",
    sublink: "#94a3b8",
    sublinkHoverBg: "#1e293b",
    sublinkActiveBg: "#1d4ed8",
  });
  const [borderSettings, setBorderSettings] = useState({
    color: "#334155",
    width: 1,
    style: "solid",
    alpha: 0.5,
  });
  const [textOverrideSettings, setTextOverrideSettings] = useState({
    color: "#e2e8f0",
  });

  useEffect(() => {
    clearPreviewRef.current = clearGlobalThemePreview;
  }, [clearGlobalThemePreview]);

  const openSidebarPopup = (target = "main") => {
    setSidebarPopupTarget(target);
    setSidebarPopup(true);
    setBorderPopup(false);
    setUserCardPopup(false);
    setSiteTitlePopup(false);
    setNavbarPopup(false);
    setSurfacePopup(false);
    setDashboardPopup(false);
    setInputPopup(false);
    setAccentPopup(false);
    setStatusPopup(false);
    setBackgroundPopup(false);
    setDetailPopup(null);
  };

  const openBorderPopup = () => {
    setBorderPopup(true);
    setTextPopup(false);
    setBackgroundPopup(false);
    setStatusPopup(false);
    setAccentPopup(false);
    setInputPopup(false);
    setSurfacePopup(false);
    setDashboardPopup(false);
    setSiteTitlePopup(false);
    setNavbarPopup(false);
    setSidebarPopup(false);
    setUserCardPopup(false);
    setDetailPopup(null);
  };

  const openTextPopup = () => {
    setTextPopup(true);
    setBorderPopup(false);
    setBackgroundPopup(false);
    setStatusPopup(false);
    setAccentPopup(false);
    setInputPopup(false);
    setSurfacePopup(false);
    setDashboardPopup(false);
    setSiteTitlePopup(false);
    setNavbarPopup(false);
    setSidebarPopup(false);
    setUserCardPopup(false);
    setDetailPopup(null);
  };

  const openStatusPopup = (target = "success") => {
    setStatusPopupTarget(target);
    setStatusPopup(true);
    setAccentPopup(false);
    setInputPopup(false);
    setSurfacePopup(false);
    setDashboardPopup(false);
    setNavbarPopup(false);
    setSiteTitlePopup(false);
    setTitlePopup(false);
    setDetailPopup(null);
  };

  const buttonShadowPresets = useMemo(
    () => ({
      none: "none",
      soft: "0 8px 18px rgba(0, 0, 0, 0.25)",
      medium: "0 12px 24px rgba(0, 0, 0, 0.35)",
      strong: "0 16px 32px rgba(0, 0, 0, 0.45)",
    }),
    []
  );
  const panelShadowPresets = useMemo(
    () => ({
      none: "none",
      soft: "0 10px 24px rgba(0, 0, 0, 0.35)",
      medium: "0 14px 30px rgba(0, 0, 0, 0.45)",
      strong: "0 18px 36px rgba(0, 0, 0, 0.55)",
    }),
    []
  );
  const inputShadowPresets = useMemo(
    () => ({
      none: "none",
      soft: "0 6px 12px rgba(0, 0, 0, 0.25)",
      medium: "0 10px 20px rgba(0, 0, 0, 0.35)",
      strong: "0 14px 28px rgba(0, 0, 0, 0.45)",
    }),
    []
  );
  const accentShadowPresets = useMemo(
    () => ({
      none: "none",
      soft: "0 6px 12px rgba(0, 0, 0, 0.25)",
      medium: "0 10px 20px rgba(0, 0, 0, 0.35)",
      strong: "0 14px 28px rgba(0, 0, 0, 0.45)",
    }),
    []
  );
  const statusShadowPresets = useMemo(
    () => ({
      none: "none",
      soft: "0 6px 12px rgba(0, 0, 0, 0.25)",
      medium: "0 10px 20px rgba(0, 0, 0, 0.35)",
      strong: "0 14px 28px rgba(0, 0, 0, 0.45)",
    }),
    []
  );

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

  const hslToHex = (h, s, l) => {
    const sat = clamp(s, 0, 100) / 100;
    const light = clamp(l, 0, 100) / 100;
    const c = (1 - Math.abs(2 * light - 1)) * sat;
    const hh = ((h % 360) + 360) % 360 / 60;
    const x = c * (1 - Math.abs((hh % 2) - 1));
    let r = 0;
    let g = 0;
    let b = 0;
    if (hh >= 0 && hh < 1) {
      r = c;
      g = x;
    } else if (hh >= 1 && hh < 2) {
      r = x;
      g = c;
    } else if (hh >= 2 && hh < 3) {
      g = c;
      b = x;
    } else if (hh >= 3 && hh < 4) {
      g = x;
      b = c;
    } else if (hh >= 4 && hh < 5) {
      r = x;
      b = c;
    } else if (hh >= 5 && hh < 6) {
      r = c;
      b = x;
    }
    const m = light - c / 2;
    const toHex = (val) => Math.round((val + m) * 255).toString(16).padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  };

  const hexToHsl = (hex) => {
    const cleaned = hex.replace("#", "").trim();
    if (cleaned.length !== 6) return null;
    const r = parseInt(cleaned.slice(0, 2), 16) / 255;
    const g = parseInt(cleaned.slice(2, 4), 16) / 255;
    const b = parseInt(cleaned.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let h = 0;
    if (delta !== 0) {
      if (max === r) {
        h = ((g - b) / delta) % 6;
      } else if (max === g) {
        h = (b - r) / delta + 2;
      } else {
        h = (r - g) / delta + 4;
      }
      h *= 60;
    }
    if (h < 0) h += 360;
    const l = (max + min) / 2;
    const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
    return {
      h: Math.round(h),
      s: Math.round(s * 100),
      l: Math.round(l * 100),
    };
  };

  const readCssVar = (token) => {
    if (typeof window === "undefined") return null;
    const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    if (!value) return null;
    const [h, s, l] = value.replace(/\s+/g, " ").split(" ");
    const hVal = parseFloat(h);
    const sVal = parseFloat((s || "").replace("%", ""));
    const lVal = parseFloat((l || "").replace("%", ""));
    if (Number.isNaN(hVal) || Number.isNaN(sVal) || Number.isNaN(lVal)) return null;
    return `${Math.round(hVal)} ${Math.round(sVal)}% ${Math.round(lVal)}%`;
  };

  const readCssRaw = (token) => {
    if (typeof window === "undefined") return null;
    const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    return value || null;
  };

  const normalizeColorToHex = (value, fallback) => {
    if (!value) return fallback;
    const trimmed = value.trim();
    if (trimmed.startsWith("#")) {
      if (trimmed.length === 4) {
        const r = trimmed[1];
        const g = trimmed[2];
        const b = trimmed[3];
        return `#${r}${r}${g}${g}${b}${b}`;
      }
      return trimmed;
    }
    if (trimmed.startsWith("rgb")) {
      const match = trimmed.match(/rgba?\(([^)]+)\)/i);
      if (match) {
        const parts = match[1].split(",").map((part) => parseFloat(part.trim()));
        if (parts.length >= 3 && parts.every((val) => !Number.isNaN(val))) {
          const [r, g, b] = parts;
          const toHex = (val) => Math.round(val).toString(16).padStart(2, "0");
          return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
        }
      }
    }
    if (trimmed.startsWith("hsl(")) {
      const inner = trimmed.slice(4, -1).replace(/,/g, " ").replace(/\s+/g, " ").trim();
      const parts = inner.split(" ");
      if (parts.length >= 3 && !parts[0].includes("var(")) {
        const h = parseFloat(parts[0]);
        const s = parseFloat((parts[1] || "").replace("%", ""));
        const l = parseFloat((parts[2] || "").replace("%", ""));
        if (![h, s, l].some((val) => Number.isNaN(val))) {
          return hslToHex(h, s, l);
        }
      }
    }
    return fallback;
  };

  const hslStringToHex = (hslString) => {
    if (!hslString) return "#000000";
    const parts = hslString.replace(/\s+/g, " ").split(" ");
    const h = parseFloat(parts[0]);
    const s = parseFloat((parts[1] || "").replace("%", ""));
    const l = parseFloat((parts[2] || "").replace("%", ""));
    if ([h, s, l].some((val) => Number.isNaN(val))) return "#000000";
    return hslToHex(h, s, l);
  };

  const hexToRgba = (hex, alpha = 1) => {
    const normalized = normalizeColorToHex(hex, "#334155");
    const cleaned = normalized.replace("#", "");
    if (cleaned.length !== 6) return `rgba(51, 65, 85, ${clamp(alpha, 0, 1)})`;
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
  };

  const setThemeToken = (token, hex) => {
    const hsl = hexToHsl(hex);
    if (!hsl) return;
    const hslValue = `${hsl.h} ${hsl.s}% ${hsl.l}%`;
    document.documentElement.style.setProperty(token, hslValue);
  };

  const updateButtonGradient = (next) => {
    setButtonGradient(next);
    document.documentElement.style.setProperty("--button-gradient-start", next.start);
    document.documentElement.style.setProperty("--button-gradient-end", next.end);
    document.documentElement.style.setProperty("--button-gradient-angle", `${next.angle}deg`);
  };

  const updateButtonRadius = (value) => {
    const nextValue = Math.round(clamp(value, 4, 20));
    setButtonRadius(nextValue);
    document.documentElement.style.setProperty("--button-radius", `${nextValue}px`);
  };

  const updateButtonShadow = (value) => {
    setButtonShadow(value);
    document.documentElement.style.setProperty("--button-shadow", buttonShadowPresets[value]);
  };

  const updateNavbarSettings = (next) => {
    setNavbarSettings(next);
    document.documentElement.style.setProperty("--navbar-gradient-angle", `${next.angle}deg`);
    document.documentElement.style.setProperty("--navbar-gradient-start", next.start);
    document.documentElement.style.setProperty("--navbar-gradient-end", next.end);
    document.documentElement.style.setProperty("--navbar-text", next.text);
    document.documentElement.style.setProperty("--navbar-link", next.link);
    document.documentElement.style.setProperty("--navbar-link-hover", next.hover);
    document.documentElement.style.setProperty("--navbar-link-active", next.active);
    document.documentElement.style.setProperty("--navbar-border", next.border);
    document.documentElement.style.setProperty("--navbar-title", next.title);
    document.documentElement.style.setProperty("--navbar-title-size", `${next.titleSize}rem`);
    document.documentElement.style.setProperty("--navbar-title-weight", `${next.titleWeight}`);
    document.documentElement.style.setProperty(
      "--navbar-title-letter-spacing",
      `${next.titleSpacing}em`
    );
    document.documentElement.style.setProperty("--navbar-height", `${next.height}px`);
  };

  const updateSurfaceSettings = (next) => {
    setSurfaceSettings(next);
    document.documentElement.style.setProperty("--panel-bg", next.background);
    document.documentElement.style.setProperty("--panel-border", next.border);
    document.documentElement.style.setProperty("--panel-radius", `${next.radius}px`);
    document.documentElement.style.setProperty("--panel-shadow", panelShadowPresets[next.shadow]);
  };

  const updateDashboardSettings = (next) => {
    setDashboardSettings(next);
    document.documentElement.style.setProperty("--dashboard-main-gradient-angle", `${next.angle}deg`);
    document.documentElement.style.setProperty("--dashboard-main-gradient-start", next.start);
    document.documentElement.style.setProperty("--dashboard-main-gradient-end", next.end);
    document.documentElement.style.setProperty("--dashboard-main-padding-x", `${next.paddingX}rem`);
    document.documentElement.style.setProperty("--dashboard-main-padding-y", `${next.paddingY}rem`);
    document.documentElement.style.setProperty("--dashboard-header-bg-start", next.headerStart);
    document.documentElement.style.setProperty("--dashboard-header-bg-end", next.headerEnd);
    document.documentElement.style.setProperty("--dashboard-header-border", next.headerBorder);
    document.documentElement.style.setProperty("--dashboard-header-radius", `${next.headerRadius}px`);
    document.documentElement.style.setProperty("--dashboard-header-height", `${next.headerHeight}px`);
    document.documentElement.style.setProperty("--dashboard-title-color", next.titleColor);
    document.documentElement.style.setProperty("--dashboard-title-size", `${next.titleSize}rem`);
    document.documentElement.style.setProperty("--dashboard-title-weight", `${next.titleWeight}`);
    document.documentElement.style.setProperty(
      "--dashboard-title-letter-spacing",
      `${next.titleSpacing}em`
    );
  };

  const updateInputSettings = (next) => {
    setInputSettings(next);
    document.documentElement.style.setProperty("--input-bg", next.background);
    document.documentElement.style.setProperty("--input-border", next.border);
    document.documentElement.style.setProperty("--input-text", next.text);
    document.documentElement.style.setProperty("--input-placeholder", next.placeholder);
    document.documentElement.style.setProperty("--input-radius", `${next.radius}px`);
    document.documentElement.style.setProperty("--input-height", `${next.height}px`);
    document.documentElement.style.setProperty("--input-shadow", inputShadowPresets[next.shadow]);
  };

  const updateAccentSettings = (next) => {
    setAccentSettings(next);
    document.documentElement.style.setProperty("--accent-chip-bg", next.background);
    document.documentElement.style.setProperty("--accent-chip-border", next.border);
    document.documentElement.style.setProperty("--accent-chip-text", next.text);
    document.documentElement.style.setProperty("--accent-chip-radius", `${next.radius}px`);
    document.documentElement.style.setProperty("--accent-chip-shadow", accentShadowPresets[next.shadow]);
  };

  const updateStatusSettings = (next) => {
    setStatusSettings(next);
    document.documentElement.style.setProperty("--status-success-bg", next.successBg);
    document.documentElement.style.setProperty("--status-success-border", next.successBorder);
    document.documentElement.style.setProperty("--status-success-text", next.successText);
    document.documentElement.style.setProperty("--status-warning-bg", next.warningBg);
    document.documentElement.style.setProperty("--status-warning-border", next.warningBorder);
    document.documentElement.style.setProperty("--status-warning-text", next.warningText);
    document.documentElement.style.setProperty("--status-danger-bg", next.dangerBg);
    document.documentElement.style.setProperty("--status-danger-border", next.dangerBorder);
    document.documentElement.style.setProperty("--status-danger-text", next.dangerText);
    document.documentElement.style.setProperty("--status-pill-radius", `${next.radius}px`);
    document.documentElement.style.setProperty("--status-pill-shadow", statusShadowPresets[next.shadow]);
  };

  const updateBackgroundSettings = (next) => {
    setBackgroundSettings(next);
    document.documentElement.style.setProperty("--app-bg-start", next.start);
    document.documentElement.style.setProperty("--app-bg-mid", next.mid);
    document.documentElement.style.setProperty("--app-bg-end", next.end);
  };

  const updateSidebarSettings = (next) => {
    setSidebarSettings(next);
    document.documentElement.style.setProperty("--sidebar-card-bg", next.cardBg);
    document.documentElement.style.setProperty("--sidebar-card-border", next.cardBorder);
    document.documentElement.style.setProperty("--sidebar-name", next.name);
    document.documentElement.style.setProperty("--sidebar-role", next.role);
    document.documentElement.style.setProperty("--sidebar-nav-bg", next.navBg);
    document.documentElement.style.setProperty("--sidebar-section-text", next.sectionText);
    document.documentElement.style.setProperty("--sidebar-divider", next.divider);
    document.documentElement.style.setProperty("--sidebar-link", next.link);
    document.documentElement.style.setProperty("--sidebar-link-hover-bg", next.linkHoverBg);
    document.documentElement.style.setProperty("--sidebar-link-active-bg", next.linkActiveBg);
    document.documentElement.style.setProperty("--sidebar-sublink", next.sublink);
    document.documentElement.style.setProperty("--sidebar-sublink-hover-bg", next.sublinkHoverBg);
    document.documentElement.style.setProperty("--sidebar-sublink-active-bg", next.sublinkActiveBg);
  };

  const updateBorderSettings = (next) => {
    const parsedWidth = Number(next.width);
    const parsedAlpha = Number(next.alpha);
    const width = Number.isFinite(parsedWidth) ? Math.round(clamp(parsedWidth, 0, 4)) : 1;
    const alpha = Number.isFinite(parsedAlpha) ? clamp(parsedAlpha, 0, 1) : 0.5;
    const style = ["solid", "dashed", "dotted"].includes(next.style) ? next.style : "solid";
    const color = normalizeColorToHex(next.color, "#334155");
    const normalized = { color, width, style, alpha };
    setBorderSettings(normalized);
    setThemeToken("--color-border", color);
    document.documentElement.style.setProperty("--template-border-width", `${width}px`);
    document.documentElement.style.setProperty("--template-border-style", style);
    document.documentElement.style.setProperty("--template-border-alpha", `${alpha}`);
    document.documentElement.style.setProperty("--template-border-color", hexToRgba(color, alpha));
  };

  const updateTextOverrideSettings = (next) => {
    const color = normalizeColorToHex(next.color, "#e2e8f0");
    setTextOverrideSettings({ color });
    setThemeToken("--color-text", color);
    [
      "--navbar-text",
      "--navbar-link",
      "--sidebar-name",
      "--sidebar-link",
      "--input-text",
      "--accent-chip-text",
      "--status-success-text",
      "--status-warning-text",
      "--status-danger-text",
      "--dashboard-title-color",
      "--color-title",
    ].forEach((token) => {
      document.documentElement.style.setProperty(token, color);
    });
  };

  useEffect(() => {
    if (!canManageTheme) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const [themeData, ownerData] = await Promise.all([
          fetchAdminThemeSettings(),
          isOwner ? fetchOwnerSettings() : Promise.resolve(null),
        ]);
        if (!active) return;
        setForm({
          defaultMode: themeData?.defaultMode || DEFAULT_FORM.defaultMode,
          defaultTheme: themeData?.defaultTheme || DEFAULT_FORM.defaultTheme,
          allowUserOverride:
            typeof themeData?.allowUserOverride === "boolean"
              ? themeData.allowUserOverride
              : DEFAULT_FORM.allowUserOverride,
        });
        savedThemeSettingsRef.current = {
          defaultMode: themeData?.defaultMode || DEFAULT_FORM.defaultMode,
          defaultTheme: themeData?.defaultTheme || DEFAULT_FORM.defaultTheme,
          allowUserOverride:
            typeof themeData?.allowUserOverride === "boolean"
              ? themeData.allowUserOverride
              : DEFAULT_FORM.allowUserOverride,
        };
        previewDirtyRef.current = false;
        clearGlobalThemePreview?.();
        if (isOwner && ownerData) {
          setToolbarSettings({
            enableActionToolbars: ownerData.enableActionToolbars ?? true,
            enableSortToolbars: ownerData.enableSortToolbars ?? true,
            enableSearchToolbars: ownerData.enableSearchToolbars ?? true,
            enableMeasurementModule: ownerData.enableMeasurementModule ?? true,
            enablePurchasingModule: ownerData.enablePurchasingModule ?? true,
            enableCustomerPortal: ownerData.enableCustomerPortal ?? true,
          });
        }
      } catch (err) {
        if (active) {
          setError(err?.message || "Unable to load theme settings.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [canManageTheme, isOwner]);

  useEffect(
    () => () => {
      if (!previewDirtyRef.current) return;
      clearPreviewRef.current?.();
    },
    []
  );

  useEffect(() => {
    if (!showPopup) return;
    setTextOverrideSettings({
      color: hslStringToHex(readCssVar("--color-text")),
    });
    const borderHex = hslStringToHex(readCssVar("--color-border"));
    const borderWidthRaw = readCssRaw("--template-border-width");
    const borderStyleRaw = readCssRaw("--template-border-style");
    const borderAlphaRaw = readCssRaw("--template-border-alpha");
    const borderColorRaw = readCssRaw("--template-border-color");
    const borderWidth = parseFloat((borderWidthRaw || "").replace("px", ""));
    const borderAlpha = parseFloat(borderAlphaRaw || "");
    const borderStyle = (borderStyleRaw || "").trim().toLowerCase();
    setBorderSettings({
      color: normalizeColorToHex(borderColorRaw, borderHex),
      width: Number.isNaN(borderWidth) ? 1 : Math.round(clamp(borderWidth, 0, 4)),
      style: ["solid", "dashed", "dotted"].includes(borderStyle) ? borderStyle : "solid",
      alpha: Number.isNaN(borderAlpha) ? 0.5 : clamp(borderAlpha, 0, 1),
    });
    const primaryHex = hslStringToHex(readCssVar("--color-primary"));
    const accentHex = hslStringToHex(readCssVar("--color-accent"));
    const angleRaw = readCssRaw("--button-gradient-angle");
    const angleValue = parseFloat((angleRaw || "").replace("deg", ""));
    const startRaw = readCssRaw("--button-gradient-start");
    const endRaw = readCssRaw("--button-gradient-end");
    setButtonGradient({
      start: normalizeColorToHex(startRaw, primaryHex),
      end: normalizeColorToHex(endRaw, accentHex),
      angle: Number.isNaN(angleValue) ? 90 : angleValue,
    });
    const radiusRaw = readCssRaw("--button-radius");
    const radiusValue = parseFloat((radiusRaw || "").replace("px", ""));
    setButtonRadius(Number.isNaN(radiusValue) ? 6 : radiusValue);
    const shadowRaw = (readCssRaw("--button-shadow") || "").replace(/\s+/g, " ").trim();
    const matchedPreset =
      Object.entries(buttonShadowPresets).find(([, value]) => value === shadowRaw)?.[0] || "none";
    setButtonShadow(matchedPreset);
    const navAngleRaw = readCssRaw("--navbar-gradient-angle");
    const navAngle = parseFloat((navAngleRaw || "").replace("deg", ""));
    const navStartRaw = readCssRaw("--navbar-gradient-start");
    const navEndRaw = readCssRaw("--navbar-gradient-end");
    const navTextRaw = readCssRaw("--navbar-text");
    const navLinkRaw = readCssRaw("--navbar-link");
    const navHoverRaw = readCssRaw("--navbar-link-hover");
    const navActiveRaw = readCssRaw("--navbar-link-active");
    const navBorderRaw = readCssRaw("--navbar-border");
    const navTitleRaw = readCssRaw("--navbar-title");
    const navTitleSizeRaw = readCssRaw("--navbar-title-size");
    const navTitleWeightRaw = readCssRaw("--navbar-title-weight");
    const navTitleSpacingRaw = readCssRaw("--navbar-title-letter-spacing");
    const navHeightRaw = readCssRaw("--navbar-height");
    const navTitleSizeValue = parseFloat((navTitleSizeRaw || "").replace("rem", ""));
    const navTitleWeightValue = parseInt(navTitleWeightRaw || "700", 10);
    const navTitleSpacingValue = parseFloat((navTitleSpacingRaw || "").replace("em", ""));
    const navHeightValue = parseFloat((navHeightRaw || "").replace("px", ""));
    setNavbarSettings({
      angle: Number.isNaN(navAngle) ? 90 : navAngle,
      start: normalizeColorToHex(navStartRaw, hslStringToHex(readCssVar("--color-bg"))),
      end: normalizeColorToHex(navEndRaw, hslStringToHex(readCssVar("--color-surface"))),
      text: normalizeColorToHex(navTextRaw, hslStringToHex(readCssVar("--color-text"))),
      link: normalizeColorToHex(navLinkRaw, hslStringToHex(readCssVar("--color-text"))),
      hover: normalizeColorToHex(navHoverRaw, hslStringToHex(readCssVar("--color-accent"))),
      active: normalizeColorToHex(navActiveRaw, hslStringToHex(readCssVar("--color-accent"))),
      border: normalizeColorToHex(navBorderRaw, hslStringToHex(readCssVar("--color-border"))),
      title: normalizeColorToHex(navTitleRaw, hslStringToHex(readCssVar("--color-title"))),
      titleSize: Number.isNaN(navTitleSizeValue) ? 1.2 : navTitleSizeValue,
      titleWeight: Number.isNaN(navTitleWeightValue) ? 700 : navTitleWeightValue,
      titleSpacing: Number.isNaN(navTitleSpacingValue) ? 0.01 : navTitleSpacingValue,
      height: Number.isNaN(navHeightValue) ? 60 : navHeightValue,
    });
    const panelBgRaw = readCssRaw("--panel-bg");
    const panelBorderRaw = readCssRaw("--panel-border");
    const panelRadiusRaw = readCssRaw("--panel-radius");
    const panelRadiusValue = parseFloat((panelRadiusRaw || "").replace("px", ""));
    const panelShadowRaw = (readCssRaw("--panel-shadow") || "").replace(/\s+/g, " ").trim();
    const matchedPanelShadow =
      Object.entries(panelShadowPresets).find(([, value]) => value === panelShadowRaw)?.[0] ||
      "soft";
    setSurfaceSettings({
      background: normalizeColorToHex(panelBgRaw, hslStringToHex(readCssVar("--color-surface"))),
      border: normalizeColorToHex(panelBorderRaw, hslStringToHex(readCssVar("--color-border"))),
      radius: Number.isNaN(panelRadiusValue) ? 12 : panelRadiusValue,
      shadow: matchedPanelShadow,
    });
    const dashAngleRaw = readCssRaw("--dashboard-main-gradient-angle");
    const dashAngleValue = parseFloat((dashAngleRaw || "").replace("deg", ""));
    const dashStartRaw = readCssRaw("--dashboard-main-gradient-start");
    const dashEndRaw = readCssRaw("--dashboard-main-gradient-end");
    const dashPadXRaw = readCssRaw("--dashboard-main-padding-x");
    const dashPadYRaw = readCssRaw("--dashboard-main-padding-y");
    const dashPadXValue = parseFloat((dashPadXRaw || "").replace("rem", ""));
    const dashPadYValue = parseFloat((dashPadYRaw || "").replace("rem", ""));
    const dashHeaderStartRaw = readCssRaw("--dashboard-header-bg-start");
    const dashHeaderEndRaw = readCssRaw("--dashboard-header-bg-end");
    const dashHeaderBorderRaw = readCssRaw("--dashboard-header-border");
    const dashHeaderRadiusRaw = readCssRaw("--dashboard-header-radius");
    const dashHeaderHeightRaw = readCssRaw("--dashboard-header-height");
    const dashHeaderRadiusValue = parseFloat((dashHeaderRadiusRaw || "").replace("px", ""));
    const dashHeaderHeightValue = parseFloat((dashHeaderHeightRaw || "").replace("px", ""));
    const dashTitleColorRaw = readCssRaw("--dashboard-title-color");
    const dashTitleSizeRaw = readCssRaw("--dashboard-title-size");
    const dashTitleWeightRaw = readCssRaw("--dashboard-title-weight");
    const dashTitleSpacingRaw = readCssRaw("--dashboard-title-letter-spacing");
    const dashTitleSizeValue = parseFloat((dashTitleSizeRaw || "").replace("rem", ""));
    const dashTitleWeightValue = parseInt(dashTitleWeightRaw || "700", 10);
    const dashTitleSpacingValue = parseFloat((dashTitleSpacingRaw || "").replace("em", ""));
    setDashboardSettings({
      angle: Number.isNaN(dashAngleValue) ? 160 : dashAngleValue,
      start: normalizeColorToHex(dashStartRaw, hslStringToHex(readCssVar("--color-primary"))),
      end: normalizeColorToHex(dashEndRaw, hslStringToHex(readCssVar("--color-bg"))),
      paddingX: Number.isNaN(dashPadXValue) ? 0.9 : dashPadXValue,
      paddingY: Number.isNaN(dashPadYValue) ? 0.75 : dashPadYValue,
      headerStart: normalizeColorToHex(
        dashHeaderStartRaw,
        hslStringToHex(readCssVar("--color-surface"))
      ),
      headerEnd: normalizeColorToHex(
        dashHeaderEndRaw,
        hslStringToHex(readCssVar("--color-surface"))
      ),
      headerBorder: normalizeColorToHex(
        dashHeaderBorderRaw,
        hslStringToHex(readCssVar("--color-border"))
      ),
      headerRadius: Number.isNaN(dashHeaderRadiusValue) ? 16 : dashHeaderRadiusValue,
      headerHeight: Number.isNaN(dashHeaderHeightValue) ? 66 : dashHeaderHeightValue,
      titleColor: normalizeColorToHex(
        dashTitleColorRaw,
        hslStringToHex(readCssVar("--color-text"))
      ),
      titleSize: Number.isNaN(dashTitleSizeValue) ? 1.25 : dashTitleSizeValue,
      titleWeight: Number.isNaN(dashTitleWeightValue) ? 700 : dashTitleWeightValue,
      titleSpacing: Number.isNaN(dashTitleSpacingValue) ? 0.01 : dashTitleSpacingValue,
    });
    const inputBgRaw = readCssRaw("--input-bg");
    const inputBorderRaw = readCssRaw("--input-border");
    const inputTextRaw = readCssRaw("--input-text");
    const inputPlaceholderRaw = readCssRaw("--input-placeholder");
    const inputRadiusRaw = readCssRaw("--input-radius");
    const inputHeightRaw = readCssRaw("--input-height");
    const inputShadowRaw = (readCssRaw("--input-shadow") || "").replace(/\s+/g, " ").trim();
    const inputRadiusValue = parseFloat((inputRadiusRaw || "").replace("px", ""));
    const inputHeightValue = parseFloat((inputHeightRaw || "").replace("px", ""));
    const matchedInputShadow =
      Object.entries(inputShadowPresets).find(([, value]) => value === inputShadowRaw)?.[0] ||
      "none";
    setInputSettings({
      background: normalizeColorToHex(
        inputBgRaw,
        hslStringToHex(readCssVar("--color-surface"))
      ),
      border: normalizeColorToHex(
        inputBorderRaw,
        hslStringToHex(readCssVar("--color-border"))
      ),
      text: normalizeColorToHex(inputTextRaw, hslStringToHex(readCssVar("--color-text"))),
      placeholder: normalizeColorToHex(
        inputPlaceholderRaw,
        hslStringToHex(readCssVar("--color-muted"))
      ),
      radius: Number.isNaN(inputRadiusValue) ? 8 : inputRadiusValue,
      height: Number.isNaN(inputHeightValue) ? 36 : inputHeightValue,
      shadow: matchedInputShadow,
    });
    const accentBgRaw = readCssRaw("--accent-chip-bg");
    const accentBorderRaw = readCssRaw("--accent-chip-border");
    const accentTextRaw = readCssRaw("--accent-chip-text");
    const accentRadiusRaw = readCssRaw("--accent-chip-radius");
    const accentShadowRaw = (readCssRaw("--accent-chip-shadow") || "").replace(/\s+/g, " ").trim();
    const accentRadiusValue = parseFloat((accentRadiusRaw || "").replace("px", ""));
    const matchedAccentShadow =
      Object.entries(accentShadowPresets).find(([, value]) => value === accentShadowRaw)?.[0] ||
      "none";
    setAccentSettings({
      background: normalizeColorToHex(
        accentBgRaw,
        hslStringToHex(readCssVar("--color-accent"))
      ),
      border: normalizeColorToHex(
        accentBorderRaw,
        hslStringToHex(readCssVar("--color-accent"))
      ),
      text: normalizeColorToHex(
        accentTextRaw,
        hslStringToHex(readCssVar("--color-text"))
      ),
      radius: Number.isNaN(accentRadiusValue) ? 999 : accentRadiusValue,
      shadow: matchedAccentShadow,
    });
    const statusSuccessBgRaw = readCssRaw("--status-success-bg");
    const statusSuccessBorderRaw = readCssRaw("--status-success-border");
    const statusSuccessTextRaw = readCssRaw("--status-success-text");
    const statusWarningBgRaw = readCssRaw("--status-warning-bg");
    const statusWarningBorderRaw = readCssRaw("--status-warning-border");
    const statusWarningTextRaw = readCssRaw("--status-warning-text");
    const statusDangerBgRaw = readCssRaw("--status-danger-bg");
    const statusDangerBorderRaw = readCssRaw("--status-danger-border");
    const statusDangerTextRaw = readCssRaw("--status-danger-text");
    const statusRadiusRaw = readCssRaw("--status-pill-radius");
    const statusShadowRaw = (readCssRaw("--status-pill-shadow") || "").replace(/\s+/g, " ").trim();
    const statusRadiusValue = parseFloat((statusRadiusRaw || "").replace("px", ""));
    const matchedStatusShadow =
      Object.entries(statusShadowPresets).find(([, value]) => value === statusShadowRaw)?.[0] ||
      "none";
    setStatusSettings({
      successBg: normalizeColorToHex(
        statusSuccessBgRaw,
        hslStringToHex(readCssVar("--color-success"))
      ),
      successBorder: normalizeColorToHex(
        statusSuccessBorderRaw,
        hslStringToHex(readCssVar("--color-success"))
      ),
      successText: normalizeColorToHex(
        statusSuccessTextRaw,
        hslStringToHex(readCssVar("--color-text"))
      ),
      warningBg: normalizeColorToHex(
        statusWarningBgRaw,
        hslStringToHex(readCssVar("--color-warning"))
      ),
      warningBorder: normalizeColorToHex(
        statusWarningBorderRaw,
        hslStringToHex(readCssVar("--color-warning"))
      ),
      warningText: normalizeColorToHex(
        statusWarningTextRaw,
        hslStringToHex(readCssVar("--color-text"))
      ),
      dangerBg: normalizeColorToHex(
        statusDangerBgRaw,
        hslStringToHex(readCssVar("--color-danger"))
      ),
      dangerBorder: normalizeColorToHex(
        statusDangerBorderRaw,
        hslStringToHex(readCssVar("--color-danger"))
      ),
      dangerText: normalizeColorToHex(
        statusDangerTextRaw,
        hslStringToHex(readCssVar("--color-text"))
      ),
      radius: Number.isNaN(statusRadiusValue) ? 999 : statusRadiusValue,
      shadow: matchedStatusShadow,
    });
    const appBgStartRaw = readCssRaw("--app-bg-start");
    const appBgMidRaw = readCssRaw("--app-bg-mid");
    const appBgEndRaw = readCssRaw("--app-bg-end");
    setBackgroundSettings({
      start: normalizeColorToHex(
        appBgStartRaw,
        hslStringToHex(readCssVar("--color-bg"))
      ),
      mid: normalizeColorToHex(
        appBgMidRaw,
        hslStringToHex(readCssVar("--color-bg"))
      ),
      end: normalizeColorToHex(
        appBgEndRaw,
        hslStringToHex(readCssVar("--color-bg"))
      ),
    });
    const sidebarCardBgRaw = readCssRaw("--sidebar-card-bg");
    const sidebarCardBorderRaw = readCssRaw("--sidebar-card-border");
    const sidebarNameRaw = readCssRaw("--sidebar-name");
    const sidebarRoleRaw = readCssRaw("--sidebar-role");
    const sidebarNavBgRaw = readCssRaw("--sidebar-nav-bg");
    const sidebarSectionTextRaw = readCssRaw("--sidebar-section-text");
    const sidebarDividerRaw = readCssRaw("--sidebar-divider");
    const sidebarLinkRaw = readCssRaw("--sidebar-link");
    const sidebarLinkHoverBgRaw = readCssRaw("--sidebar-link-hover-bg");
    const sidebarLinkActiveBgRaw = readCssRaw("--sidebar-link-active-bg");
    const sidebarSublinkRaw = readCssRaw("--sidebar-sublink");
    const sidebarSublinkHoverBgRaw = readCssRaw("--sidebar-sublink-hover-bg");
    const sidebarSublinkActiveBgRaw = readCssRaw("--sidebar-sublink-active-bg");
    setSidebarSettings({
      cardBg: normalizeColorToHex(sidebarCardBgRaw, hslStringToHex(readCssVar("--color-surface"))),
      cardBorder: normalizeColorToHex(
        sidebarCardBorderRaw,
        hslStringToHex(readCssVar("--color-border"))
      ),
      name: normalizeColorToHex(sidebarNameRaw, hslStringToHex(readCssVar("--color-text"))),
      role: normalizeColorToHex(sidebarRoleRaw, hslStringToHex(readCssVar("--color-muted"))),
      navBg: normalizeColorToHex(sidebarNavBgRaw, hslStringToHex(readCssVar("--color-surface"))),
      sectionText: normalizeColorToHex(
        sidebarSectionTextRaw,
        hslStringToHex(readCssVar("--color-muted"))
      ),
      divider: normalizeColorToHex(sidebarDividerRaw, hslStringToHex(readCssVar("--color-border"))),
      link: normalizeColorToHex(sidebarLinkRaw, hslStringToHex(readCssVar("--color-text"))),
      linkHoverBg: normalizeColorToHex(
        sidebarLinkHoverBgRaw,
        hslStringToHex(readCssVar("--color-accent"))
      ),
      linkActiveBg: normalizeColorToHex(
        sidebarLinkActiveBgRaw,
        hslStringToHex(readCssVar("--color-accent"))
      ),
      sublink: normalizeColorToHex(sidebarSublinkRaw, hslStringToHex(readCssVar("--color-muted"))),
      sublinkHoverBg: normalizeColorToHex(
        sidebarSublinkHoverBgRaw,
        hslStringToHex(readCssVar("--color-accent"))
      ),
      sublinkActiveBg: normalizeColorToHex(
        sidebarSublinkActiveBgRaw,
        hslStringToHex(readCssVar("--color-accent"))
      ),
    });
  }, [
    showPopup,
    buttonShadowPresets,
    panelShadowPresets,
    inputShadowPresets,
    accentShadowPresets,
    statusShadowPresets,
  ]);

  useEffect(() => {
    if (!showPopup) {
      setBorderPopup(false);
      setTextPopup(false);
      setIsBorderHoverActive(false);
    }
  }, [showPopup]);

  const updateField = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "defaultMode" || field === "defaultTheme") {
        const saved = savedThemeSettingsRef.current || DEFAULT_FORM;
        previewDirtyRef.current =
          next.defaultMode !== saved.defaultMode || next.defaultTheme !== saved.defaultTheme;
        setGlobalThemePreview?.({
          defaultMode: next.defaultMode,
          defaultTheme: next.defaultTheme,
        });
      }
      return next;
    });
  };

  const handleSaveThemeVariables = () => {
    if (typeof window === "undefined") return;
    setVariablesSaving(true);
    setError("");
    setMessage("");
    try {
      const rootStyle = document.documentElement.style;
      const overrides = {};
      THEME_VARIABLE_KEYS.forEach((token) => {
        const value = rootStyle.getPropertyValue(token).trim();
        if (value) overrides[token] = value;
      });
      writeThemeVariableOverrides(overrides);
      setMessage("Theme variables saved.");
      if (messageTimerRef.current) {
        clearTimeout(messageTimerRef.current);
      }
      messageTimerRef.current = setTimeout(() => {
        setMessage("");
        messageTimerRef.current = null;
      }, 2500);
    } catch {
      setError("Failed to save theme variables.");
    } finally {
      setVariablesSaving(false);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!canManageTheme) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const previousTheme = String(
        savedThemeSettingsRef.current?.defaultTheme || DEFAULT_FORM.defaultTheme
      )
        .toLowerCase()
        .trim();
      const updated = await updateAdminThemeSettings(form);
      setMessage("Theme settings saved.");
      setGlobalThemeSettings?.(updated);
      savedThemeSettingsRef.current = {
        defaultMode: updated?.defaultMode || form.defaultMode,
        defaultTheme: updated?.defaultTheme || form.defaultTheme,
        allowUserOverride:
          typeof updated?.allowUserOverride === "boolean"
            ? updated.allowUserOverride
            : form.allowUserOverride,
      };
      previewDirtyRef.current = false;
      clearGlobalThemePreview?.();
      // Ensure this admin session reflects saved global defaults immediately.
      clearUserPreference?.();
      const nextTheme = String(updated?.defaultTheme || "").toLowerCase().trim();
      const paletteChanged = Boolean(nextTheme) && nextTheme !== previousTheme;
      if (paletteChanged) {
        // Switching palettes should reset all user variable overrides to theme defaults.
        writeThemeVariableOverrides({});
        applyThemeVariableOverrides({});
      } else {
        // Keep non-palette customizations, but drop palette-owned overrides.
        const savedOverrides = readThemeVariableOverrides();
        const nextOverrides = { ...savedOverrides };
        PALETTE_CONTROLLED_VARIABLE_KEYS.forEach((token) => {
          delete nextOverrides[token];
        });
        writeThemeVariableOverrides(nextOverrides);
        applyThemeVariableOverrides(nextOverrides);
      }
      if (messageTimerRef.current) {
        clearTimeout(messageTimerRef.current);
      }
      messageTimerRef.current = setTimeout(() => {
        setMessage("");
        messageTimerRef.current = null;
      }, 2500);
    } catch (err) {
      setError(err?.message || "Failed to save theme settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleToolbarToggle = async (field, value) => {
    if (!isOwner) return;
    const nextSettings = { ...toolbarSettings, [field]: value };
    setToolbarSettings(nextSettings);
    setToolbarSaving(true);
    setError("");
    try {
      await updateOwnerSettings({
        enableActionToolbars: nextSettings.enableActionToolbars,
        enableSortToolbars: nextSettings.enableSortToolbars,
        enableSearchToolbars: nextSettings.enableSearchToolbars,
        enableMeasurementModule: nextSettings.enableMeasurementModule,
        enablePurchasingModule: nextSettings.enablePurchasingModule,
        enableCustomerPortal: nextSettings.enableCustomerPortal,
      });
      await refreshOwnerSettings?.();
    } catch (err) {
      setError(err?.message || "Failed to update toolbar settings.");
    } finally {
      setToolbarSaving(false);
    }
  };

  const activeStatusConfig =
    STATUS_POPUP_CONFIG[statusPopupTarget] || STATUS_POPUP_CONFIG.success;

  if (!canManageTheme) {
    return (
      <div className="page-shell appearance-page">
        <div className="page-stack">
          <div className="panel panel--full-width">
            <h3>Admin Access Required</h3>
            <p className="muted" style={{ margin: 0 }}>
              Only admins can manage appearance settings.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
          <div className="dashboard-header">
            <div>
              <h1>Appearance Settings</h1>
              <p className="muted">
                These settings apply to all staff unless user overrides are enabled.
              </p>
            </div>
          </div>

          {error && <p className="form-error">{error}</p>}
          {message && <p className="auth-message">{message}</p>}

          <section className="dashboard-grid page-grid--single">
            <div className="panel panel--full-width theme-settings-panel">
              <div className="theme-settings-header">
                <div>
                  <h3 style={{ margin: 0 }}>Theme settings</h3>
                </div>
                {loading && <span className="muted">Loading...</span>}
              </div>

              <form className="theme-settings-form" onSubmit={handleSave}>
                <div className="theme-settings-grid">
                  <label className="theme-settings-field">
                    <span className="muted">Mode</span>
                    <select
                      className="form-input"
                      value={form.defaultMode}
                      onChange={(event) => updateField("defaultMode", event.target.value)}
                    >
                      <option value="system">System</option>
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </label>

                  <label className="theme-settings-field">
                    <span className="muted">Palette</span>
                    <select
                      className="form-input"
                      value={form.defaultTheme}
                      onChange={(event) => updateField("defaultTheme", event.target.value)}
                    >
                      <option value="slate">Slate</option>
                      <option value="teal">Teal</option>
                      <option value="orange">Orange</option>
                      <option value="purple">Purple</option>
                    </select>
                  </label>

                </div>

                <div className="theme-settings-actions">
                  <label className="theme-settings-field theme-settings-toggle theme-settings-toggle--inline">
                    <input
                      type="checkbox"
                      checked={showPopup}
                      onChange={(event) => setShowPopup(event.target.checked)}
                    />
                    <span className="theme-settings-toggle-label">Modify Current Theme</span>
                  </label>
                  <button
                    type="submit"
                    className="btn auth-submit admin-cta admin-cta--small toolbar-action theme-save-btn"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save theme"}
                  </button>
                  <label className="theme-settings-field theme-settings-toggle theme-settings-toggle--inline">
                    <span className="theme-settings-toggle-label">Allow user override</span>
                    <input
                      type="checkbox"
                      checked={Boolean(form.allowUserOverride)}
                      onChange={(event) => updateField("allowUserOverride", event.target.checked)}
                    />
                  </label>
                </div>
                {isOwner && (
                  <div className="theme-toolbar-grid">
                    <div className="theme-toolbar-row">
                      <span className="theme-toolbar-title">Toolbar Visibility</span>
                      <label className="theme-toolbar-toggle">
                        <input
                          type="checkbox"
                          checked={Boolean(toolbarSettings.enableActionToolbars)}
                          onChange={(event) =>
                            handleToolbarToggle("enableActionToolbars", event.target.checked)
                          }
                          disabled={toolbarSaving}
                        />
                        <span>Action toolbars (Add/Refresh)</span>
                      </label>
                      <label className="theme-toolbar-toggle">
                        <input
                          type="checkbox"
                          checked={Boolean(toolbarSettings.enableSortToolbars)}
                          onChange={(event) =>
                            handleToolbarToggle("enableSortToolbars", event.target.checked)
                          }
                          disabled={toolbarSaving}
                        />
                        <span>Sort toolbars</span>
                      </label>
                      <label className="theme-toolbar-toggle">
                        <input
                          type="checkbox"
                          checked={Boolean(toolbarSettings.enableSearchToolbars)}
                          onChange={(event) =>
                            handleToolbarToggle("enableSearchToolbars", event.target.checked)
                          }
                          disabled={toolbarSaving}
                        />
                        <span>Search bar</span>
                      </label>
                    </div>
                    <div className="theme-toolbar-row">
                      <span className="theme-toolbar-title">Feature Toggles</span>
                      <label className="theme-toolbar-toggle">
                        <input
                          type="checkbox"
                          checked={Boolean(toolbarSettings.enableMeasurementModule)}
                          onChange={(event) =>
                            handleToolbarToggle("enableMeasurementModule", event.target.checked)
                          }
                          disabled={toolbarSaving}
                        />
                        <span>Measurement module</span>
                      </label>
                      <label className="theme-toolbar-toggle">
                        <input
                          type="checkbox"
                          checked={Boolean(toolbarSettings.enablePurchasingModule)}
                          onChange={(event) =>
                            handleToolbarToggle("enablePurchasingModule", event.target.checked)
                          }
                          disabled={toolbarSaving}
                        />
                        <span>Purchasing module</span>
                      </label>
                      <label className="theme-toolbar-toggle">
                        <input
                          type="checkbox"
                          checked={Boolean(toolbarSettings.enableCustomerPortal)}
                          onChange={(event) =>
                            handleToolbarToggle("enableCustomerPortal", event.target.checked)
                          }
                          disabled={toolbarSaving}
                        />
                        <span>Customer portal</span>
                      </label>
                    </div>
                  </div>
                )}
              </form>
              {showPopup && (
                <div
                  className="theme-popup-backdrop"
                  role="presentation"
                  onClick={() => setShowPopup(false)}
                >
                  <div
                    className="theme-popup"
                    role="dialog"
                    aria-modal="true"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <div className="theme-popup-header">
                      <h4>Theme variables</h4>
                      <button
                        type="button"
                        className="btn theme-popup-close"
                        onClick={() => setShowPopup(false)}
                      >
                        X
                      </button>
                    </div>
                    <div
                      className={`theme-popup-preview${isBorderHoverActive ? " is-border-hover" : ""}`}
                      role="button"
                      tabIndex={0}
                      onClick={(event) => {
                        if (event.target === event.currentTarget) {
                          openBorderPopup();
                          return;
                        }
                        if (event?.target?.closest?.(".theme-popup-shell")) {
                          return;
                        }
                        if (
                          event?.target?.closest?.(
                            ".theme-popup-topbar, .theme-popup-card, .theme-popup-btn, .theme-popup-pill, .theme-popup-input, .theme-popup-chip, .theme-popup-alert, .theme-popup-title"
                          )
                        ) {
                          return;
                        }
                        setBackgroundPopup(true);
                        setStatusPopup(false);
                        setAccentPopup(false);
                        setInputPopup(false);
                        setSurfacePopup(false);
                        setDashboardPopup(false);
                        setNavbarPopup(false);
                        setDetailPopup(null);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          openBorderPopup();
                        }
                      }}
                    >
                      <div
                      className={`theme-popup-shell${isBorderHoverActive ? " is-border-hover" : ""}`}
                      role="button"
                      tabIndex={0}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (
                          event?.target?.closest?.(
                            ".theme-popup-topbar, .theme-popup-card, .theme-popup-btn, .theme-popup-pill, .theme-popup-input, .theme-popup-chip, .theme-popup-alert, .theme-popup-title, .theme-popup-brand"
                          )
                        ) {
                          return;
                          }
                          setDashboardPopup(true);
                          setStatusPopup(false);
                          setAccentPopup(false);
                          setInputPopup(false);
                          setSurfacePopup(false);
                          setNavbarPopup(false);
                          setDetailPopup(null);
                        }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          event.stopPropagation();
                          setDashboardPopup(true);
                          setStatusPopup(false);
                            setAccentPopup(false);
                            setInputPopup(false);
                            setSurfacePopup(false);
                            setNavbarPopup(false);
                            setDetailPopup(null);
                          }
                        }}
                      >
                        <button
                          type="button"
                          className="theme-popup-border-hit theme-popup-border-hit--shell-top"
                          aria-label="Edit border"
                          onMouseEnter={() => setIsBorderHoverActive(true)}
                          onMouseLeave={() => setIsBorderHoverActive(false)}
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            openBorderPopup();
                          }}
                        />
                        <button
                          type="button"
                          className="theme-popup-border-hit theme-popup-border-hit--shell-right"
                          aria-label="Edit border"
                          onMouseEnter={() => setIsBorderHoverActive(true)}
                          onMouseLeave={() => setIsBorderHoverActive(false)}
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            openBorderPopup();
                          }}
                        />
                        <button
                          type="button"
                          className="theme-popup-border-hit theme-popup-border-hit--shell-bottom"
                          aria-label="Edit border"
                          onMouseEnter={() => setIsBorderHoverActive(true)}
                          onMouseLeave={() => setIsBorderHoverActive(false)}
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            openBorderPopup();
                          }}
                        />
                        <button
                          type="button"
                          className="theme-popup-border-hit theme-popup-border-hit--shell-left"
                          aria-label="Edit border"
                          onMouseEnter={() => setIsBorderHoverActive(true)}
                          onMouseLeave={() => setIsBorderHoverActive(false)}
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            openBorderPopup();
                          }}
                        />
                        <div className="theme-popup-topbar">
                          <span
                            className="theme-popup-brand"
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              setSiteTitlePopup(true);
                              setTitlePopup(false);
                              setNavbarPopup(false);
                              setSurfacePopup(false);
                              setDashboardPopup(false);
                              setInputPopup(false);
                              setAccentPopup(false);
                              setStatusPopup(false);
                              setDetailPopup(null);
                            }}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                setSiteTitlePopup(true);
                                setTitlePopup(false);
                                setNavbarPopup(false);
                                setSurfacePopup(false);
                                setDashboardPopup(false);
                                setInputPopup(false);
                                setAccentPopup(false);
                                setStatusPopup(false);
                                setDetailPopup(null);
                              }
                            }}
                          >
                            Site Title
                          </span>
                          <button
                            type="button"
                            className="theme-popup-pill"
                            onClick={() => {
                              setNavbarPopup(true);
                              setSiteTitlePopup(false);
                              setTitlePopup(false);
                            }}
                          >
                            Navbar
                          </button>
                          <button
                            type="button"
                            className="theme-popup-border-hit theme-popup-border-hit--topbar"
                            aria-label="Edit border"
                            onMouseEnter={() => setIsBorderHoverActive(true)}
                            onMouseLeave={() => setIsBorderHoverActive(false)}
                            onClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              openBorderPopup();
                            }}
                          />
                        </div>
                        <div className="theme-popup-body">
                          <aside
                            className="theme-popup-sidebar"
                            role="button"
                            tabIndex={0}
                            onClick={(event) => {
                              event.stopPropagation();
                              openSidebarPopup("main");
                            }}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                event.stopPropagation();
                                openSidebarPopup("main");
                              }
                            }}
                          >
                            <div
                              className="theme-popup-usercard"
                              role="button"
                              tabIndex={0}
                              onClick={(event) => {
                                event.stopPropagation();
                                setUserCardPopup(true);
                                setSidebarPopup(false);
                                setNavbarPopup(false);
                                setSurfacePopup(false);
                                setDashboardPopup(false);
                                setInputPopup(false);
                                setAccentPopup(false);
                                setStatusPopup(false);
                                setBackgroundPopup(false);
                                setDetailPopup(null);
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  setUserCardPopup(true);
                                  setSidebarPopup(false);
                                  setNavbarPopup(false);
                                  setSurfacePopup(false);
                                  setDashboardPopup(false);
                                  setInputPopup(false);
                                  setAccentPopup(false);
                                  setStatusPopup(false);
                                  setBackgroundPopup(false);
                                  setDetailPopup(null);
                                }
                              }}
                            >
                              <span className="theme-popup-user-avatar">L</span>
                              <span className="theme-popup-user-meta">
                                <span className="theme-popup-user-name">User Card</span>
                              </span>
                            </div>
                            <span
                              className="theme-popup-link is-active"
                              role="button"
                              tabIndex={0}
                              onClick={(event) => {
                                event.stopPropagation();
                                openSidebarPopup("main");
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  openSidebarPopup("main");
                                }
                              }}
                            >
                              Main link
                            </span>
                            <span
                              className="theme-popup-sublink is-active"
                              role="button"
                              tabIndex={0}
                              onClick={(event) => {
                                event.stopPropagation();
                                openSidebarPopup("sub");
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  openSidebarPopup("sub");
                                }
                              }}
                            >
                              Sub-link
                            </span>
                            <button
                              type="button"
                              className="theme-popup-sidebar-text-btn"
                              onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                openTextPopup();
                              }}
                            >
                              Text Override
                            </button>
                            <button
                              type="button"
                              className="theme-popup-border-hit theme-popup-border-hit--sidebar"
                              aria-label="Edit border"
                              onMouseEnter={() => setIsBorderHoverActive(true)}
                              onMouseLeave={() => setIsBorderHoverActive(false)}
                              onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                openBorderPopup();
                              }}
                            />
                          </aside>
                          <div className="theme-popup-main">
                            <div className="theme-popup-header-row">
                              <span
                                className="theme-popup-title"
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                  setDashboardPopup(true);
                                  setDetailPopup(null);
                                  setSiteTitlePopup(false);
                                  setNavbarPopup(false);
                                  setSurfacePopup(false);
                                }}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    setDashboardPopup(true);
                                    setDetailPopup(null);
                                    setSiteTitlePopup(false);
                                    setNavbarPopup(false);
                                    setSurfacePopup(false);
                                  }
                                }}
                              >
                                Dashboard
                              </span>
                              <button
                                type="button"
                                className="theme-popup-title-link theme-popup-title-link--center"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setTitlePopup(true);
                                  setDashboardPopup(false);
                                  setSiteTitlePopup(false);
                                  setDetailPopup(null);
                                  setNavbarPopup(false);
                                  setSurfacePopup(false);
                                }}
                              >
                                Dashboard Title
                              </button>
                              <div className="theme-popup-header-actions">
                                <button
                                  type="button"
                                  className="theme-popup-btn"
                                  onClick={() => setDetailPopup("primary")}
                                >
                                  Primary
                                </button>
                              </div>
                            </div>
                            <div
                              className="theme-popup-card"
                              role="button"
                              tabIndex={0}
                              onClick={(event) => {
                                if (event?.target?.closest?.(".theme-popup-chip")) return;
                                if (event?.target?.closest?.(".theme-popup-input")) return;
                                setSurfacePopup(true);
                                setDetailPopup(null);
                                setNavbarPopup(false);
                                setInputPopup(false);
                                setAccentPopup(false);
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  setSurfacePopup(true);
                                  setDetailPopup(null);
                                  setNavbarPopup(false);
                                  setInputPopup(false);
                                  setAccentPopup(false);
                                }
                              }}
                            >
                              <span className="theme-popup-card-title">Surface card</span>
                              <div className="theme-popup-row">
                                <div
                                  className="theme-popup-input"
                                  role="button"
                                  tabIndex={0}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setInputPopup(true);
                                    setSurfacePopup(false);
                                    setDashboardPopup(false);
                                    setNavbarPopup(false);
                                    setDetailPopup(null);
                                  }}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                      event.preventDefault();
                                      event.stopPropagation();
                                      setInputPopup(true);
                                      setSurfacePopup(false);
                                      setDashboardPopup(false);
                                      setNavbarPopup(false);
                                      setDetailPopup(null);
                                    }
                                  }}
                                />
                                <div
                                  className="theme-popup-chip"
                                  role="button"
                                  tabIndex={0}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setAccentPopup(true);
                                    setInputPopup(false);
                                    setSurfacePopup(false);
                                    setDashboardPopup(false);
                                    setNavbarPopup(false);
                                    setDetailPopup(null);
                                  }}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                      event.preventDefault();
                                      event.stopPropagation();
                                      setAccentPopup(true);
                                      setInputPopup(false);
                                      setSurfacePopup(false);
                                      setDashboardPopup(false);
                                      setNavbarPopup(false);
                                      setDetailPopup(null);
                                    }
                                  }}
                                >
                                  Accent
                                </div>
                              </div>
                            </div>
                            <div className="theme-popup-row theme-popup-alerts">
                              <span
                                className="theme-popup-alert theme-popup-success"
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                  openStatusPopup("success");
                                }}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    openStatusPopup("success");
                                  }
                                }}
                              >
                                Success
                              </span>
                              <span
                                className="theme-popup-alert theme-popup-warning"
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                  openStatusPopup("warning");
                                }}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    openStatusPopup("warning");
                                  }
                                }}
                              >
                                Warning
                              </span>
                              <span
                                className="theme-popup-alert theme-popup-danger"
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                  openStatusPopup("danger");
                                }}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    openStatusPopup("danger");
                                  }
                                }}
                              >
                                Danger
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="theme-token-actions">
                      <button
                        type="button"
                        className="btn theme-token-btn theme-token-btn--primary"
                        onClick={handleSaveThemeVariables}
                        disabled={variablesSaving}
                      >
                        {variablesSaving ? "Saving..." : "Save"}
                      </button>
                    </div>
                    {textPopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setTextPopup(false)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>Text Override</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setTextPopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">All text color</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Text color</span>
                                  <input
                                    type="color"
                                    value={textOverrideSettings.color}
                                    onChange={(event) =>
                                      updateTextOverrideSettings({
                                        color: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {detailPopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setDetailPopup(null)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>Primary Button</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setDetailPopup(null)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <p className="muted">
                              Detailed styling controls will be added here.
                            </p>
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Button gradient &amp; layout</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Gradient start</span>
                                  <input
                                    type="color"
                                    value={buttonGradient.start}
                                    onChange={(event) =>
                                      updateButtonGradient({
                                        ...buttonGradient,
                                        start: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Gradient end</span>
                                  <input
                                    type="color"
                                    value={buttonGradient.end}
                                    onChange={(event) =>
                                      updateButtonGradient({
                                        ...buttonGradient,
                                        end: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Gradient angle ({Math.round(buttonGradient.angle)}°)
                                  </span>
                                  <input
                                    type="range"
                                    min="0"
                                    max="360"
                                    value={buttonGradient.angle}
                                    onChange={(event) =>
                                      updateButtonGradient({
                                        ...buttonGradient,
                                        angle: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">Button radius</span>
                                  <input
                                    type="range"
                                    min="4"
                                    max="20"
                                    value={buttonRadius}
                                    onChange={(event) => updateButtonRadius(Number(event.target.value))}
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">Button shadow</span>
                                  <select
                                    className="form-input"
                                    value={buttonShadow}
                                    onChange={(event) => updateButtonShadow(event.target.value)}
                                  >
                                    <option value="none">None</option>
                                    <option value="soft">Soft</option>
                                    <option value="medium">Medium</option>
                                    <option value="strong">Strong</option>
                                  </select>
                                </label>
                              </div>
                            </div>
                            <div className="theme-detail-row">
                              <label className="theme-detail-label">State</label>
                              <select className="form-input" disabled>
                                <option>Default</option>
                                <option>Hover</option>
                                <option>Active</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {borderPopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setBorderPopup(false)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>Border</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setBorderPopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Template border</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Color</span>
                                  <input
                                    type="color"
                                    value={borderSettings.color}
                                    onChange={(event) =>
                                      updateBorderSettings({
                                        ...borderSettings,
                                        color: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Width ({borderSettings.width}px)
                                  </span>
                                  <input
                                    type="range"
                                    min="0"
                                    max="4"
                                    step="1"
                                    value={borderSettings.width}
                                    onChange={(event) =>
                                      updateBorderSettings({
                                        ...borderSettings,
                                        width: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Opacity ({Math.round(borderSettings.alpha * 100)}%)
                                  </span>
                                  <input
                                    type="range"
                                    min="0"
                                    max="1"
                                    step="0.05"
                                    value={borderSettings.alpha}
                                    onChange={(event) =>
                                      updateBorderSettings({
                                        ...borderSettings,
                                        alpha: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">Style</span>
                                  <select
                                    className="form-input"
                                    value={borderSettings.style}
                                    onChange={(event) =>
                                      updateBorderSettings({
                                        ...borderSettings,
                                        style: event.target.value,
                                      })
                                    }
                                  >
                                    <option value="solid">Solid</option>
                                    <option value="dashed">Dashed</option>
                                    <option value="dotted">Dotted</option>
                                  </select>
                                </label>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {navbarPopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setNavbarPopup(false)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>Navbar</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setNavbarPopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Navbar styling</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Gradient start</span>
                                  <input
                                    type="color"
                                    value={navbarSettings.start}
                                    onChange={(event) =>
                                      updateNavbarSettings({
                                        ...navbarSettings,
                                        start: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Gradient end</span>
                                  <input
                                    type="color"
                                    value={navbarSettings.end}
                                    onChange={(event) =>
                                      updateNavbarSettings({
                                        ...navbarSettings,
                                        end: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Gradient angle ({Math.round(navbarSettings.angle)}°)
                                  </span>
                                  <input
                                    type="range"
                                    min="0"
                                    max="360"
                                    value={navbarSettings.angle}
                                    onChange={(event) =>
                                      updateNavbarSettings({
                                        ...navbarSettings,
                                        angle: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Logo color</span>
                                  <input
                                    type="color"
                                    value={navbarSettings.title}
                                    onChange={(event) =>
                                      updateNavbarSettings({
                                        ...navbarSettings,
                                        title: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Link color</span>
                                  <input
                                    type="color"
                                    value={navbarSettings.link}
                                    onChange={(event) =>
                                      updateNavbarSettings({
                                        ...navbarSettings,
                                        link: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Hover/active</span>
                                  <input
                                    type="color"
                                    value={navbarSettings.hover}
                                    onChange={(event) =>
                                      updateNavbarSettings({
                                        ...navbarSettings,
                                        hover: event.target.value,
                                        active: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Border</span>
                                  <input
                                    type="color"
                                    value={navbarSettings.border}
                                    onChange={(event) =>
                                      updateNavbarSettings({
                                        ...navbarSettings,
                                        border: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Height ({Math.round(navbarSettings.height)}px)
                                  </span>
                                  <input
                                    type="range"
                                    min="48"
                                    max="80"
                                    value={navbarSettings.height}
                                    onChange={(event) =>
                                      updateNavbarSettings({
                                        ...navbarSettings,
                                        height: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {siteTitlePopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setSiteTitlePopup(false)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>Site Title</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setSiteTitlePopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Main title styling</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Color</span>
                                  <input
                                    type="color"
                                    value={navbarSettings.title}
                                    onChange={(event) =>
                                      updateNavbarSettings({
                                        ...navbarSettings,
                                        title: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Size ({navbarSettings.titleSize.toFixed(2)}rem)
                                  </span>
                                  <input
                                    type="range"
                                    min="1"
                                    max="2.2"
                                    step="0.05"
                                    value={navbarSettings.titleSize}
                                    onChange={(event) =>
                                      updateNavbarSettings({
                                        ...navbarSettings,
                                        titleSize: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Weight ({navbarSettings.titleWeight})
                                  </span>
                                  <input
                                    type="range"
                                    min="500"
                                    max="900"
                                    step="50"
                                    value={navbarSettings.titleWeight}
                                    onChange={(event) =>
                                      updateNavbarSettings({
                                        ...navbarSettings,
                                        titleWeight: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Letter spacing ({navbarSettings.titleSpacing.toFixed(2)}em)
                                  </span>
                                  <input
                                    type="range"
                                    min="0"
                                    max="0.12"
                                    step="0.01"
                                    value={navbarSettings.titleSpacing}
                                    onChange={(event) =>
                                      updateNavbarSettings({
                                        ...navbarSettings,
                                        titleSpacing: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {surfacePopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setSurfacePopup(false)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>Surface card</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setSurfacePopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Surface styling</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Background</span>
                                  <input
                                    type="color"
                                    value={surfaceSettings.background}
                                    onChange={(event) =>
                                      updateSurfaceSettings({
                                        ...surfaceSettings,
                                        background: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Border</span>
                                  <input
                                    type="color"
                                    value={surfaceSettings.border}
                                    onChange={(event) =>
                                      updateSurfaceSettings({
                                        ...surfaceSettings,
                                        border: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">Radius</span>
                                  <input
                                    type="range"
                                    min="8"
                                    max="20"
                                    value={surfaceSettings.radius}
                                    onChange={(event) =>
                                      updateSurfaceSettings({
                                        ...surfaceSettings,
                                        radius: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">Shadow</span>
                                  <select
                                    className="form-input"
                                    value={surfaceSettings.shadow}
                                    onChange={(event) =>
                                      updateSurfaceSettings({
                                        ...surfaceSettings,
                                        shadow: event.target.value,
                                      })
                                    }
                                  >
                                    <option value="none">None</option>
                                    <option value="soft">Soft</option>
                                    <option value="medium">Medium</option>
                                    <option value="strong">Strong</option>
                                  </select>
                                </label>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {dashboardPopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setDashboardPopup(false)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>Dashboard Background</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setDashboardPopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Background &amp; layout</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Gradient start</span>
                                  <input
                                    type="color"
                                    value={dashboardSettings.start}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        start: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Gradient end</span>
                                  <input
                                    type="color"
                                    value={dashboardSettings.end}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        end: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Gradient angle ({Math.round(dashboardSettings.angle)}°)
                                  </span>
                                  <input
                                    type="range"
                                    min="0"
                                    max="360"
                                    value={dashboardSettings.angle}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        angle: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Padding X ({dashboardSettings.paddingX.toFixed(2)}rem)
                                  </span>
                                  <input
                                    type="range"
                                    min="0.4"
                                    max="1.6"
                                    step="0.05"
                                    value={dashboardSettings.paddingX}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        paddingX: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Padding Y ({dashboardSettings.paddingY.toFixed(2)}rem)
                                  </span>
                                  <input
                                    type="range"
                                    min="0.4"
                                    max="1.6"
                                    step="0.05"
                                    value={dashboardSettings.paddingY}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        paddingY: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Header start</span>
                                  <input
                                    type="color"
                                    value={dashboardSettings.headerStart}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        headerStart: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Header end</span>
                                  <input
                                    type="color"
                                    value={dashboardSettings.headerEnd}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        headerEnd: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Header border</span>
                                  <input
                                    type="color"
                                    value={dashboardSettings.headerBorder}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        headerBorder: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Header radius ({Math.round(dashboardSettings.headerRadius)}px)
                                  </span>
                                  <input
                                    type="range"
                                    min="8"
                                    max="24"
                                    value={dashboardSettings.headerRadius}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        headerRadius: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Header height ({Math.round(dashboardSettings.headerHeight)}px)
                                  </span>
                                  <input
                                    type="range"
                                    min="56"
                                    max="84"
                                    value={dashboardSettings.headerHeight}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        headerHeight: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Title color</span>
                                  <input
                                    type="color"
                                    value={dashboardSettings.titleColor}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        titleColor: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Title size ({dashboardSettings.titleSize.toFixed(2)}rem)
                                  </span>
                                  <input
                                    type="range"
                                    min="1"
                                    max="1.8"
                                    step="0.05"
                                    value={dashboardSettings.titleSize}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        titleSize: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Title weight ({dashboardSettings.titleWeight})
                                  </span>
                                  <input
                                    type="range"
                                    min="500"
                                    max="800"
                                    step="50"
                                    value={dashboardSettings.titleWeight}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        titleWeight: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Letter spacing ({dashboardSettings.titleSpacing.toFixed(2)}em)
                                  </span>
                                  <input
                                    type="range"
                                    min="0"
                                    max="0.1"
                                    step="0.01"
                                    value={dashboardSettings.titleSpacing}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        titleSpacing: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {titlePopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setTitlePopup(false)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>Dashboard Title</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setTitlePopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Title styling</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Title color</span>
                                  <input
                                    type="color"
                                    value={dashboardSettings.titleColor}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        titleColor: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Title size ({dashboardSettings.titleSize.toFixed(2)}rem)
                                  </span>
                                  <input
                                    type="range"
                                    min="1"
                                    max="1.8"
                                    step="0.05"
                                    value={dashboardSettings.titleSize}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        titleSize: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Title weight ({dashboardSettings.titleWeight})
                                  </span>
                                  <input
                                    type="range"
                                    min="500"
                                    max="800"
                                    step="50"
                                    value={dashboardSettings.titleWeight}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        titleWeight: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Letter spacing ({dashboardSettings.titleSpacing.toFixed(2)}em)
                                  </span>
                                  <input
                                    type="range"
                                    min="0"
                                    max="0.1"
                                    step="0.01"
                                    value={dashboardSettings.titleSpacing}
                                    onChange={(event) =>
                                      updateDashboardSettings({
                                        ...dashboardSettings,
                                        titleSpacing: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {inputPopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setInputPopup(false)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>Input field</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setInputPopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Input styling</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Background</span>
                                  <input
                                    type="color"
                                    value={inputSettings.background}
                                    onChange={(event) =>
                                      updateInputSettings({
                                        ...inputSettings,
                                        background: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Border</span>
                                  <input
                                    type="color"
                                    value={inputSettings.border}
                                    onChange={(event) =>
                                      updateInputSettings({
                                        ...inputSettings,
                                        border: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Text</span>
                                  <input
                                    type="color"
                                    value={inputSettings.text}
                                    onChange={(event) =>
                                      updateInputSettings({
                                        ...inputSettings,
                                        text: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Placeholder</span>
                                  <input
                                    type="color"
                                    value={inputSettings.placeholder}
                                    onChange={(event) =>
                                      updateInputSettings({
                                        ...inputSettings,
                                        placeholder: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Radius ({Math.round(inputSettings.radius)}px)
                                  </span>
                                  <input
                                    type="range"
                                    min="4"
                                    max="16"
                                    value={inputSettings.radius}
                                    onChange={(event) =>
                                      updateInputSettings({
                                        ...inputSettings,
                                        radius: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Height ({Math.round(inputSettings.height)}px)
                                  </span>
                                  <input
                                    type="range"
                                    min="28"
                                    max="48"
                                    value={inputSettings.height}
                                    onChange={(event) =>
                                      updateInputSettings({
                                        ...inputSettings,
                                        height: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">Shadow</span>
                                  <select
                                    className="form-input"
                                    value={inputSettings.shadow}
                                    onChange={(event) =>
                                      updateInputSettings({
                                        ...inputSettings,
                                        shadow: event.target.value,
                                      })
                                    }
                                  >
                                    <option value="none">None</option>
                                    <option value="soft">Soft</option>
                                    <option value="medium">Medium</option>
                                    <option value="strong">Strong</option>
                                  </select>
                                </label>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {accentPopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setAccentPopup(false)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>Accent badge</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setAccentPopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Accent styling</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Background</span>
                                  <input
                                    type="color"
                                    value={accentSettings.background}
                                    onChange={(event) =>
                                      updateAccentSettings({
                                        ...accentSettings,
                                        background: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Border</span>
                                  <input
                                    type="color"
                                    value={accentSettings.border}
                                    onChange={(event) =>
                                      updateAccentSettings({
                                        ...accentSettings,
                                        border: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Text</span>
                                  <input
                                    type="color"
                                    value={accentSettings.text}
                                    onChange={(event) =>
                                      updateAccentSettings({
                                        ...accentSettings,
                                        text: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">
                                    Radius ({Math.round(accentSettings.radius)}px)
                                  </span>
                                  <input
                                    type="range"
                                    min="8"
                                    max="999"
                                    value={accentSettings.radius}
                                    onChange={(event) =>
                                      updateAccentSettings({
                                        ...accentSettings,
                                        radius: Number(event.target.value),
                                      })
                                    }
                                  />
                                </label>
                                <label className="theme-advanced-row">
                                  <span className="theme-advanced-label">Shadow</span>
                                  <select
                                    className="form-input"
                                    value={accentSettings.shadow}
                                    onChange={(event) =>
                                      updateAccentSettings({
                                        ...accentSettings,
                                        shadow: event.target.value,
                                      })
                                    }
                                  >
                                    <option value="none">None</option>
                                    <option value="soft">Soft</option>
                                    <option value="medium">Medium</option>
                                    <option value="strong">Strong</option>
                                  </select>
                                </label>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {statusPopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setStatusPopup(false)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>{activeStatusConfig.label} badge</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setStatusPopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">
                                {activeStatusConfig.label} styling
                              </div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Background</span>
                                  <input
                                    type="color"
                                    value={statusSettings[activeStatusConfig.bgKey]}
                                    onChange={(event) =>
                                      updateStatusSettings({
                                        ...statusSettings,
                                        [activeStatusConfig.bgKey]: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Border</span>
                                  <input
                                    type="color"
                                    value={statusSettings[activeStatusConfig.borderKey]}
                                    onChange={(event) =>
                                      updateStatusSettings({
                                        ...statusSettings,
                                        [activeStatusConfig.borderKey]: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Text</span>
                                  <input
                                    type="color"
                                    value={statusSettings[activeStatusConfig.textKey]}
                                    onChange={(event) =>
                                      updateStatusSettings({
                                        ...statusSettings,
                                        [activeStatusConfig.textKey]: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {backgroundPopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setBackgroundPopup(false)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>App background</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setBackgroundPopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Background gradient</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Start</span>
                                  <input
                                    type="color"
                                    value={backgroundSettings.start}
                                    onChange={(event) =>
                                      updateBackgroundSettings({
                                        ...backgroundSettings,
                                        start: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Mid</span>
                                  <input
                                    type="color"
                                    value={backgroundSettings.mid}
                                    onChange={(event) =>
                                      updateBackgroundSettings({
                                        ...backgroundSettings,
                                        mid: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">End</span>
                                  <input
                                    type="color"
                                    value={backgroundSettings.end}
                                    onChange={(event) =>
                                      updateBackgroundSettings({
                                        ...backgroundSettings,
                                        end: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {userCardPopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setUserCardPopup(false)}
                      >
                        <div
                          className="theme-detail-modal"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>User Card</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setUserCardPopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">User card</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Card bg</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.cardBg}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        cardBg: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Card border</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.cardBorder}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        cardBorder: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Name</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.name}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        name: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Role</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.role}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        role: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {sidebarPopup && (
                      <div
                        className="theme-detail-backdrop"
                        role="presentation"
                        onClick={() => setSidebarPopup(false)}
                      >
                        <div
                          className="theme-detail-modal theme-detail-modal--sidebar"
                          role="dialog"
                          aria-modal="true"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="theme-detail-header">
                            <h5>{sidebarPopupTarget === "sub" ? "Sidebar Sub-Links" : "Sidebar Links"}</h5>
                            <button
                              type="button"
                              className="btn theme-popup-close"
                              onClick={() => setSidebarPopup(false)}
                            >
                              X
                            </button>
                          </div>
                          <div className="theme-detail-body theme-detail-body--sidebar">
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Sidebar shell</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Nav bg</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.navBg}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        navBg: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Section text</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.sectionText}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        sectionText: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Divider</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.divider}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        divider: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Main link</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Link text</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.link}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        link: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Link hover</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.linkHoverBg}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        linkHoverBg: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Link active</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.linkActiveBg}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        linkActiveBg: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                            <div className="theme-advanced-settings">
                              <div className="theme-advanced-title">Sub-link</div>
                              <div className="theme-advanced-grid">
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Sublink text</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.sublink}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        sublink: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Sublink hover</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.sublinkHoverBg}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        sublinkHoverBg: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="theme-advanced-row">
                                  <span className="theme-advanced-label">Sublink active</span>
                                  <input
                                    type="color"
                                    value={sidebarSettings.sublinkActiveBg}
                                    onChange={(event) =>
                                      updateSidebarSettings({
                                        ...sidebarSettings,
                                        sublinkActiveBg: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>
          </section>
        </div>
      </div>
    </>
  );
}

