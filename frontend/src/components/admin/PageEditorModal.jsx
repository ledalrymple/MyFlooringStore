import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AppModal from "../layout/AppModal";
import { getLayout, updateLayout } from "../../services/layoutSettingsService";
import { sanitizeLayoutConfig } from "../../pageEditor/utils/layoutSanitizer";
import {
  PAGE_EDITOR_CANVAS_SELECTION_ID,
  applyMarqueeSelection,
  normalizeMarqueeRect,
  rectsIntersect,
  setSingleSelection,
  toggleSelection,
} from "../../pageEditor/utils/selectionUtils";
import {
  alignSelectionLayouts,
  distributeSelectionLayouts,
} from "../../pageEditor/utils/arrangeUtils";
import {
  readClipboardElements,
  writeClipboardElements,
} from "../../pageEditor/utils/clipboardUtils";
import {
  bringSelectionBackward,
  bringSelectionForward,
  getLayerDisplayName,
  reorderElementByDrop,
  sendSelectionToBack,
  sendSelectionToFront,
} from "../../pageEditor/utils/layersUtils";
import {
  clampZoom,
  clientToCanvasPoint,
  getPanForZoomAroundPoint,
  zoomToScale,
} from "../../pageEditor/utils/canvasViewport";
import { resolveGuidesSnap } from "../../pageEditor/utils/guidesSnap";
import {
  ELEMENT_TYPES,
  getDefaultElement,
  renderElement as renderRegistryElement,
} from "../../pageEditor/registry/elementRegistry";
import {
  deleteTemplate,
  listTemplates,
  loadTemplate,
  saveTemplate,
} from "../../pageEditor/utils/layoutTemplates";

const BREAKPOINTS = [
  { id: "desktop", label: "Desktop", width: 980, height: 760 },
  { id: "tablet", label: "Tablet", width: 768, height: 900 },
  { id: "mobile", label: "Mobile", width: 390, height: 844 },
];

const PAGE_ROUTE_REGISTRY = [
  { id: "dashboard", label: "Dashboard", path: "/dashboard" },
  { id: "inventory", label: "Inventory", path: "/dashboard/inventory" },
  { id: "purchase-orders", label: "Purchase Orders", path: "/dashboard/purchase-orders" },
  { id: "special-orders", label: "Special Orders", path: "/dashboard/special-orders" },
  { id: "orders", label: "Orders", path: "/dashboard/orders" },
  { id: "quotes", label: "Quotes", path: "/dashboard/quotes" },
  { id: "vendors", label: "Vendors", path: "/dashboard/vendors" },
  { id: "notes", label: "Notes", path: "/dashboard/notes" },
  { id: "owner-settings", label: "Owner Settings", path: "/dashboard/settings/owner" },
  { id: "customer-settings", label: "Customer Settings", path: "/dashboard/settings/customers" },
  { id: "appearance-settings", label: "Appearance Settings", path: "/dashboard/settings/appearance" },
];

const PAGE_MODULES = import.meta.glob("../../pages/**/*.jsx");

const PAGE_ID_BLACKLIST = new Set([
  "app",
  "home",
  "about",
  "contact",
  "products",
  "profile",
  "dashboard",
  "ownercontrolpanel",
]);

const DEFAULT_LAYOUT = {
  version: 2,
  gridSize: 8,
  showGrid: true,
  columns: 3,
  canvas: BREAKPOINTS.reduce((acc, breakpoint) => {
    acc[breakpoint.id] = { width: breakpoint.width, height: breakpoint.height };
    return acc;
  }, {}),
  elements: [],
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const ELEMENT_Z_INDEX_STEP = 10;
const PAGE_EDITOR_SNAP_ENABLED_KEY = "pageEditor.snapEnabled";
const PAGE_EDITOR_GRID_STEP_KEY = "pageEditor.gridStepPx";
const PAGE_EDITOR_ZOOM_KEY = "pageEditor.zoom";
const PAGE_EDITOR_SHOW_GRID_KEY = "pageEditor.showGrid";
const PAGE_EDITOR_SHOW_GUIDES_KEY = "pageEditor.showGuides";
const PAGE_EDITOR_MIN_SIZE = 24;
const CANVAS_AUTO_EXPAND_PADDING = 24;
const FIXED_LAYOUT_ELEMENT_IDS = new Set([
  "inventory-popup-title",
  "inventory-popup-close-button",
  "inventory-popup-submit-button",
]);

const deepClone = (value) => {
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(value);
    } catch {
      // noop
    }
  }
  return JSON.parse(JSON.stringify(value));
};

const joinClasses = (...values) => values.filter(Boolean).join(" ");

const TB_FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const TB_INPUT_CLASS = joinClasses(
  "h-9 rounded-lg border border-border/60 bg-background px-2 text-xs text-foreground",
  "disabled:cursor-not-allowed disabled:opacity-50",
  TB_FOCUS_RING
);

function ToolbarShell({ children, className = "" }) {
  return (
    <div className={joinClasses("rounded-xl border border-border/60 bg-background/80 p-2 shadow-sm backdrop-blur", className)}>
      {children}
    </div>
  );
}

function ToolbarGroup({ children, className = "" }) {
  return <div className={joinClasses("flex flex-wrap items-center gap-2", className)}>{children}</div>;
}

function TBBadge({ children, tone = "neutral", className = "" }) {
  const toneClasses =
    tone === "success"
      ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-200"
      : tone === "muted"
      ? "border-border/70 bg-muted/45 text-muted"
      : "border-border/70 bg-muted/35 text-muted";
  return (
    <span className={joinClasses("inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium", toneClasses, className)}>
      {children}
    </span>
  );
}

function TBButton({ children, variant = "secondary", size = "sm", pressed = false, className = "", ...props }) {
  const variantClasses =
    variant === "primary"
      ? "border border-accent/40 bg-accent text-accent-foreground hover:bg-accent/90"
      : variant === "ghost"
      ? "border border-transparent bg-transparent text-muted hover:border-border/40 hover:bg-muted/50 hover:text-foreground"
      : "border border-border/60 bg-background/70 text-foreground hover:bg-muted/60";
  const sizeClasses = size === "md" ? "h-10 px-3.5 text-sm" : "h-9 px-3 text-xs";
  return (
    <button
      type="button"
      className={joinClasses(
        "inline-flex items-center justify-center rounded-lg transition disabled:cursor-not-allowed disabled:opacity-50",
        TB_FOCUS_RING,
        sizeClasses,
        variantClasses,
        pressed ? "ring-1 ring-accent/30" : "",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

function ToolbarSection({ title, badge, children, className = "" }) {
  return (
    <details className={joinClasses("group overflow-hidden rounded-xl border border-border/60 bg-background/70", className)}>
      <summary
        className={joinClasses(
          "flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/80 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted transition",
          TB_FOCUS_RING
        )}
      >
        <div className="flex items-center gap-2">
          <span>{title}</span>
          {badge ? <TBBadge tone="muted">{badge}</TBBadge> : null}
        </div>
        <span className="text-xs text-muted transition-transform duration-150 group-open:-rotate-180">▾</span>
      </summary>
      <div className="mt-2 space-y-2">{children}</div>
    </details>
  );
}

const HIDE_OPTION_TYPE_META = {
  text: { label: "Text", icon: "T", tone: "text-sky-200 border-sky-500/40 bg-sky-500/10" },
  button: { label: "Button", icon: "B", tone: "text-indigo-200 border-indigo-500/40 bg-indigo-500/10" },
  image: { label: "Image", icon: "I", tone: "text-violet-200 border-violet-500/40 bg-violet-500/10" },
  divider: { label: "Divider", icon: "-", tone: "text-slate-200 border-slate-500/40 bg-slate-500/10" },
  spacer: { label: "Spacer", icon: "S", tone: "text-slate-200 border-slate-500/40 bg-slate-500/10" },
  container: { label: "Container", icon: "C", tone: "text-cyan-200 border-cyan-500/40 bg-cyan-500/10" },
  input: { label: "Input", icon: "In", tone: "text-emerald-200 border-emerald-500/40 bg-emerald-500/10" },
  select: { label: "Select", icon: "Se", tone: "text-teal-200 border-teal-500/40 bg-teal-500/10" },
  badge: { label: "Badge", icon: "Ba", tone: "text-amber-200 border-amber-500/40 bg-amber-500/10" },
  card: { label: "Card", icon: "Ca", tone: "text-orange-200 border-orange-500/40 bg-orange-500/10" },
};

const resolveHideOptionType = ({ mappedType, label, key }) => {
  const normalizedMappedType = String(mappedType || "").toLowerCase();
  if (normalizedMappedType && HIDE_OPTION_TYPE_META[normalizedMappedType]) {
    return normalizedMappedType;
  }
  const probe = `${label || ""} ${key || ""}`.toLowerCase();
  if (probe.includes("image") || probe.includes("photo") || probe.includes("pic")) return "image";
  if (probe.includes("button") || probe.includes("cta")) return "button";
  if (probe.includes("select") || probe.includes("dropdown")) return "select";
  if (probe.includes("badge") || probe.includes("pill")) return "badge";
  if (probe.includes("panel") || probe.includes("card")) return "card";
  if (probe.includes("divider")) return "divider";
  if (probe.includes("space")) return "spacer";
  if (probe.includes("container")) return "container";
  if (probe.includes("text") || probe.includes("title") || probe.includes("description") || probe.includes("note")) {
    return "text";
  }
  return "input";
};

const readSnapEnabledPreference = () => {
  if (typeof window === "undefined") return true;
  const raw = window.localStorage.getItem(PAGE_EDITOR_SNAP_ENABLED_KEY);
  if (raw === null) return true;
  return raw !== "false";
};

const readGridStepPreference = () => {
  if (typeof window === "undefined") return 8;
  const raw = Number(window.localStorage.getItem(PAGE_EDITOR_GRID_STEP_KEY));
  return clamp(Number.isFinite(raw) ? raw : 8, 2, 64);
};

const readZoomPreference = () => {
  if (typeof window === "undefined") return 100;
  return clampZoom(window.localStorage.getItem(PAGE_EDITOR_ZOOM_KEY));
};

const readShowGridPreference = () => {
  if (typeof window === "undefined") return true;
  const raw = window.localStorage.getItem(PAGE_EDITOR_SHOW_GRID_KEY);
  if (raw === null) return true;
  return raw !== "false";
};

const readShowGuidesPreference = () => {
  if (typeof window === "undefined") return true;
  const raw = window.localStorage.getItem(PAGE_EDITOR_SHOW_GUIDES_KEY);
  if (raw === null) return true;
  return raw !== "false";
};

const snapValue = (value, step) => Math.round(value / step) * step;

const normalizeLayoutForCanvas = ({
  layout,
  canvasWidth,
  canvasHeight,
  snapEnabled,
  gridStepPx,
  minW = PAGE_EDITOR_MIN_SIZE,
  minH = PAGE_EDITOR_MIN_SIZE,
}) => {
  let next = {
    x: Number(layout?.x) || 0,
    y: Number(layout?.y) || 0,
    w: Math.max(minW, Number(layout?.w) || minW),
    h: Math.max(minH, Number(layout?.h) || minH),
  };

  if (snapEnabled) {
    next = {
      x: snapValue(next.x, gridStepPx),
      y: snapValue(next.y, gridStepPx),
      w: snapValue(next.w, gridStepPx),
      h: snapValue(next.h, gridStepPx),
    };
  }

  next.w = clamp(next.w, minW, canvasWidth);
  next.h = clamp(next.h, minH, canvasHeight);
  next.x = clamp(next.x, 0, Math.max(0, canvasWidth - next.w));
  next.y = clamp(next.y, 0, Math.max(0, canvasHeight - next.h));

  if (snapEnabled) {
    next.x = snapValue(next.x, gridStepPx);
    next.y = snapValue(next.y, gridStepPx);
    next.w = snapValue(next.w, gridStepPx);
    next.h = snapValue(next.h, gridStepPx);
    next.w = clamp(next.w, minW, canvasWidth);
    next.h = clamp(next.h, minH, canvasHeight);
    next.x = clamp(next.x, 0, Math.max(0, canvasWidth - next.w));
    next.y = clamp(next.y, 0, Math.max(0, canvasHeight - next.h));
  }

  return next;
};

const resolveExpandedCanvasSize = ({
  canvasWidth,
  canvasHeight,
  layouts,
  padding = CANVAS_AUTO_EXPAND_PADDING,
}) => {
  const entries = Array.isArray(layouts) ? layouts : [layouts];
  let nextWidth = Number(canvasWidth) || 320;
  let nextHeight = Number(canvasHeight) || 320;
  entries.forEach((layout) => {
    if (!layout || typeof layout !== "object") return;
    const right = (Number(layout.x) || 0) + Math.max(PAGE_EDITOR_MIN_SIZE, Number(layout.w) || PAGE_EDITOR_MIN_SIZE);
    const bottom = (Number(layout.y) || 0) + Math.max(PAGE_EDITOR_MIN_SIZE, Number(layout.h) || PAGE_EDITOR_MIN_SIZE);
    if (Number.isFinite(right)) {
      nextWidth = Math.max(nextWidth, Math.round(right + padding));
    }
    if (Number.isFinite(bottom)) {
      nextHeight = Math.max(nextHeight, Math.round(bottom + padding));
    }
  });
  return {
    width: clamp(nextWidth, 320, 2200),
    height: clamp(nextHeight, 320, 2200),
  };
};

const isFixedLayoutElementId = (elementId) => FIXED_LAYOUT_ELEMENT_IDS.has(String(elementId || ""));

const titleCase = (value) =>
  value
    .replace(/([A-Z])/g, " $1")
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (char) => char.toUpperCase());

const buildPageOptions = () => {
  const byId = new Map();
  PAGE_ROUTE_REGISTRY.forEach((page) => byId.set(page.id, { ...page }));
  Object.keys(PAGE_MODULES).forEach((filePath) => {
    const filename = filePath.split("/").pop()?.replace(/\.jsx$/, "") || "";
    const lower = filename.toLowerCase();
    if (!filename || PAGE_ID_BLACKLIST.has(lower)) return;
    const pageId = lower.replace(/page$/, "").replace(/[^a-z0-9]+/g, "-");
    if (!pageId || byId.has(pageId)) return;
    byId.set(pageId, { id: pageId, label: titleCase(filename), path: "" });
  });
  return [...byId.values()].sort((a, b) => a.label.localeCompare(b.label));
};

const PAGE_OPTIONS = buildPageOptions();

const createBreakpointCounts = () => {
  const counts = {};
  BREAKPOINTS.forEach((breakpoint) => {
    counts[breakpoint.id] = 0;
  });
  return counts;
};

const tallyElementsByBreakpoint = (layout = {}) => {
  const counts = createBreakpointCounts();
  const elements = Array.isArray(layout.elements) ? layout.elements : [];
  elements.forEach((element) => {
    if (!element || typeof element !== "object") return;
    const layouts = element.layout;
    if (!layouts || typeof layouts !== "object") return;
    BREAKPOINTS.forEach((breakpoint) => {
      if (layouts[breakpoint.id]) {
        counts[breakpoint.id] += 1;
      }
    });
  });
  return counts;
};

const getBreakpointConfig = (breakpointId) =>
  BREAKPOINTS.find((item) => item.id === breakpointId) || BREAKPOINTS[0];

const createDefaultElementLayout = (type, index, breakpointId) => {
  const base = getBreakpointConfig(breakpointId);
  const xOffset = 24 + (index % 4) * 24;
  const yOffset = 24 + index * 14;
  const fallback = getDefaultElement(type).defaultLayout || getDefaultElement("text").defaultLayout;
  return {
    x: clamp(xOffset, 0, Math.max(0, base.width - fallback.w)),
    y: clamp(yOffset, 0, Math.max(0, base.height - fallback.h)),
    w: fallback.w,
    h: fallback.h,
  };
};

const createElement = (type, elementId, index) => ({
  id: elementId,
  type,
  zIndex: (index + 1) * ELEMENT_Z_INDEX_STEP,
  displayName: "",
  locked: false,
  hidden: false,
  props: getDefaultElement(type).props,
  layout: {
    desktop: createDefaultElementLayout(type, index, "desktop"),
    tablet: createDefaultElementLayout(type, index, "tablet"),
    mobile: createDefaultElementLayout(type, index, "mobile"),
  },
});

const migrateLayoutConfig = (rawLayout) => {
  if (!rawLayout || typeof rawLayout !== "object") return deepClone(DEFAULT_LAYOUT);
  const normalized = deepClone(DEFAULT_LAYOUT);
  normalized.gridSize = Number(rawLayout.gridSize) || DEFAULT_LAYOUT.gridSize;
  normalized.showGrid = rawLayout.showGrid !== undefined ? Boolean(rawLayout.showGrid) : true;
  normalized.columns = Number(rawLayout.columns) || DEFAULT_LAYOUT.columns;
  normalized.canvas = BREAKPOINTS.reduce((acc, breakpoint) => {
    const candidate = rawLayout.canvas?.[breakpoint.id] || {};
    acc[breakpoint.id] = {
      width: clamp(Number(candidate.width) || breakpoint.width, 320, 2200),
      height: clamp(Number(candidate.height) || breakpoint.height, 320, 2200),
    };
    return acc;
  }, {});
  if (Array.isArray(rawLayout.elements) && rawLayout.elements.length) {
    const mappedElements = rawLayout.elements
      .filter((element) => element && typeof element === "object")
      .map((element, index) => {
        const type = typeof element.type === "string" ? element.type : "text";
        const defaultElement = getDefaultElement(type);
        const fallbackLayout = createDefaultElementLayout(type, index, "desktop");
        const candidateZIndex = Number(element.zIndex);
        const next = {
          id: element.id || `element-${index + 1}`,
          type,
          zIndex: Number.isFinite(candidateZIndex)
            ? candidateZIndex
            : (index + 1) * ELEMENT_Z_INDEX_STEP,
          displayName: typeof element.displayName === "string" ? element.displayName : "",
          locked: Boolean(element.locked),
          hidden: Boolean(element.hidden),
          props: {
            ...(defaultElement.props || {}),
            ...(element.props || {}),
            style: {
              ...((defaultElement.props && defaultElement.props.style) || {}),
              ...((element.props && element.props.style) || {}),
            },
          },
          layout: {},
        };
        BREAKPOINTS.forEach((bp) => {
          const candidate = element.layout?.[bp.id];
          next.layout[bp.id] = {
            x: Number(candidate?.x ?? fallbackLayout.x) || 0,
            y: Number(candidate?.y ?? fallbackLayout.y) || 0,
            w: Number(candidate?.w ?? fallbackLayout.w) || fallbackLayout.w,
            h: Number(candidate?.h ?? fallbackLayout.h) || fallbackLayout.h,
          };
        });
        next.__sourceIndex = index;
        return next;
      });
    mappedElements.sort(
      (left, right) =>
        (Number(left?.zIndex) || 0) - (Number(right?.zIndex) || 0) ||
        (Number(left?.__sourceIndex) || 0) - (Number(right?.__sourceIndex) || 0)
    );
    mappedElements.forEach((element, index) => {
      element.zIndex = (index + 1) * ELEMENT_Z_INDEX_STEP;
      delete element.__sourceIndex;
    });
    normalized.elements = mappedElements;
    return normalized;
  }
  if (Array.isArray(rawLayout.widgets) && rawLayout.widgets.length) {
    normalized.elements = rawLayout.widgets.map((widget, index) => {
      const next = createElement("text", widget.id || `legacy-widget-${index + 1}`, index);
      next.props.text = widget.id ? `Legacy widget: ${widget.id}` : next.props.text;
      return next;
    });
  }
  return normalized;
};

const mergeSourceElements = (baseLayout, sourceLayout) => {
  if (!sourceLayout || !Array.isArray(sourceLayout.elements) || !sourceLayout.elements.length) {
    return baseLayout;
  }
  const next = deepClone(baseLayout);
  const sourceIds = new Set(sourceLayout.elements.map((element) => element?.id).filter(Boolean));
  const hasInventorySourceElements = sourceLayout.elements.some((element) =>
    String(element?.id || "").startsWith("inventory-popup-")
  );
  if (hasInventorySourceElements) {
    next.elements = next.elements.filter((element) => {
      const id = String(element?.id || "");
      if (!id.startsWith("inventory-popup-")) {
        return true;
      }
      return sourceIds.has(id);
    });
    if (sourceLayout.canvas && typeof sourceLayout.canvas === "object") {
      next.canvas = BREAKPOINTS.reduce((acc, breakpoint) => {
        const sourceCanvas = sourceLayout.canvas?.[breakpoint.id] || {};
        const currentCanvas = next.canvas?.[breakpoint.id] || {};
        acc[breakpoint.id] = {
          width: clamp(
            Math.max(
              Number(currentCanvas.width) || breakpoint.width,
              Number(sourceCanvas.width) || breakpoint.width
            ),
            320,
            2200
          ),
          height: clamp(
            Math.max(
              Number(currentCanvas.height) || breakpoint.height,
              Number(sourceCanvas.height) || breakpoint.height
            ),
            320,
            2200
          ),
        };
        return acc;
      }, {});
    }
  }
  const byId = new Map(next.elements.map((element) => [element.id, element]));
  sourceLayout.elements.forEach((sourceElement) => {
    if (!sourceElement?.id) return;
    const existing = byId.get(sourceElement.id);
    if (!existing) {
      next.elements.push(deepClone(sourceElement));
      return;
    }
    if (FIXED_LAYOUT_ELEMENT_IDS.has(sourceElement.id)) {
      if (sourceElement.layout && typeof sourceElement.layout === "object") {
        existing.layout = deepClone(sourceElement.layout);
      }
      if (sourceElement.props && typeof sourceElement.props === "object") {
        existing.props = deepClone(sourceElement.props);
      }
      return;
    }
    if (sourceElement.props?.formField) {
      existing.props = existing.props || {};
      existing.props.formField = {
        ...(sourceElement.props.formField || {}),
        ...(existing.props.formField || {}),
        value:
          sourceElement.props.formField.value ??
          existing.props.formField?.value ??
          "",
      };
    }
  });
  reindexElementsByOrder(next.elements);
  return next;
};

const getElementLayout = (element, breakpointId) =>
  element?.layout?.[breakpointId] || createDefaultElementLayout(element?.type || "text", 0, breakpointId);

const getCanvasSizeFromDoc = (doc, breakpointId) => {
  const fallback = getBreakpointConfig(breakpointId);
  const configured = doc?.canvas?.[breakpointId] || {};
  return {
    width: clamp(Number(configured.width) || fallback.width, 320, 2200),
    height: clamp(Number(configured.height) || fallback.height, 320, 2200),
  };
};

const getElementFormFieldKey = (element) =>
  typeof element?.props?.formField?.fieldKey === "string"
    ? element.props.formField.fieldKey
    : "";

const reindexElementsByOrder = (elements) => {
  if (!Array.isArray(elements)) return;
  elements.forEach((element, index) => {
    if (!element || typeof element !== "object") return;
    element.zIndex = (index + 1) * ELEMENT_Z_INDEX_STEP;
    if (element.locked === undefined) {
      element.locked = false;
    }
  });
};

const resolveElementStyle = (element, breakpointId, { selected = false, hovered = false, previewMode = false } = {}) => {
  const layout = getElementLayout(element, breakpointId);
  const showFocusRing = selected && !previewMode;
  const showHoverRing = hovered && !previewMode && !selected;
  const layoutLocked = Boolean(element?.locked) || isFixedLayoutElementId(element?.id);
  const isDivider = element?.type === "divider";
  return {
    position: "absolute",
    left: `${layout.x}px`,
    top: `${layout.y}px`,
    width: `${layout.w}px`,
    height: `${layout.h}px`,
    border: isDivider
      ? showFocusRing
        ? "1px dashed rgba(148,163,184,0.6)"
        : "1px solid transparent"
      : previewMode
      ? "1px solid rgba(148,163,184,0.18)"
      : showFocusRing
      ? "1.5px solid rgba(56,189,248,0.95)"
      : "1px solid rgba(71,85,105,0.62)",
    borderRadius: isDivider ? "0" : "8px",
    background: isDivider ? "transparent" : previewMode ? "rgba(15,23,42,0.22)" : "rgba(15,23,42,0.66)",
    overflow: element?.type === "divider" ? "visible" : "hidden",
    zIndex: Number(element?.zIndex) || 1,
    cursor: previewMode ? "default" : layoutLocked ? "default" : "move",
    pointerEvents: previewMode ? "none" : "auto",
    boxShadow: isDivider
      ? "none"
      : showFocusRing
      ? "0 0 0 1px rgba(56,189,248,0.52), 0 6px 20px rgba(2,132,199,0.18)"
      : showHoverRing
      ? "0 0 0 1px rgba(148,163,184,0.48)"
      : "none",
  };
};

function ElementPreview({ element }) {
  return renderRegistryElement(element);
}

function HiddenRow({
  id,
  icon,
  typeTone,
  typeLabel,
  label,
  hidden,
  locked,
  unmapped,
  canToggleLock = true,
  selected,
  onSelect,
  onToggleHidden,
  onToggleLock,
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect?.(event);
        }
      }}
      className={`group flex items-center gap-2 rounded-xl border px-2 py-1.5 transition ${
        selected
          ? "border-accent/50 bg-accent/10 ring-1 ring-accent/30"
          : "border-border/60 bg-surface/25 hover:border-border/80 hover:bg-surface/40"
      } ${hidden ? "opacity-60" : ""}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md border border-border/70 bg-muted/35 text-[10px] font-semibold text-muted">
          {icon}
        </span>
        <div className="min-w-0">
          <div className={`truncate text-xs ${hidden ? "text-muted line-through" : "text-slate-200"}`} title={id}>
            {label}
          </div>
        </div>
      </div>
      <span className={joinClasses("rounded-full border px-2 py-0.5 text-[10px] font-medium", typeTone || "")}>
        {typeLabel}
      </span>
      {unmapped ? <TBBadge tone="muted">Unmapped</TBBadge> : null}
      <button
        type="button"
        className={joinClasses(
          "inline-flex h-6 min-w-[26px] items-center justify-center rounded-md border border-border/60 bg-background/60 px-1.5 text-[11px] text-muted transition hover:bg-muted/55",
          TB_FOCUS_RING
        )}
        onClick={(event) => {
          event.stopPropagation();
          onToggleLock?.();
        }}
        aria-label={`${locked ? "Unlock" : "Lock"} element ${label}`}
        disabled={!canToggleLock}
      >
        {locked ? "L" : "U"}
      </button>
      <TBBadge tone={hidden ? "muted" : "success"}>{hidden ? "Hidden" : "Visible"}</TBBadge>
      <button
        type="button"
        role="switch"
        aria-checked={!hidden}
        aria-label={`${hidden ? "Show" : "Hide"} element ${label}`}
        onClick={(event) => {
          event.stopPropagation();
          onToggleHidden?.();
        }}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full border transition ${TB_FOCUS_RING} ${
          hidden
            ? "border-border/70 bg-muted/55"
            : "border-emerald-400/45 bg-emerald-500/25"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
            hidden ? "translate-x-1" : "translate-x-6"
          }`}
        />
      </button>
    </div>
  );
}

export default function PageEditorModal({
  open,
  onClose,
  defaultPageId = "owner-settings",
  defaultScope = "global",
  sourceLayout = null,
  sourcePageId = "",
  onSaveLayout,
  hiddenFieldOptions = [],
  onToggleHiddenField,
  adapter = null,
}) {
  const idCounterRef = useRef(0);
  const canvasRef = useRef(null);
  const canvasStageRef = useRef(null);
  const viewportRef = useRef(null);
  const popupBoundaryRef = useRef(null);
  const interactionRef = useRef(null);
  const loadKeyRef = useRef("");
  const editorRootRef = useRef(null);
  const toolbarMenuRef = useRef(null);

  const [pageId, setPageId] = useState(defaultPageId);
  const [scope, setScope] = useState(defaultScope);
  const [role, setRole] = useState("admin");
  const [activeBreakpoint, setActiveBreakpoint] = useState("desktop");
  const [viewport, setViewport] = useState(() => ({
    zoom: readZoomPreference(),
    panX: 0,
    panY: 0,
  }));
  const [previewMode, setPreviewMode] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(() => readSnapEnabledPreference());
  const [gridStepPx, setGridStepPx] = useState(() => readGridStepPreference());
  const [showGridOverlay, setShowGridOverlay] = useState(() => readShowGridPreference());
  const [showSnapGuides, setShowSnapGuides] = useState(() => readShowGuidesPreference());
  const [doc, setDoc] = useState(deepClone(DEFAULT_LAYOUT));
  const docRef = useRef(deepClone(DEFAULT_LAYOUT));
  const revisionRef = useRef({ doc: 0, saved: 0 });
  const [docRevision, setDocRevision] = useState(0);
  const [savedRevision, setSavedRevision] = useState(0);
  const [lastSavedAt, setLastSavedAt] = useState("");
  const [lastSanitizeChanges, setLastSanitizeChanges] = useState(null);
  const postSaveMergeDeadlineRef = useRef(0);
  const [selectedIds, setSelectedIds] = useState([]);
  const [history, setHistory] = useState({ past: [], future: [] });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saveNotice, setSaveNotice] = useState("");
  const [showHideElementsPanel, setShowHideElementsPanel] = useState(false);
  const [hiddenSearchQuery, setHiddenSearchQuery] = useState("");
  const [showOnlyHiddenRows, setShowOnlyHiddenRows] = useState(false);
  const [editorHasFocus, setEditorHasFocus] = useState(false);
  const [marqueeRect, setMarqueeRect] = useState(null);
  const [layerDragId, setLayerDragId] = useState("");
  const [layerDropTarget, setLayerDropTarget] = useState(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [hoveredElementId, setHoveredElementId] = useState("");
  const [activeGuides, setActiveGuides] = useState([]);
  const [templatesVersion, setTemplatesVersion] = useState(0);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showCanvasPreview, setShowCanvasPreview] = useState(false);
  const [paletteCollapsed, setPaletteCollapsed] = useState(true);
  const [layersCollapsed, setLayersCollapsed] = useState(true);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);
  const [showHelpPanel, setShowHelpPanel] = useState(false);
  const [showDiagnosticsPanel, setShowDiagnosticsPanel] = useState(false);
  const [layoutIdentityDiagnostics, setLayoutIdentityDiagnostics] = useState(() => ({
    status: "idle",
    source: defaultScope === "role" ? "role" : "global",
    counts: createBreakpointCounts(),
    error: "",
  }));
  const [toolbarCollapsed, setToolbarCollapsed] = useState(true);
  const [openToolbarGroup, setOpenToolbarGroup] = useState(null);
  const [showQuickHideMenu, setShowQuickHideMenu] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [templateScope, setTemplateScope] = useState("page");
  const [exportText, setExportText] = useState("");
  const [importText, setImportText] = useState("");
  const [importSummary, setImportSummary] = useState("");

  const scale = zoomToScale(viewport.zoom);
  const breakpointConfig = getBreakpointConfig(activeBreakpoint);
  const selectedId = selectedIds[0] || "";
  const selectedElement = useMemo(
    () => doc.elements.find((element) => element.id === selectedId) || null,
    [doc.elements, selectedId]
  );
  const isCanvasSelected = selectedId === PAGE_EDITOR_CANVAS_SELECTION_ID;
  const popupViewport = useMemo(() => {
    const editorCanvas = getCanvasSizeFromDoc(doc, activeBreakpoint);
    if (adapter && typeof adapter.getPopupSizing === "function") {
      const size = adapter.getPopupSizing({ breakpoint: activeBreakpoint });
      const width = Number(size?.width);
      const height = Number(size?.height);
      if (Number.isFinite(width) && Number.isFinite(height)) {
        return {
          width: clamp(Math.max(Math.round(width), editorCanvas.width), 320, 2200),
          height: clamp(Math.max(Math.round(height), editorCanvas.height), 320, 2200),
        };
      }
    }
    return editorCanvas;
  }, [activeBreakpoint, adapter, doc]);
  const canvasSize = useMemo(() => {
    const configuredCanvas = getCanvasSizeFromDoc(doc, activeBreakpoint);
    const minWidth = Math.max(320, Number(configuredCanvas.width) || Number(breakpointConfig.width) || 980);
    const minHeight = Math.max(320, Number(configuredCanvas.height) || Number(breakpointConfig.height) || 760);
    let width = minWidth;
    let height = minHeight;
    const elementsForBounds = previewMode
      ? sanitizeLayoutConfig(doc, {
          canvasW: configuredCanvas.width,
          canvasH: configuredCanvas.height,
          minW: PAGE_EDITOR_MIN_SIZE,
          minH: PAGE_EDITOR_MIN_SIZE,
        }).config.elements || []
      : doc.elements;

    elementsForBounds.forEach((element) => {
      const layout = getElementLayout(element, activeBreakpoint);
      width = Math.max(width, (Number(layout?.x) || 0) + (Number(layout?.w) || 0) + 24);
      height = Math.max(height, (Number(layout?.y) || 0) + (Number(layout?.h) || 0) + 24);
    });

    return {
      width: Math.min(2200, Math.max(minWidth, Math.round(width))),
      height: Math.min(2200, Math.max(minHeight, Math.round(height))),
    };
  }, [activeBreakpoint, breakpointConfig.height, breakpointConfig.width, doc, previewMode]);
  const popupBoundaryOffset = useMemo(
    () => ({
      x: 0,
      y: 0,
    }),
    []
  );
  const selectedLayout = useMemo(
    () => (selectedElement ? getElementLayout(selectedElement, activeBreakpoint) : null),
    [activeBreakpoint, selectedElement]
  );
  const selectedLayoutLocked = useMemo(
    () => Boolean(selectedElement && selectedElement.locked),
    [selectedElement]
  );
  const previewSanitizedDoc = useMemo(() => {
    if (!previewMode) return doc;
    const viewport = getCanvasSizeFromDoc(doc, activeBreakpoint);
    return sanitizeLayoutConfig(doc, {
      canvasW: viewport.width,
      canvasH: viewport.height,
      minW: PAGE_EDITOR_MIN_SIZE,
      minH: PAGE_EDITOR_MIN_SIZE,
    }).config;
  }, [activeBreakpoint, doc, previewMode]);
  const adapterPageMeta = useMemo(
    () => (adapter && typeof adapter.getPageMeta === "function" ? adapter.getPageMeta() : null),
    [adapter]
  );
  const resolvedSourceLayout =
    adapter && typeof adapter.getSourceLayout === "function" ? adapter.getSourceLayout() : sourceLayout;
  const resolvedSourcePageId = adapterPageMeta?.sourcePageId || sourcePageId;
  const resolvedHiddenFieldOptions =
    adapter && typeof adapter.getHiddenState === "function"
      ? adapter.getHiddenState() || []
      : hiddenFieldOptions;
  const hiddenByFieldKey = useMemo(() => {
    const next = new Map();
    if (!Array.isArray(resolvedHiddenFieldOptions)) return next;
    resolvedHiddenFieldOptions.forEach((option) => {
      if (!option?.key) return;
      next.set(option.key, Boolean(option.hidden));
    });
    return next;
  }, [resolvedHiddenFieldOptions]);
  const mergeAdapterHiddenState = useCallback(
    (candidateConfig) => {
      if (!candidateConfig || typeof candidateConfig !== "object") return candidateConfig;
      if (!hiddenByFieldKey.size) return candidateConfig;
      const next = deepClone(candidateConfig);
      if (!Array.isArray(next.elements)) return next;
      next.elements.forEach((element) => {
        const fieldKey = getElementFormFieldKey(element);
        if (!fieldKey || !hiddenByFieldKey.has(fieldKey)) return;
        element.hidden = Boolean(hiddenByFieldKey.get(fieldKey));
      });
      return next;
    },
    [hiddenByFieldKey]
  );
  const isElementHiddenInEditor = useCallback(
    (element) => {
      if (!element) return false;
      if (Boolean(element.hidden)) return true;
      const fieldKey = getElementFormFieldKey(element);
      if (!fieldKey) return false;
      return Boolean(hiddenByFieldKey.get(fieldKey));
    },
    [hiddenByFieldKey]
  );
  const canToggleSelectedElementHidden = Boolean(selectedElement && !isCanvasSelected);
  const selectedElementHidden = useMemo(
    () => (selectedElement ? isElementHiddenInEditor(selectedElement) : false),
    [isElementHiddenInEditor, selectedElement]
  );
  const visibilityRows = useMemo(
    () =>
      [...doc.elements]
        .sort((left, right) => (Number(left?.zIndex) || 0) - (Number(right?.zIndex) || 0))
        .reverse()
        .map((element, index) => {
          const fieldKey = getElementFormFieldKey(element);
          const type = resolveHideOptionType({
            mappedType: element.type,
            label: element.displayName,
            key: element.id,
          });
          const meta = HIDE_OPTION_TYPE_META[type] || HIDE_OPTION_TYPE_META.input;
          const adapterHidden = fieldKey && hiddenByFieldKey.has(fieldKey) ? Boolean(hiddenByFieldKey.get(fieldKey)) : null;
          const rowHidden = isElementHiddenInEditor(element);
          const displayLabel = getLayerDisplayName(element, index);
          const mappedToAdapter = !adapter || (fieldKey && hiddenByFieldKey.has(fieldKey));
          return {
            id: element.id,
            element,
            fieldKey,
            hidden: rowHidden,
            locked: Boolean(element.locked) || isFixedLayoutElementId(element.id),
            icon: meta.icon,
            typeLabel: meta.label,
            typeTone: meta.tone,
            label: displayLabel,
            mappedToAdapter,
            hiddenMismatch: adapterHidden !== null && adapterHidden !== Boolean(element.hidden),
            searchText: `${displayLabel} ${element.id} ${meta.label} ${element.type}`.toLowerCase(),
          };
        }),
    [adapter, doc.elements, hiddenByFieldKey, isElementHiddenInEditor]
  );
  const hiddenStats = useMemo(() => {
    const hidden = visibilityRows.filter((row) => row.hidden).length;
    return {
      hidden,
      visible: visibilityRows.length - hidden,
      total: visibilityRows.length,
    };
  }, [visibilityRows]);
  const hiddenSyncMismatches = useMemo(
    () => visibilityRows.filter((row) => row.hiddenMismatch),
    [visibilityRows]
  );
  const filteredVisibilityRows = useMemo(() => {
    const query = hiddenSearchQuery.trim().toLowerCase();
    return visibilityRows.filter((row) => {
      if (showOnlyHiddenRows && !row.hidden) return false;
      if (query && !row.searchText.includes(query)) return false;
      return true;
    });
  }, [visibilityRows, hiddenSearchQuery, showOnlyHiddenRows]);
  const visibleRows = useMemo(
    () => filteredVisibilityRows.filter((row) => !row.hidden),
    [filteredVisibilityRows]
  );
  const hiddenRows = useMemo(
    () => filteredVisibilityRows.filter((row) => row.hidden),
    [filteredVisibilityRows]
  );
  const handleToggleHiddenField = useCallback(
    (fieldKey, shouldHide) => {
      if (adapter && typeof adapter.applyHiddenState === "function") {
        adapter.applyHiddenState(fieldKey, shouldHide);
        return;
      }
      onToggleHiddenField?.(fieldKey, shouldHide);
    },
    [adapter, onToggleHiddenField]
  );
  const renderElements = previewMode ? previewSanitizedDoc.elements || [] : doc.elements;
  const canvasElements = useMemo(
    () => renderElements.filter((element) => !isElementHiddenInEditor(element)),
    [isElementHiddenInEditor, renderElements]
  );
  const orderedCanvasElements = useMemo(
    () =>
      [...canvasElements].sort(
        (left, right) =>
          (Number(left?.zIndex) || 0) - (Number(right?.zIndex) || 0)
      ),
    [canvasElements]
  );
  const quickVisibilityRows = useMemo(() => {
    const rows = renderElements.map((element) => ({
      id: element.id,
      label: element.displayName || element.id,
      hidden: isElementHiddenInEditor(element),
      fieldKey: getElementFormFieldKey(element),
      source: "element",
    }));
    const seenFieldKeys = new Set(rows.map((row) => row.fieldKey).filter(Boolean));
    if (Array.isArray(resolvedHiddenFieldOptions)) {
      resolvedHiddenFieldOptions.forEach((option) => {
        const fieldKey = String(option?.key || "").trim();
        if (!fieldKey || seenFieldKeys.has(fieldKey)) return;
        rows.push({
          id: `field:${fieldKey}`,
          label: String(option?.label || fieldKey),
          hidden: Boolean(option?.hidden),
          fieldKey,
          source: "adapter-field",
        });
      });
    }
    return rows;
  }, [renderElements, isElementHiddenInEditor, resolvedHiddenFieldOptions]);
  const layerRows = useMemo(
    () =>
      [...doc.elements]
        .sort((left, right) => (Number(left?.zIndex) || 0) - (Number(right?.zIndex) || 0))
        .map((element, index) => ({
          element,
          index,
          hidden: isElementHiddenInEditor(element),
        }))
        .reverse(),
    [doc.elements, isElementHiddenInEditor]
  );
  const selectedMovableIds = useMemo(
    () =>
      selectedIds.filter(
        (id) => id && id !== PAGE_EDITOR_CANVAS_SELECTION_ID
      ),
    [selectedIds]
  );
  const selectedMovableElements = useMemo(
    () => doc.elements.filter((element) => selectedMovableIds.includes(element.id)),
    [doc.elements, selectedMovableIds]
  );
  const selectedArrangeItems = useMemo(
    () =>
      selectedMovableElements
        .filter((element) => !element.locked && !isFixedLayoutElementId(element.id))
        .map((element) => ({
          id: element.id,
          layout: getElementLayout(element, activeBreakpoint),
        })),
    [activeBreakpoint, selectedMovableElements]
  );
  const allSelectedHidden = useMemo(
    () => selectedMovableElements.length > 0 && selectedMovableElements.every((element) => isElementHiddenInEditor(element)),
    [isElementHiddenInEditor, selectedMovableElements]
  );
  const allSelectedLocked = useMemo(
    () =>
      selectedMovableElements.length > 0 &&
      selectedMovableElements.every(
        (element) => Boolean(element.locked) || isFixedLayoutElementId(element.id)
      ),
    [selectedMovableElements]
  );
  const normalizedSourceLayout = useMemo(
    () =>
      resolvedSourceLayout && typeof resolvedSourceLayout === "object"
        ? migrateLayoutConfig(resolvedSourceLayout)
        : null,
    [resolvedSourceLayout]
  );
  const sourceMatchesCurrentPage = useMemo(
    () => Boolean(normalizedSourceLayout && (!resolvedSourcePageId || resolvedSourcePageId === pageId)),
    [normalizedSourceLayout, pageId, resolvedSourcePageId]
  );
  const hasUnsavedChanges = useMemo(() => docRevision !== savedRevision, [docRevision, savedRevision]);
  const templateOptions = useMemo(
    () => listTemplates({ pageId }),
    [pageId, templatesVersion]
  );
  const adapterDiagnostics =
    adapter && typeof adapter.getDiagnostics === "function"
      ? adapter.getDiagnostics()
      : null;
  const adapterMetaKeyList = useMemo(
    () => (adapterPageMeta ? JSON.stringify(Object.keys(adapterPageMeta)) : "[]"),
    [adapterPageMeta]
  );

  const resetRevisionState = useCallback((nextValue = 0) => {
    const safeValue = Math.max(0, Number(nextValue) || 0);
    revisionRef.current = { doc: safeValue, saved: safeValue };
    setDocRevision(safeValue);
    setSavedRevision(safeValue);
  }, []);

  const bumpRevision = useCallback(({ markSaved = false } = {}) => {
    const nextDocRevision = revisionRef.current.doc + 1;
    const nextSavedRevision = markSaved ? nextDocRevision : revisionRef.current.saved;
    revisionRef.current = { doc: nextDocRevision, saved: nextSavedRevision };
    setDocRevision(nextDocRevision);
    if (markSaved) {
      setSavedRevision(nextSavedRevision);
    } else {
      setSaveNotice("");
    }
    return nextDocRevision;
  }, []);

  const markSavedAtCurrentRevision = useCallback(() => {
    const currentDocRevision = revisionRef.current.doc;
    revisionRef.current = { doc: currentDocRevision, saved: currentDocRevision };
    setSavedRevision(currentDocRevision);
  }, []);

  const resetHistory = useCallback(() => {
    setHistory({ past: [], future: [] });
  }, []);

  const sanitizeEditorConfig = useCallback(
    (candidateConfig, reason = "update") => {
      const migrated = migrateLayoutConfig(candidateConfig || {});
      const withHiddenState = mergeAdapterHiddenState(migrated);
      const saveViewport = getCanvasSizeFromDoc(withHiddenState, activeBreakpoint);
      const sanitized = sanitizeLayoutConfig(withHiddenState, {
        canvasW: saveViewport.width,
        canvasH: saveViewport.height,
        minW: PAGE_EDITOR_MIN_SIZE,
        minH: PAGE_EDITOR_MIN_SIZE,
      });
      setLastSanitizeChanges(sanitized.changes || null);
      if (import.meta.env?.DEV && sanitized.changed) {
        console.warn(`[PageEditor] sanitized layout on ${reason}`, sanitized.changes);
      }
      return sanitized;
    },
    [activeBreakpoint, mergeAdapterHiddenState]
  );

  const replaceDocState = useCallback(
    (nextConfig, options = {}) => {
      const { trackHistory = true, markSaved = false, resetRevision = false } = options;
      const nextDoc = deepClone(nextConfig || DEFAULT_LAYOUT);
      const prevDoc = docRef.current;
      if (JSON.stringify(prevDoc) === JSON.stringify(nextDoc)) {
        if (markSaved) {
          markSavedAtCurrentRevision();
        }
        return;
      }
      if (trackHistory) {
        setHistory((prevHistory) => ({
          past: [...prevHistory.past.slice(-29), prevDoc],
          future: [],
        }));
      }
      docRef.current = nextDoc;
      setDoc(nextDoc);
      if (resetRevision) {
        resetRevisionState(0);
      } else {
        bumpRevision({ markSaved });
      }
      setSelectedIds([]);
      setPreviewMode(false);
    },
    [bumpRevision, markSavedAtCurrentRevision, resetRevisionState]
  );

  const formatSanitizeSummary = useCallback((changes) => {
    if (!changes || typeof changes !== "object") return "";
    const parts = [];
    if (Number(changes.droppedCount) > 0) parts.push(`dropped ${changes.droppedCount}`);
    if (Number(changes.clampedCount) > 0) parts.push(`clamped ${changes.clampedCount}`);
    if (Number(changes.filledBreakpoints) > 0) parts.push(`filled ${changes.filledBreakpoints} breakpoint values`);
    if (Number(changes.normalizedMetaCount) > 0) parts.push(`normalized ${changes.normalizedMetaCount} fields`);
    return parts.length ? `Sanitizer adjusted layout: ${parts.join(", ")}.` : "";
  }, []);

  const applyIncomingConfig = useCallback(
    (candidateConfig, options = {}) => {
      const { trackHistory = true, reason = "import" } = options;
      const sanitized = sanitizeEditorConfig(candidateConfig, reason);
      const nextDoc = {
        ...sanitized.config,
        showGrid: Boolean(showGridOverlay),
      };
      replaceDocState(nextDoc, { trackHistory });
      setImportSummary(sanitized.changed ? formatSanitizeSummary(sanitized.changes) : "");
      return sanitized.config;
    },
    [formatSanitizeSummary, replaceDocState, sanitizeEditorConfig, showGridOverlay]
  );

  const loadLayout = useCallback(async () => {
    const layoutSource = scope === "role" ? "role" : "global";
    setLayoutIdentityDiagnostics((prev) => ({
      ...prev,
      status: "loading",
      source: layoutSource,
      counts: createBreakpointCounts(),
      error: "",
    }));
    setLoading(true);
    setError("");
    setSaveNotice("");
    setLastSavedAt("");
    try {
      const roleValue = scope === "role" ? role.trim() : "";
      const response = await getLayout(pageId, { role: roleValue || undefined });
      const migrated = migrateLayoutConfig(response?.layout || {});
      const hasSavedElements = Array.isArray(migrated.elements) && migrated.elements.length > 0;
      let nextDoc = migrated;
      if (sourceMatchesCurrentPage && normalizedSourceLayout) {
        nextDoc = hasSavedElements
          ? mergeSourceElements(migrated, normalizedSourceLayout)
          : deepClone(normalizedSourceLayout);
      }
      nextDoc = mergeAdapterHiddenState(nextDoc);
      const sanitizedLoad = sanitizeLayoutConfig(nextDoc, {
        canvasW: BREAKPOINTS[0].width,
        canvasH: BREAKPOINTS[0].height,
        minW: PAGE_EDITOR_MIN_SIZE,
        minH: PAGE_EDITOR_MIN_SIZE,
      });
      setLastSanitizeChanges(sanitizedLoad.changes || null);
      nextDoc = sanitizedLoad.config;
      if (import.meta.env?.DEV && sanitizedLoad.changed) {
        console.warn("[PageEditor] sanitized layout on load", sanitizedLoad.changes);
      }
      const nextDocWithPrefs = {
        ...nextDoc,
        showGrid: Boolean(showGridOverlay),
      };
      docRef.current = nextDocWithPrefs;
      setDoc(nextDocWithPrefs);
      setSelectedIds([]);
      resetHistory();
      resetRevisionState(0);
      setLayoutIdentityDiagnostics({
        status: "success",
        source: layoutSource,
        counts: tallyElementsByBreakpoint(nextDocWithPrefs),
        error: "",
      });
    } catch (fetchError) {
      if (fetchError?.status === 404) {
        const fallback =
          sourceMatchesCurrentPage && normalizedSourceLayout
            ? deepClone(normalizedSourceLayout)
            : deepClone(DEFAULT_LAYOUT);
        const fallbackWithHidden = mergeAdapterHiddenState(fallback);
        const sanitizedFallback = sanitizeLayoutConfig(fallbackWithHidden, {
          canvasW: BREAKPOINTS[0].width,
          canvasH: BREAKPOINTS[0].height,
          minW: PAGE_EDITOR_MIN_SIZE,
          minH: PAGE_EDITOR_MIN_SIZE,
        });
        setLastSanitizeChanges(sanitizedFallback.changes || null);
        if (import.meta.env?.DEV && sanitizedFallback.changed) {
          console.warn("[PageEditor] sanitized fallback layout on load", sanitizedFallback.changes);
        }
        const fallbackWithPrefs = {
          ...sanitizedFallback.config,
          showGrid: Boolean(showGridOverlay),
        };
        docRef.current = fallbackWithPrefs;
        setDoc(fallbackWithPrefs);
        setSelectedIds([]);
        resetHistory();
        resetRevisionState(0);
        setLayoutIdentityDiagnostics({
          status: "404",
          source: layoutSource,
          counts: tallyElementsByBreakpoint(fallbackWithPrefs),
          error: fetchError?.message || "No saved layout found for this pageId/scope",
        });
      } else {
        setError(fetchError?.message || "Unable to load page layout.");
        setLayoutIdentityDiagnostics({
          status: "error",
          source: layoutSource,
          counts: createBreakpointCounts(),
          error: fetchError?.message || "Unable to load page layout.",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [mergeAdapterHiddenState, normalizedSourceLayout, pageId, resetHistory, resetRevisionState, role, scope, showGridOverlay, sourceMatchesCurrentPage]);

  useEffect(() => {
    if (!open) {
      loadKeyRef.current = "";
      return;
    }
    const roleKey = scope === "role" ? role.trim() : "";
    const nextLoadKey = `${pageId}|${scope}|${roleKey}`;
    if (loadKeyRef.current === nextLoadKey) return;
    loadKeyRef.current = nextLoadKey;
    loadLayout();
  }, [open, pageId, role, scope, loadLayout]);

  useEffect(() => {
    if (!open) {
      setPreviewMode(false);
      setShowCanvasPreview(false);
      setHoveredElementId("");
      setActiveGuides([]);
      return;
    }
    setPageId(adapterPageMeta?.pageId || defaultPageId || "owner-settings");
  }, [adapterPageMeta?.pageId, defaultPageId, open]);

  useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  useEffect(() => {
    if (!selectedTemplateId) return;
    const exists = templateOptions.some((item) => item.id === selectedTemplateId);
    if (!exists) {
      setSelectedTemplateId("");
    }
  }, [selectedTemplateId, templateOptions]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(PAGE_EDITOR_SNAP_ENABLED_KEY, String(Boolean(snapEnabled)));
  }, [snapEnabled]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(PAGE_EDITOR_GRID_STEP_KEY, String(clamp(gridStepPx, 2, 64)));
  }, [gridStepPx]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(PAGE_EDITOR_ZOOM_KEY, String(clampZoom(viewport.zoom)));
  }, [viewport.zoom]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(PAGE_EDITOR_SHOW_GRID_KEY, String(Boolean(showGridOverlay)));
  }, [showGridOverlay]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(PAGE_EDITOR_SHOW_GUIDES_KEY, String(Boolean(showSnapGuides)));
  }, [showSnapGuides]);

  useEffect(() => {
    const prev = docRef.current;
    if (Boolean(prev?.showGrid) === Boolean(showGridOverlay)) return;
    const next = {
      ...prev,
      showGrid: Boolean(showGridOverlay),
    };
    docRef.current = next;
    setDoc(next);
    bumpRevision();
  }, [bumpRevision, showGridOverlay]);

  useEffect(() => {
    if (!open) {
      setEditorHasFocus(false);
      setSpacePressed(false);
      setIsPanning(false);
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      editorRootRef.current?.focus();
      setEditorHasFocus(true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [open]);

  useEffect(() => {
    if (!open || !sourceMatchesCurrentPage || !normalizedSourceLayout) {
      return;
    }
    const previousDoc = docRef.current;
    const merged = mergeSourceElements(previousDoc, normalizedSourceLayout);
    const mergedWithHidden = mergeAdapterHiddenState(merged);
    const mergedViewport = getCanvasSizeFromDoc(mergedWithHidden, activeBreakpoint);
    const sanitizedMerged = sanitizeLayoutConfig(mergedWithHidden, {
      canvasW: mergedViewport.width,
      canvasH: mergedViewport.height,
      minW: PAGE_EDITOR_MIN_SIZE,
      minH: PAGE_EDITOR_MIN_SIZE,
    });
    setLastSanitizeChanges(sanitizedMerged.changes || null);
    if (JSON.stringify(sanitizedMerged.config) === JSON.stringify(previousDoc)) {
      return;
    }
    docRef.current = sanitizedMerged.config;
    setDoc(sanitizedMerged.config);
    const shouldMarkSaved = Date.now() <= postSaveMergeDeadlineRef.current;
    bumpRevision({ markSaved: shouldMarkSaved });
    if (shouldMarkSaved) {
      postSaveMergeDeadlineRef.current = 0;
    }
  }, [activeBreakpoint, bumpRevision, mergeAdapterHiddenState, normalizedSourceLayout, open, sourceMatchesCurrentPage]);

  const updateDoc = useCallback((producer, options = {}) => {
    const { trackHistory = true, markSaved = false } = options;
    const previousDoc = docRef.current;
    const draft = deepClone(previousDoc);
    const nextDoc = producer(draft) || draft;
    if (JSON.stringify(nextDoc) === JSON.stringify(previousDoc)) {
      if (markSaved) {
        markSavedAtCurrentRevision();
      }
      return false;
    }
    if (trackHistory) {
      setHistory((prevHistory) => ({
        past: [...prevHistory.past.slice(-29), deepClone(previousDoc)],
        future: [],
      }));
    }
    docRef.current = nextDoc;
    setDoc(nextDoc);
    bumpRevision({ markSaved });
    return true;
  }, [bumpRevision, markSavedAtCurrentRevision]);

  const removeElements = useCallback(
    (elementIds) => {
      const ids = Array.isArray(elementIds) ? elementIds.filter(Boolean) : [];
      if (!ids.length) return;
      const idSet = new Set(ids);
      updateDoc((draft) => {
        draft.elements = draft.elements.filter((element) => !idSet.has(element.id));
        reindexElementsByOrder(draft.elements);
      });
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
    },
    [updateDoc]
  );

  const setElementDisplayName = useCallback(
    (elementId, nextDisplayName) => {
      if (!elementId) return;
      updateDoc(
        (draft) => {
          const element = draft.elements.find((item) => item.id === elementId);
          if (!element) return;
          element.displayName = typeof nextDisplayName === "string" ? nextDisplayName : "";
        },
        { trackHistory: false }
      );
    },
    [updateDoc]
  );

  const toggleElementLock = useCallback(
    (elementId, shouldLock) => {
      if (!elementId) return;
      if (isFixedLayoutElementId(elementId)) return;
      updateDoc(
        (draft) => {
          const element = draft.elements.find((item) => item.id === elementId);
          if (!element) return;
          element.locked = Boolean(shouldLock);
        },
        { trackHistory: true }
      );
    },
    [updateDoc]
  );

  const toggleElementHidden = useCallback(
    (elementId, shouldHide) => {
      if (!elementId) return;
      const target = docRef.current.elements.find((item) => item.id === elementId);
      if (!target) return;
      updateDoc(
        (draft) => {
          const element = draft.elements.find((item) => item.id === elementId);
          if (!element) return;
          element.hidden = Boolean(shouldHide);
        },
        { trackHistory: true }
      );
      const fieldKey = getElementFormFieldKey(target);
      if (fieldKey && hiddenByFieldKey.has(fieldKey)) {
        handleToggleHiddenField(fieldKey, Boolean(shouldHide));
      }
    },
    [handleToggleHiddenField, hiddenByFieldKey, updateDoc]
  );
  const handleToolbarHideToggle = useCallback(
    (shouldHide) => {
      setShowQuickHideMenu((prev) => !prev);
      if (!selectedElement || isCanvasSelected) return;
      toggleElementHidden(selectedElement.id, shouldHide);
    },
    [isCanvasSelected, selectedElement, toggleElementHidden]
  );

  const reorderSelectedLayers = useCallback(
    (mode) => {
      if (!selectedMovableIds.length) return;
      updateDoc(
        (draft) => {
          const current = Array.isArray(draft.elements) ? draft.elements : [];
          const currentIds = current.map((item) => item.id);
          let next = current;
          if (mode === "forward") {
            next = bringSelectionForward(current, selectedMovableIds);
          } else if (mode === "backward") {
            next = bringSelectionBackward(current, selectedMovableIds);
          } else if (mode === "front") {
            next = sendSelectionToFront(current, selectedMovableIds);
          } else if (mode === "back") {
            next = sendSelectionToBack(current, selectedMovableIds);
          }
          const nextIds = next.map((item) => item.id);
          if (currentIds.length === nextIds.length && currentIds.every((id, index) => id === nextIds[index])) {
            return;
          }
          draft.elements = next;
          reindexElementsByOrder(draft.elements);
        },
        { trackHistory: true }
      );
    },
    [selectedMovableIds, updateDoc]
  );

  const reorderLayerByDragDrop = useCallback(
    (dragId, overId, position) => {
      if (!dragId || !overId || dragId === overId) return;
      updateDoc(
        (draft) => {
          const next = reorderElementByDrop(draft.elements, dragId, overId, position);
          const currentIds = draft.elements.map((item) => item.id);
          const nextIds = next.map((item) => item.id);
          if (currentIds.length === nextIds.length && currentIds.every((id, index) => id === nextIds[index])) {
            return;
          }
          draft.elements = next;
          reindexElementsByOrder(draft.elements);
        },
        { trackHistory: true }
      );
    },
    [updateDoc]
  );

  const copySelectionToClipboard = useCallback(() => {
    if (!selectedMovableIds.length) return;
    const snapshot = doc.elements
      .filter((element) => selectedMovableIds.includes(element.id))
      .map((element) => deepClone(element));
    writeClipboardElements(snapshot);
  }, [doc.elements, selectedMovableIds]);

  const pasteFromClipboard = useCallback(() => {
    const clipboard = readClipboardElements();
    if (!clipboard.length) return;
    const offset = snapEnabled ? gridStepPx : 10;
    let pastedIds = [];
    updateDoc(
      (draft) => {
        const pasted = clipboard
          .filter((element) => element?.id && element?.type)
          .map((element) => {
            idCounterRef.current += 1;
            const pasteId = `${element.type}-${Date.now()}-${idCounterRef.current}`;
            const nextElement = deepClone(element);
            nextElement.id = pasteId;
            nextElement.displayName = typeof element.displayName === "string" ? element.displayName : "";
            nextElement.locked = Boolean(element.locked);
            nextElement.hidden = Boolean(element.hidden);
            const baseLayout = getElementLayout(element, activeBreakpoint);
            nextElement.layout = nextElement.layout || {};
            nextElement.layout[activeBreakpoint] = normalizeLayoutForCanvas({
              layout: {
                ...baseLayout,
                x: (baseLayout.x || 0) + offset,
                y: (baseLayout.y || 0) + offset,
              },
              canvasWidth: canvasSize.width,
              canvasHeight: canvasSize.height,
              snapEnabled,
              gridStepPx,
            });
            return nextElement;
          });
        draft.elements.push(...pasted);
        reindexElementsByOrder(draft.elements);
        pastedIds = pasted.map((item) => item.id);
      },
      { trackHistory: true }
    );
    if (pastedIds.length) {
      setSelectedIds(pastedIds);
    }
  }, [activeBreakpoint, canvasSize.height, canvasSize.width, gridStepPx, snapEnabled, updateDoc]);

  const duplicateSelection = useCallback(() => {
    if (!selectedMovableIds.length) return;
    const offset = snapEnabled ? gridStepPx : 10;
    let duplicatedIds = [];
    updateDoc(
      (draft) => {
        const toDuplicate = draft.elements.filter((element) => selectedMovableIds.includes(element.id));
        const clones = toDuplicate.map((element) => {
          idCounterRef.current += 1;
          const cloneId = `${element.type}-${Date.now()}-${idCounterRef.current}`;
          const clone = deepClone(element);
          clone.id = cloneId;
          clone.displayName = typeof element.displayName === "string" ? element.displayName : "";
          clone.locked = Boolean(element.locked);
          clone.hidden = Boolean(element.hidden);
          const baseLayout = getElementLayout(element, activeBreakpoint);
          clone.layout = clone.layout || {};
          clone.layout[activeBreakpoint] = normalizeLayoutForCanvas({
            layout: {
              ...baseLayout,
              x: (baseLayout.x || 0) + offset,
              y: (baseLayout.y || 0) + offset,
            },
            canvasWidth: canvasSize.width,
            canvasHeight: canvasSize.height,
            snapEnabled,
            gridStepPx,
          });
          return clone;
        });
        draft.elements.push(...clones);
        reindexElementsByOrder(draft.elements);
        duplicatedIds = clones.map((item) => item.id);
      },
      { trackHistory: true }
    );
    if (duplicatedIds.length) {
      setSelectedIds(duplicatedIds);
    }
  }, [activeBreakpoint, canvasSize.height, canvasSize.width, gridStepPx, selectedMovableIds, snapEnabled, updateDoc]);

  const setHiddenForElements = useCallback(
    (elementIds, shouldHide) => {
      const ids = Array.isArray(elementIds) ? elementIds.filter(Boolean) : [];
      if (!ids.length) return;
      const idSet = new Set(ids);
      const toggledFieldKeys = [];
      updateDoc(
        (draft) => {
          draft.elements.forEach((element) => {
            if (!idSet.has(element.id)) return;
            element.hidden = Boolean(shouldHide);
            const fieldKey = getElementFormFieldKey(element);
            if (fieldKey && hiddenByFieldKey.has(fieldKey)) {
              toggledFieldKeys.push(fieldKey);
            }
          });
        },
        { trackHistory: true }
      );
      toggledFieldKeys.forEach((fieldKey) => handleToggleHiddenField(fieldKey, Boolean(shouldHide)));
    },
    [handleToggleHiddenField, hiddenByFieldKey, updateDoc]
  );

  const setLockedForElements = useCallback(
    (elementIds, shouldLock) => {
      const ids = Array.isArray(elementIds) ? elementIds.filter(Boolean) : [];
      if (!ids.length) return;
      const idSet = new Set(ids);
      updateDoc(
        (draft) => {
          draft.elements.forEach((element) => {
            if (!idSet.has(element.id) || isFixedLayoutElementId(element.id)) return;
            element.locked = Boolean(shouldLock);
          });
        },
        { trackHistory: true }
      );
    },
    [updateDoc]
  );

  const setHiddenStateForAllRows = useCallback(
    (shouldHide) => {
      setHiddenForElements(visibilityRows.map((row) => row.id), shouldHide);
    },
    [setHiddenForElements, visibilityRows]
  );

  const applyHiddenStateToPopup = useCallback(() => {
    if (!(adapter && typeof adapter.applyHiddenState === "function")) return;
    visibilityRows.forEach((row) => {
      if (!row.fieldKey || !hiddenByFieldKey.has(row.fieldKey)) return;
      adapter.applyHiddenState(row.fieldKey, Boolean(row.hidden));
    });
    setSaveNotice("Applied hidden state to popup");
  }, [adapter, hiddenByFieldKey, visibilityRows]);

  const copyToSystemClipboard = useCallback(async (text) => {
    if (!text || typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      return false;
    }
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }, []);

  const handleExportJson = useCallback(async () => {
    const sanitized = sanitizeEditorConfig(doc, "export");
    const payload = JSON.stringify(sanitized.config, null, 2);
    setExportText(payload);
    setShowExportModal(true);
    await copyToSystemClipboard(payload);
  }, [copyToSystemClipboard, doc, sanitizeEditorConfig]);

  const handleDownloadExport = useCallback(() => {
    if (!exportText || typeof window === "undefined") return;
    const blob = new Blob([exportText], { type: "application/json" });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${pageId || "page"}-layout.json`;
    anchor.click();
    window.URL.revokeObjectURL(url);
  }, [exportText, pageId]);

  const applyTemplateById = useCallback(
    (templateId) => {
      if (!templateId) return;
      const template = loadTemplate(templateId);
      if (!template?.config) return;
      applyIncomingConfig(template.config, { trackHistory: true, reason: "template apply" });
      setSelectedTemplateId(templateId);
    },
    [applyIncomingConfig]
  );

  const handleSaveTemplate = useCallback(() => {
    const cleanName = templateName.trim();
    if (!cleanName) return;
    const sanitized = sanitizeEditorConfig(doc, "template save");
    const saved = saveTemplate(cleanName, sanitized.config, {
      scope: templateScope === "global" ? "global" : "page",
      pageId,
    });
    if (!saved) return;
    setTemplatesVersion((prev) => prev + 1);
    setSelectedTemplateId(saved.id);
    setTemplateName("");
    setTemplateScope("page");
    setShowSaveTemplateModal(false);
  }, [doc, pageId, sanitizeEditorConfig, templateName, templateScope]);

  const handleDeleteTemplate = useCallback(() => {
    if (!selectedTemplateId) return;
    if (!window.confirm("Delete selected template?")) return;
    if (deleteTemplate(selectedTemplateId)) {
      setTemplatesVersion((prev) => prev + 1);
      setSelectedTemplateId("");
    }
  }, [selectedTemplateId]);

  const handleImportApply = useCallback(() => {
    if (!importText.trim()) return;
    setError("");
    try {
      const parsed = JSON.parse(importText);
      applyIncomingConfig(parsed, { trackHistory: true, reason: "import" });
      setShowImportModal(false);
    } catch {
      setError("Import JSON is invalid.");
    }
  }, [applyIncomingConfig, importText]);

  const handleImportFile = useCallback(
    (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        setImportText(String(reader.result || ""));
      };
      reader.readAsText(file);
    },
    []
  );

  const handleResetLayout = useCallback(() => {
    const fallback =
      sourceMatchesCurrentPage && normalizedSourceLayout
        ? deepClone(normalizedSourceLayout)
        : deepClone(DEFAULT_LAYOUT);
    applyIncomingConfig(fallback, { trackHistory: true, reason: "reset" });
    setShowResetConfirmModal(false);
  }, [applyIncomingConfig, normalizedSourceLayout, sourceMatchesCurrentPage]);

  const openPreviewPopup = useCallback(() => {
    setShowCanvasPreview(true);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      const tag = event.target?.tagName?.toLowerCase?.() || "";
      const typing =
        ["input", "textarea", "select"].includes(tag) ||
        event.target?.isContentEditable;
      const isMeta = event.ctrlKey || event.metaKey;
      const activeSelection = selectedMovableIds;
      if (!editorHasFocus) {
        return;
      }

      if (event.code === "Space" && !typing) {
        event.preventDefault();
        setSpacePressed(true);
        return;
      }

      if (!typing && isMeta && event.key.toLowerCase() === "s") {
        event.preventDefault();
        const saveButton = document.getElementById("page-editor-save-button");
        saveButton?.click();
        return;
      }

      if (!typing && isMeta && event.key.toLowerCase() === "z") {
        event.preventDefault();
        const targetId = event.shiftKey ? "page-editor-redo-button" : "page-editor-undo-button";
        const target = document.getElementById(targetId);
        target?.click();
        return;
      }

      if (!typing && isMeta && event.key.toLowerCase() === "y") {
        event.preventDefault();
        const target = document.getElementById("page-editor-redo-button");
        target?.click();
        return;
      }

      if (event.key === "Escape") {
        if (showCanvasPreview) {
          event.preventDefault();
          setShowCanvasPreview(false);
          return;
        }
        if (selectedIds.length) {
          event.preventDefault();
          setSelectedIds([]);
        }
        return;
      }
      if (!typing && !isMeta && event.key.toLowerCase() === "p") {
        event.preventDefault();
        openPreviewPopup();
        return;
      }
      if (!typing && !isMeta && event.key.toLowerCase() === "g") {
        event.preventDefault();
        setShowGridOverlay((prev) => !prev);
        return;
      }
      if (!typing && !isMeta && event.key.toLowerCase() === "s") {
        event.preventDefault();
        setSnapEnabled((prev) => !prev);
        return;
      }
      if (!typing && !isMeta && event.key === "?") {
        event.preventDefault();
        setShowHelpPanel((prev) => !prev);
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && activeSelection.length && !typing) {
        event.preventDefault();
        removeElements(activeSelection);
        return;
      }
      if (!previewMode && editorHasFocus && !typing && isMeta && (event.code === "BracketLeft" || event.code === "BracketRight")) {
        if (!activeSelection.length) return;
        event.preventDefault();
        if (event.code === "BracketLeft") {
          reorderSelectedLayers(event.shiftKey ? "back" : "backward");
        } else {
          reorderSelectedLayers(event.shiftKey ? "front" : "forward");
        }
        return;
      }
      if (!previewMode && editorHasFocus && !typing && isMeta && event.key.toLowerCase() === "a") {
        event.preventDefault();
        const ids = docRef.current.elements
          .filter((element) => !element.locked && !isElementHiddenInEditor(element))
          .map((element) => element.id);
        setSelectedIds(ids.length ? ids : []);
        return;
      }
      if (!previewMode && editorHasFocus && !typing && isMeta && event.key.toLowerCase() === "d") {
        event.preventDefault();
        duplicateSelection();
        return;
      }
      if (!previewMode && editorHasFocus && !typing && isMeta && event.key.toLowerCase() === "c") {
        if (!activeSelection.length) return;
        event.preventDefault();
        copySelectionToClipboard();
        return;
      }
      if (!previewMode && editorHasFocus && !typing && isMeta && event.key.toLowerCase() === "v") {
        event.preventDefault();
        pasteFromClipboard();
        return;
      }

      const arrowKeys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
      if (
        !previewMode &&
        editorHasFocus &&
        activeSelection.length >= 1 &&
        arrowKeys.includes(event.key) &&
        !typing
      ) {
        event.preventDefault();
        const resizeMode = event.altKey;
        const coarseStep = snapEnabled ? gridStepPx : 10;
        const delta = event.shiftKey ? coarseStep : 1;
        if (resizeMode) {
          if (activeSelection.length !== 1 || !selectedLayout) {
            return;
          }
          const rawLayout = { ...selectedLayout };
          switch (event.key) {
            case "ArrowLeft":
              rawLayout.w -= delta;
              break;
            case "ArrowRight":
              rawLayout.w += delta;
              break;
            case "ArrowUp":
              rawLayout.h -= delta;
              break;
            case "ArrowDown":
              rawLayout.h += delta;
              break;
            default:
              break;
          }
          const expandedCanvas = resolveExpandedCanvasSize({
            canvasWidth: canvasSize.width,
            canvasHeight: canvasSize.height,
            layouts: rawLayout,
          });
          const nextLayout = normalizeLayoutForCanvas({
            layout: rawLayout,
            canvasWidth: expandedCanvas.width,
            canvasHeight: expandedCanvas.height,
            snapEnabled: false,
            gridStepPx,
          });
          updateDoc(
            (draft) => {
              const element = draft.elements.find((item) => item.id === activeSelection[0]);
              if (!element || element.locked || isFixedLayoutElementId(element.id)) return;
              element.layout = element.layout || {};
              element.layout[activeBreakpoint] = {
                ...getElementLayout(element, activeBreakpoint),
                ...nextLayout,
              };
              if (expandedCanvas.width > canvasSize.width || expandedCanvas.height > canvasSize.height) {
                draft.canvas = draft.canvas || {};
                const currentCanvas = draft.canvas[activeBreakpoint] || {};
                draft.canvas[activeBreakpoint] = {
                  width: Math.max(Number(currentCanvas.width) || canvasSize.width, expandedCanvas.width),
                  height: Math.max(Number(currentCanvas.height) || canvasSize.height, expandedCanvas.height),
                };
              }
            },
            { trackHistory: true }
          );
          return;
        }

        let deltaX = 0;
        let deltaY = 0;
        if (event.key === "ArrowLeft") deltaX = -delta;
        if (event.key === "ArrowRight") deltaX = delta;
        if (event.key === "ArrowUp") deltaY = -delta;
        if (event.key === "ArrowDown") deltaY = delta;
        const selectedSet = new Set(activeSelection);
        const proposedLayouts = docRef.current.elements
          .filter(
            (element) =>
              selectedSet.has(element.id) && !element.locked && !isFixedLayoutElementId(element.id)
          )
          .map((element) => {
            const layout = getElementLayout(element, activeBreakpoint);
            return {
              ...layout,
              x: (layout.x || 0) + deltaX,
              y: (layout.y || 0) + deltaY,
            };
          });
        const expandedCanvas = resolveExpandedCanvasSize({
          canvasWidth: canvasSize.width,
          canvasHeight: canvasSize.height,
          layouts: proposedLayouts,
        });

        updateDoc(
          (draft) => {
            draft.elements.forEach((element) => {
              if (!selectedSet.has(element.id) || element.locked || isFixedLayoutElementId(element.id)) return;
              const layout = getElementLayout(element, activeBreakpoint);
              const nextLayout = normalizeLayoutForCanvas({
                layout: {
                  ...layout,
                  x: (layout.x || 0) + deltaX,
                  y: (layout.y || 0) + deltaY,
                },
                canvasWidth: expandedCanvas.width,
                canvasHeight: expandedCanvas.height,
                snapEnabled: false,
                gridStepPx,
              });
              element.layout = element.layout || {};
              element.layout[activeBreakpoint] = {
                ...layout,
                ...nextLayout,
              };
            });
            if (expandedCanvas.width > canvasSize.width || expandedCanvas.height > canvasSize.height) {
              draft.canvas = draft.canvas || {};
              const currentCanvas = draft.canvas[activeBreakpoint] || {};
              draft.canvas[activeBreakpoint] = {
                width: Math.max(Number(currentCanvas.width) || canvasSize.width, expandedCanvas.width),
                height: Math.max(Number(currentCanvas.height) || canvasSize.height, expandedCanvas.height),
              };
            }
          },
          { trackHistory: true }
        );
      }
    };
    const handleKeyUp = (event) => {
      if (event.code === "Space") {
        setSpacePressed(false);
      }
    };
    const handleWindowBlur = () => {
      setSpacePressed(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleWindowBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [
    canvasSize.height,
    canvasSize.width,
    editorHasFocus,
    gridStepPx,
    open,
    previewMode,
    removeElements,
    selectedIds,
    selectedMovableIds,
    selectedLayout,
    snapEnabled,
    updateDoc,
    copySelectionToClipboard,
    pasteFromClipboard,
    duplicateSelection,
    isElementHiddenInEditor,
    reorderSelectedLayers,
    activeBreakpoint,
    openPreviewPopup,
    showCanvasPreview,
  ]);

  const handleUndo = useCallback(() => {
    if (!history.past.length) return;
    const previous = history.past[history.past.length - 1];
    const currentDoc = docRef.current;
    setHistory((prev) => ({
      past: prev.past.slice(0, -1),
      future: [currentDoc, ...prev.future].slice(0, 30),
    }));
    docRef.current = previous;
    setDoc(previous);
    bumpRevision();
    setSelectedIds([]);
  }, [bumpRevision, history.past]);

  const handleRedo = useCallback(() => {
    if (!history.future.length) return;
    const [nextDoc, ...rest] = history.future;
    const currentDoc = docRef.current;
    setHistory((prev) => ({
      past: [...prev.past.slice(-29), currentDoc],
      future: rest,
    }));
    docRef.current = nextDoc;
    setDoc(nextDoc);
    bumpRevision();
    setSelectedIds([]);
  }, [bumpRevision, history.future]);

  const addElement = useCallback(
    (type) => {
      const index = doc.elements.length;
      idCounterRef.current += 1;
      const id = `${type}-${Date.now()}-${idCounterRef.current}`;
      const nextElement = createElement(type, id, index);
      updateDoc((draft) => {
        draft.elements.push(nextElement);
        reindexElementsByOrder(draft.elements);
      });
      setSelectedIds([id]);
      setPreviewMode(false);
    },
    [doc.elements.length, updateDoc]
  );

  const updateElementLayoutById = useCallback(
    (elementId, nextLayout, options = {}) => {
      const { trackHistory = false } = options;
      if (!elementId) return;
      return updateDoc(
        (draft) => {
          const element = draft.elements.find((item) => item.id === elementId);
          if (!element) return;
          element.layout = element.layout || {};
          element.layout[activeBreakpoint] = {
            ...getElementLayout(element, activeBreakpoint),
            ...nextLayout,
          };
        },
        { trackHistory }
      );
    },
    [activeBreakpoint, updateDoc]
  );

  const updateSelectedLayout = useCallback(
    (nextLayout, options = {}) => {
      if (!selectedId) return;
      updateElementLayoutById(selectedId, nextLayout, options);
    },
    [selectedId, updateElementLayoutById]
  );

  const handleElementSelection = useCallback(
    (event, elementId) => {
      const target = doc.elements.find((item) => item.id === elementId);
      if (!target) return;
      if (target.locked && !selectedIds.includes(elementId)) return;
      if (event.shiftKey) {
        setSelectedIds((prev) => toggleSelection(prev, elementId));
      } else {
        setSelectedIds(setSingleSelection(elementId));
      }
    },
    [doc.elements, selectedIds]
  );

  const focusElementInViewport = useCallback(
    (elementId) => {
      if (!elementId) return;
      const target = docRef.current.elements.find((item) => item.id === elementId);
      if (!target) return;
      const layout = getElementLayout(target, activeBreakpoint);
      const viewportRect = viewportRef.current?.getBoundingClientRect();
      if (!viewportRect) return;
      const stageRect = canvasStageRef.current?.getBoundingClientRect();
      const stageOffsetX = stageRect ? stageRect.left - viewportRect.left : 0;
      const stageOffsetY = stageRect ? stageRect.top - viewportRect.top : 0;
      const margin = 32;
      const viewWidth = viewportRect.width;
      const viewHeight = viewportRect.height;
      let nextPanX = viewport.panX;
      let nextPanY = viewport.panY;
      const left = stageOffsetX + layout.x * scale + viewport.panX;
      const right = stageOffsetX + (layout.x + layout.w) * scale + viewport.panX;
      const top = stageOffsetY + layout.y * scale + viewport.panY;
      const bottom = stageOffsetY + (layout.y + layout.h) * scale + viewport.panY;
      if (left < margin) {
        nextPanX += margin - left;
      } else if (right > viewWidth - margin) {
        nextPanX -= right - (viewWidth - margin);
      }
      if (top < margin) {
        nextPanY += margin - top;
      } else if (bottom > viewHeight - margin) {
        nextPanY -= bottom - (viewHeight - margin);
      }
      if (nextPanX !== viewport.panX || nextPanY !== viewport.panY) {
        setViewport((prev) => ({ ...prev, panX: nextPanX, panY: nextPanY }));
      }
    },
    [activeBreakpoint, scale, viewport.panX, viewport.panY]
  );

  const startPointerInteraction = useCallback(
    (event, elementId, mode, handle = "se") => {
      if (previewMode || spacePressed) return;
      event.preventDefault();
      event.stopPropagation();
      editorRootRef.current?.focus();
      const targetElement = doc.elements.find((item) => item.id === elementId);
      if (!targetElement || targetElement.locked || isFixedLayoutElementId(targetElement.id)) return;
      const baseLayout = getElementLayout(targetElement, activeBreakpoint);
      if (!event.shiftKey && !selectedMovableIds.includes(elementId)) {
        setSelectedIds(setSingleSelection(elementId));
      }
      const interactionIds =
        mode === "drag" && selectedMovableIds.includes(elementId)
          ? selectedMovableIds
          : [elementId];
      const startLayoutsById = {};
      interactionIds.forEach((id) => {
        const element = doc.elements.find((item) => item.id === id);
        if (!element || element.locked || isFixedLayoutElementId(element.id)) return;
        startLayoutsById[id] = deepClone(getElementLayout(element, activeBreakpoint));
      });
      const moveIds = Object.keys(startLayoutsById);
      if (mode === "drag" && !moveIds.length) return;
      interactionRef.current = {
        mode,
        handle,
        elementId,
        moveIds,
        startLayoutsById,
        startX: event.clientX,
        startY: event.clientY,
        startLayout: deepClone(baseLayout),
        baseDoc: deepClone(doc),
        moved: false,
        warnedLargeDelta: false,
      };
    },
    [activeBreakpoint, doc, previewMode, selectedMovableIds, spacePressed]
  );

  useEffect(() => {
    if (!open) return undefined;
    const onMove = (event) => {
      const interaction = interactionRef.current;
      if (!interaction) return;
      if (interaction.mode === "pan") {
        setActiveGuides([]);
        const dx = event.clientX - interaction.startX;
        const dy = event.clientY - interaction.startY;
        setViewport((prev) => ({
          ...prev,
          panX: interaction.startPanX + dx,
          panY: interaction.startPanY + dy,
        }));
        return;
      }
      if (interaction.mode === "marquee") {
        setActiveGuides([]);
        const stageRect =
          canvasStageRef.current?.getBoundingClientRect() ||
          viewportRef.current?.getBoundingClientRect();
        if (!stageRect) return;
        const rawPoint = clientToCanvasPoint({
          clientX: event.clientX,
          clientY: event.clientY,
          viewportRect: stageRect,
          zoom: viewport.zoom,
          panX: viewport.panX,
          panY: viewport.panY,
        });
        const currentPoint = {
          x: clamp(rawPoint.x, 0, canvasSize.width),
          y: clamp(rawPoint.y, 0, canvasSize.height),
        };
        const rect = normalizeMarqueeRect(interaction.startPoint, currentPoint);
        interaction.currentRect = rect;
        setMarqueeRect(rect);
        return;
      }
      const dx = (event.clientX - interaction.startX) / scale;
      const dy = (event.clientY - interaction.startY) / scale;
      const canvasWidth = canvasSize.width;
      const canvasHeight = canvasSize.height;
      if (interaction.mode === "drag" && Array.isArray(interaction.moveIds) && interaction.moveIds.length > 1) {
        const moveSet = new Set(interaction.moveIds);
        const proposedLayouts = interaction.moveIds
          .map((id) => {
            const startLayout = interaction.startLayoutsById?.[id];
            if (!startLayout) return null;
            return {
              ...startLayout,
              x: (startLayout.x || 0) + dx,
              y: (startLayout.y || 0) + dy,
            };
          })
          .filter(Boolean);
        const expandedCanvas = resolveExpandedCanvasSize({
          canvasWidth,
          canvasHeight,
          layouts: proposedLayouts,
        });
        const moved = updateDoc(
          (draft) => {
            draft.elements.forEach((element) => {
              if (!moveSet.has(element.id) || element.locked || isFixedLayoutElementId(element.id)) return;
              const startLayout = interaction.startLayoutsById?.[element.id];
              if (!startLayout) return;
              const nextLayout = normalizeLayoutForCanvas({
                layout: {
                  ...startLayout,
                  x: (startLayout.x || 0) + dx,
                  y: (startLayout.y || 0) + dy,
                },
                canvasWidth: expandedCanvas.width,
                canvasHeight: expandedCanvas.height,
                snapEnabled,
                gridStepPx,
              });
              element.layout = element.layout || {};
              element.layout[activeBreakpoint] = {
                ...getElementLayout(element, activeBreakpoint),
                ...nextLayout,
              };
            });
            if (expandedCanvas.width > canvasWidth || expandedCanvas.height > canvasHeight) {
              draft.canvas = draft.canvas || {};
              const currentCanvas = draft.canvas[activeBreakpoint] || {};
              draft.canvas[activeBreakpoint] = {
                width: Math.max(Number(currentCanvas.width) || canvasWidth, expandedCanvas.width),
                height: Math.max(Number(currentCanvas.height) || canvasHeight, expandedCanvas.height),
              };
            }
          },
          { trackHistory: false }
        );
        if (moved) {
          interaction.moved = true;
        }
        setActiveGuides([]);
        return;
      }
      let rawLayout = { ...interaction.startLayout };
      if (interaction.mode === "drag") {
        rawLayout.x = interaction.startLayout.x + dx;
        rawLayout.y = interaction.startLayout.y + dy;
      } else {
        const original = interaction.startLayout;
        if (interaction.handle.includes("e")) rawLayout.w = original.w + dx;
        if (interaction.handle.includes("s")) rawLayout.h = original.h + dy;
        if (interaction.handle.includes("w")) {
          const newX = original.x + dx;
          rawLayout.w = original.w - (newX - original.x);
          rawLayout.x = newX;
        }
        if (interaction.handle.includes("n")) {
          const newY = original.y + dy;
          rawLayout.h = original.h - (newY - original.y);
          rawLayout.y = newY;
        }
      }
      const expandedCanvas = resolveExpandedCanvasSize({
        canvasWidth,
        canvasHeight,
        layouts: rawLayout,
      });
      const nextLayout = normalizeLayoutForCanvas({
        layout: rawLayout,
        canvasWidth: expandedCanvas.width,
        canvasHeight: expandedCanvas.height,
        snapEnabled,
        gridStepPx,
      });
      let guidedLayout = nextLayout;
      if (showSnapGuides && snapEnabled) {
        const guideResult = resolveGuidesSnap({
          layout: nextLayout,
          movingElementId: interaction.elementId || selectedId,
          mode: interaction.mode,
          handle: interaction.handle,
          elements: docRef.current.elements.filter((element) => !isElementHiddenInEditor(element)),
          breakpoint: activeBreakpoint,
          threshold: 6,
          canvasWidth: expandedCanvas.width,
          canvasHeight: expandedCanvas.height,
          minW: PAGE_EDITOR_MIN_SIZE,
          minH: PAGE_EDITOR_MIN_SIZE,
        });
        guidedLayout = normalizeLayoutForCanvas({
          layout: guideResult.layout,
          canvasWidth: expandedCanvas.width,
          canvasHeight: expandedCanvas.height,
          snapEnabled: false,
          gridStepPx,
        });
        setActiveGuides(guideResult.guides);
      } else {
        setActiveGuides([]);
      }
      const maxAdjustment = Math.max(
        Math.abs((rawLayout.x ?? 0) - guidedLayout.x),
        Math.abs((rawLayout.y ?? 0) - guidedLayout.y),
        Math.abs((rawLayout.w ?? 0) - guidedLayout.w),
        Math.abs((rawLayout.h ?? 0) - guidedLayout.h)
      );
      if (
        import.meta.env?.DEV &&
        !interaction.warnedLargeDelta &&
        maxAdjustment > gridStepPx
      ) {
        interaction.warnedLargeDelta = true;
        console.warn("[PageEditor] snap/clamp adjustment > grid step", {
          selectedId: interaction.elementId || selectedId,
          mode: interaction.mode,
          handle: interaction.handle,
          rawLayout,
          nextLayout: guidedLayout,
          gridStepPx,
        });
      }
      const moved = updateDoc(
        (draft) => {
          const element = draft.elements.find((item) => item.id === (interaction.elementId || selectedId));
          if (!element || element.locked || isFixedLayoutElementId(element.id)) return;
          element.layout = element.layout || {};
          element.layout[activeBreakpoint] = {
            ...getElementLayout(element, activeBreakpoint),
            ...guidedLayout,
          };
          if (expandedCanvas.width > canvasWidth || expandedCanvas.height > canvasHeight) {
            draft.canvas = draft.canvas || {};
            const currentCanvas = draft.canvas[activeBreakpoint] || {};
            draft.canvas[activeBreakpoint] = {
              width: Math.max(Number(currentCanvas.width) || canvasWidth, expandedCanvas.width),
              height: Math.max(Number(currentCanvas.height) || canvasHeight, expandedCanvas.height),
            };
          }
        },
        { trackHistory: false }
      );
      if (moved) {
        interaction.moved = true;
      }
    };
    const onUp = () => {
      const interaction = interactionRef.current;
      if (!interaction) return;
      if (interaction.mode === "pan") {
        setIsPanning(false);
        setActiveGuides([]);
        interactionRef.current = null;
        return;
      }
      if (interaction.mode === "marquee") {
        const rect = interaction.currentRect;
        const hasMarqueeDrag = rect && rect.width > 2 && rect.height > 2;
        if (hasMarqueeDrag) {
          const hitIds = docRef.current.elements
            .filter((element) => !element.locked)
            .filter((element) => !isElementHiddenInEditor(element))
            .filter((element) => {
              const layout = getElementLayout(element, activeBreakpoint);
              const elementRect = {
                left: layout.x,
                top: layout.y,
                right: layout.x + layout.w,
                bottom: layout.y + layout.h,
              };
              return rectsIntersect(rect, elementRect);
            })
            .map((element) => element.id);
          setSelectedIds((prev) =>
            applyMarqueeSelection({
              currentIds: prev,
              hitIds,
              shiftKey: Boolean(interaction.shiftKey),
            })
          );
        } else if (!interaction.shiftKey) {
          setSelectedIds(setSingleSelection(PAGE_EDITOR_CANVAS_SELECTION_ID));
        }
        setMarqueeRect(null);
        setActiveGuides([]);
        interactionRef.current = null;
        return;
      }
      if (
        interaction.moved &&
        JSON.stringify(interaction.baseDoc) !== JSON.stringify(docRef.current)
      ) {
        setHistory((prev) => ({
          past: [...prev.past.slice(-29), interaction.baseDoc],
          future: [],
        }));
      }
      setActiveGuides([]);
      interactionRef.current = null;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [
    activeBreakpoint,
    canvasSize.height,
    canvasSize.width,
    doc.elements,
    gridStepPx,
    isElementHiddenInEditor,
    open,
    scale,
    selectedId,
    snapEnabled,
    showSnapGuides,
    viewport.panX,
    viewport.panY,
    viewport.zoom,
    updateDoc,
  ]);

  const updateSelectedProps = useCallback(
    (updater) => {
      if (!selectedId) return;
      updateDoc((draft) => {
        const element = draft.elements.find((item) => item.id === selectedId);
        if (!element) return;
        updater(element);
      });
    },
    [selectedId, updateDoc]
  );

  const applyLayoutsToSelection = useCallback(
    (layoutsById) => {
      if (!layoutsById || typeof layoutsById !== "object") return;
      updateDoc(
        (draft) => {
          draft.elements.forEach((element) => {
            if (element.locked || isFixedLayoutElementId(element.id) || !layoutsById[element.id]) return;
            element.layout = element.layout || {};
            element.layout[activeBreakpoint] = normalizeLayoutForCanvas({
              layout: layoutsById[element.id],
              canvasWidth: canvasSize.width,
              canvasHeight: canvasSize.height,
              snapEnabled,
              gridStepPx,
            });
          });
        },
        { trackHistory: true }
      );
    },
    [activeBreakpoint, canvasSize.height, canvasSize.width, gridStepPx, snapEnabled, updateDoc]
  );

  const handleAlign = useCallback(
    (mode) => {
      const layoutsById = alignSelectionLayouts(selectedArrangeItems, mode);
      if (!layoutsById) return;
      applyLayoutsToSelection(layoutsById);
    },
    [applyLayoutsToSelection, selectedArrangeItems]
  );

  const handleDistribute = useCallback(
    (axis) => {
      const layoutsById = distributeSelectionLayouts(selectedArrangeItems, axis);
      if (!layoutsById) return;
      applyLayoutsToSelection(layoutsById);
    },
    [applyLayoutsToSelection, selectedArrangeItems]
  );

  const fitCanvasToContents = useCallback(() => {
    const computeFittedSize = () => {
      const elements = Array.isArray(docRef.current?.elements)
        ? docRef.current.elements.filter(
            (element) => !element?.hidden && !element?.fitExclude && !element?.props?.fitExclude
          )
        : [];
      if (!elements.length) return null;
      let nextWidth = 320;
      let nextHeight = 320;
      elements.forEach((element) => {
        const layout = getElementLayout(element, activeBreakpoint);
        nextWidth = Math.max(nextWidth, (Number(layout?.x) || 0) + (Number(layout?.w) || 0) + 24);
        nextHeight = Math.max(nextHeight, (Number(layout?.y) || 0) + (Number(layout?.h) || 0) + 24);
      });
      return {
        width: clamp(Math.round(nextWidth), 320, 2200),
        height: clamp(Math.round(nextHeight), 320, 2200),
      };
    };

    const applyFittedSize = (size) => {
      if (!size) return false;
      const { width, height } = size;
      const changed = updateDoc((draft) => {
        draft.canvas = draft.canvas || {};
        draft.canvas[activeBreakpoint] = {
          width,
          height,
        };
      });
      if (changed && adapter && typeof adapter.applyPopupSizing === "function") {
        adapter.applyPopupSizing({
          breakpoint: activeBreakpoint,
          width,
          height,
        });
      }
      return changed;
    };

    const firstSize = computeFittedSize();
    applyFittedSize(firstSize);
    if (typeof window === "undefined") {
      return;
    }

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const secondSize = computeFittedSize();
        if (!secondSize) return;
        const currentCanvas = docRef.current?.canvas?.[activeBreakpoint] || {};
        const currentWidth = Number(currentCanvas.width) || 0;
        const currentHeight = Number(currentCanvas.height) || 0;
        if (secondSize.width === currentWidth && secondSize.height === currentHeight) return;
        applyFittedSize(secondSize);
      });
    });
  }, [activeBreakpoint, adapter, updateDoc]);

  const updateCanvasAndPopupSizing = useCallback(
    ({ width, height }) => {
      const nextWidth = clamp(Math.round(Number(width) || 0), 320, 2200);
      const nextHeight = clamp(Math.round(Number(height) || 0), 320, 2200);
      updateDoc((draft) => {
        draft.canvas = draft.canvas || {};
        draft.canvas[activeBreakpoint] = {
          width: nextWidth,
          height: nextHeight,
        };
      });
      if (adapter && typeof adapter.applyPopupSizing === "function") {
        adapter.applyPopupSizing({
          breakpoint: activeBreakpoint,
          width: nextWidth,
          height: nextHeight,
        });
      }
    },
    [activeBreakpoint, adapter, updateDoc]
  );

  const centerCanvasViewport = useCallback(() => {
    const viewportEl = viewportRef.current;
    const boundaryEl = popupBoundaryRef.current;
    if (!viewportEl || !boundaryEl) return;
    const viewportRect = viewportEl.getBoundingClientRect();
    const boundaryRect = boundaryEl.getBoundingClientRect();
    const deltaX =
      boundaryRect.left + boundaryRect.width / 2 - (viewportRect.left + viewportRect.width / 2);
    const deltaY =
      boundaryRect.top + boundaryRect.height / 2 - (viewportRect.top + viewportRect.height / 2);
    if (Math.abs(deltaX) > 0.5) {
      viewportEl.scrollLeft += deltaX;
    }
    if (Math.abs(deltaY) > 0.5) {
      viewportEl.scrollTop += deltaY;
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    let frameOne = 0;
    let frameTwo = 0;
    frameOne = window.requestAnimationFrame(() => {
      frameTwo = window.requestAnimationFrame(centerCanvasViewport);
    });
    return () => {
      window.cancelAnimationFrame(frameOne);
      window.cancelAnimationFrame(frameTwo);
    };
  }, [
    activeBreakpoint,
    canvasSize.width,
    canvasSize.height,
    popupViewport.width,
    popupViewport.height,
    centerCanvasViewport,
    open,
  ]);

  useEffect(() => {
    if (!open) return;
    setViewport((prev) => {
      const nextScale = zoomToScale(prev.zoom);
      const centeredPanX = Math.round((canvasSize.width * (1 - nextScale)) / 2);
      const topAlignedPanY = 0;
      if (prev.panX === centeredPanX && prev.panY === topAlignedPanY) {
        return prev;
      }
      return {
        ...prev,
        panX: centeredPanX,
        panY: topAlignedPanY,
      };
    });
    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(centerCanvasViewport);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeBreakpoint, canvasSize.height, canvasSize.width, centerCanvasViewport, open]);

  const saveLayout = useCallback(async () => {
    const normalizedRole = scope === "role" ? role.trim() : "";
    if (scope === "role" && !normalizedRole) {
      setError("Role is required for role scope.");
      return;
    }
    setSaving(true);
    setError("");
    setSaveNotice("Saving...");
    try {
      const currentDoc = docRef.current;
      const config = {
        ...currentDoc,
        activeBreakpoint,
        columns: currentDoc.columns || 3,
        widgets: currentDoc.elements.map((element, index) => ({
          id: element.id,
          visible: true,
          order: index,
        })),
      };
      const sanitizedSave = sanitizeEditorConfig(config, "save");
      const finalConfig = sanitizedSave.config;
      const savedDocState = migrateLayoutConfig(finalConfig);
      if (import.meta.env?.DEV) {
        console.log("Saving page editor config", {
          pageId,
          scope,
          role: normalizedRole || null,
          config: finalConfig,
        });
      }
      await updateLayout(pageId, {
        scope,
        role: scope === "role" ? normalizedRole : null,
        config: finalConfig,
      });
      if (adapter && typeof adapter.applyPopupSizing === "function") {
        const savedViewport = getCanvasSizeFromDoc(finalConfig, activeBreakpoint);
        adapter.applyPopupSizing({
          breakpoint: activeBreakpoint,
          width: savedViewport.width,
          height: savedViewport.height,
        });
      }
      if (JSON.stringify(savedDocState) !== JSON.stringify(docRef.current)) {
        docRef.current = savedDocState;
        setDoc(savedDocState);
        bumpRevision({ markSaved: true });
      } else {
        markSavedAtCurrentRevision();
      }
      postSaveMergeDeadlineRef.current = Date.now() + 2500;
      const savedAtLabel = new Date().toLocaleTimeString();
      setLastSavedAt(savedAtLabel);
      setSaveNotice(`Saved at ${savedAtLabel}`);
      setHistory((prev) => ({ ...prev, future: [] }));
      try {
        if (typeof onSaveLayout === "function") {
          onSaveLayout({
            pageId,
            scope,
            role: scope === "role" ? normalizedRole : "",
            config: deepClone(finalConfig),
          });
        }
      } catch (callbackError) {
        if (import.meta.env?.DEV) {
          console.warn("[PageEditor] onSaveLayout callback failed", callbackError);
        }
      }
      try {
        if (adapter && typeof adapter.handleEditorSave === "function") {
          adapter.handleEditorSave({
            pageId,
            scope,
            role: scope === "role" ? normalizedRole : "",
            config: deepClone(finalConfig),
          });
        } else if (adapter && typeof adapter.applyLayout === "function") {
          adapter.applyLayout(finalConfig, { syncHiddenFields: false });
        }
      } catch (adapterError) {
        if (import.meta.env?.DEV) {
          console.warn("[PageEditor] adapter save callback failed", adapterError);
        }
      }
    } catch (saveError) {
      setError(saveError?.message || "Unable to save page layout.");
      setSaveNotice("");
    } finally {
      setSaving(false);
    }
  }, [activeBreakpoint, adapter, bumpRevision, markSavedAtCurrentRevision, onSaveLayout, pageId, role, sanitizeEditorConfig, scope]);

  const closeWithGuard = useCallback(() => {
    if (hasUnsavedChanges && !window.confirm("Discard unsaved changes?")) return;
    onClose?.();
  }, [hasUnsavedChanges, onClose]);

  const field = (label, control) => (
    <label className="flex flex-col gap-1 text-xs text-muted">
      <span>{label}</span>
      {control}
    </label>
  );

  return (
    <AppModal
      open={open}
      onClose={closeWithGuard}
      title="Page Editor"
      description="Drag, resize, and configure page elements with breakpoint-aware layouts."
      size="xl"
      compact
      className="h-[90vh] max-h-[90vh] w-[95vw] max-w-none"
      contentClassName="overflow-hidden"
      isBusy={saving}
      footer={
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs text-muted">
            {hasUnsavedChanges
              ? `Unsaved changes (${docRevision}/${savedRevision})`
              : lastSavedAt
              ? `Saved at ${lastSavedAt}`
              : "All changes saved"}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="btn" onClick={closeWithGuard}>
              Cancel
            </button>
            <button type="button" className="btn auth-submit" onClick={saveLayout} disabled={saving || loading}>
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      }
    >
      <div
        ref={editorRootRef}
        tabIndex={0}
        onFocusCapture={() => setEditorHasFocus(true)}
        onBlurCapture={(event) => {
          const nextTarget = event.relatedTarget;
          if (!event.currentTarget.contains(nextTarget)) {
            setEditorHasFocus(false);
            setSpacePressed(false);
            setIsPanning(false);
          }
        }}
        className="relative flex h-full min-h-0 flex-col gap-2 outline-none"
      >
        <div className="sticky top-0 z-30">
          {import.meta.env?.DEV && (
            <div className="mx-2 mb-2 rounded-xl border border-border/60 bg-surface/80 px-3 py-2 text-[11px] text-muted">
              <div className="flex flex-wrap gap-3">
                <span className="font-semibold text-foreground">Layout identity</span>
                <span>PageId: {adapterPageMeta?.pageId || pageId}</span>
                <span>Source pageId: {resolvedSourcePageId || "(none)"}</span>
                <span>Scope: {scope}</span>
                <span>Role: {scope === "role" ? role || "(empty)" : "(global)"}</span>
                <span>Adapter: {adapter ? "yes" : "no"}</span>
                <span>Adapter meta keys: {adapterMetaKeyList}</span>
                <span>
                  Last load: {layoutIdentityDiagnostics.status} ({layoutIdentityDiagnostics.source})
                </span>
                <span>
                  Counts:{" "}
                  {BREAKPOINTS.map(
                    (breakpoint) =>
                      `${breakpoint.label} ${layoutIdentityDiagnostics.counts?.[breakpoint.id] ?? 0}`
                  ).join(" / ")}
                </span>
              </div>
              {["404", "error"].includes(layoutIdentityDiagnostics.status) ? (
                <p className="mt-1 text-[11px] text-amber-300">No saved layout found for this pageId/scope.</p>
              ) : null}
            </div>
          )}
          <div
            className={joinClasses(
              "flex h-10 items-center gap-2 rounded-xl border border-border/60 bg-background/85 px-2 backdrop-blur",
              showQuickHideMenu ? "hidden" : ""
            )}
          >
            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-semibold text-foreground">Breakpoint</span>
              <select
                className={joinClasses(TB_INPUT_CLASS, "h-8 min-w-[104px] px-1.5 text-[11px]")}
                value={activeBreakpoint}
                onChange={(event) => setActiveBreakpoint(event.target.value)}
              >
                {BREAKPOINTS.map((bp) => (
                  <option key={bp.id} value={bp.id}>
                    {bp.label}
                  </option>
                ))}
              </select>
              <span className="text-[11px] uppercase tracking-wide text-muted">Zoom</span>
              <input
                type="number"
                min="50"
                max="200"
                className={joinClasses(TB_INPUT_CLASS, "h-8 w-16 px-1.5 text-[11px]")}
                value={viewport.zoom}
                onChange={(event) =>
                  setViewport((prev) => ({
                    ...prev,
                    zoom: clampZoom(event.target.value),
                  }))
                }
              />
              {!showQuickHideMenu && (
                <TBButton className="h-8 px-2 text-[11px]" onClick={fitCanvasToContents}>
                  Fit canvas
                </TBButton>
               )}
              <label
                className={joinClasses(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg border border-border/60 bg-background/70 px-2 text-[11px] text-foreground",
                  canToggleSelectedElementHidden ? "" : "opacity-80"
                )}
              >
                <input
                  type="checkbox"
                  className={joinClasses("h-3.5 w-3.5 rounded border-border/70 accent-sky-500", TB_FOCUS_RING)}
                  checked={selectedElementHidden}
                  onChange={(event) => {
                    handleToolbarHideToggle(event.target.checked);
                  }}
                  aria-label="Hide selected element"
                />
                <span>Hide element</span>
              </label>
            </div>
            <div className="ml-auto inline-flex items-center gap-1">
              <TBButton id="page-editor-undo-button" className="h-8 px-2 text-[11px]" onClick={handleUndo} disabled={!history.past.length}>
                Undo
              </TBButton>
              <TBButton id="page-editor-redo-button" className="h-8 px-2 text-[11px]" onClick={handleRedo} disabled={!history.future.length}>
                Redo
              </TBButton>
              <TBButton className="h-8 px-2 text-[11px]" onClick={openPreviewPopup}>
                Preview Page
              </TBButton>
              <TBButton id="page-editor-save-button" variant="primary" className="h-8 px-2 text-[11px]" onClick={saveLayout} disabled={saving || loading}>
                {saving ? "Saving..." : "Save"}
              </TBButton>
              <TBButton variant="ghost" className="h-8 px-2 text-[11px]" onClick={closeWithGuard}>
                Close
              </TBButton>
              <span
                role="button"
                tabIndex={0}
                className="cursor-pointer select-none px-1 text-xs text-muted transition hover:text-foreground"
                onClick={() => setToolbarCollapsed((prev) => !prev)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setToolbarCollapsed((prev) => !prev);
                  }
                }}
                aria-expanded={!toolbarCollapsed}
                aria-controls="page-editor-toolbar-panel"
                aria-label={toolbarCollapsed ? "Expand toolbar" : "Collapse toolbar"}
              >
                {toolbarCollapsed ? ">>" : "<<"}
              </span>
            </div>
          </div>
          <div
            id="page-editor-toolbar-panel"
            aria-hidden={toolbarCollapsed}
            className={joinClasses(
              "absolute left-0 right-0 top-10 overflow-hidden transition-all duration-200 ease-out",
              toolbarCollapsed ? "pointer-events-none max-h-0 opacity-0" : "pointer-events-auto max-h-[80vh] opacity-100"
            )}
          >
            <ToolbarShell className="space-y-2 rounded-t-none border-t-0 shadow-lg">
              <div className="space-y-2">
                <ToolbarSection title="Context">
                  <ToolbarGroup className="flex flex-wrap items-center gap-3">
                    <span className="text-[11px] uppercase tracking-wide text-muted">Page</span>
                    <select className={joinClasses(TB_INPUT_CLASS, "min-w-[170px]")} value={pageId} onChange={(event) => setPageId(event.target.value)}>
                      {PAGE_OPTIONS.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <span className="text-[11px] uppercase tracking-wide text-muted">Scope</span>
                    <select className={joinClasses(TB_INPUT_CLASS, "min-w-[92px]")} value={scope} onChange={(event) => setScope(event.target.value)}>
                      <option value="global">Global</option>
                      <option value="role">Role</option>
                    </select>
                    {scope === "role" ? (
                      <input
                        className={joinClasses(TB_INPUT_CLASS, "min-w-[140px]")}
                        value={role}
                        onChange={(event) => setRole(event.target.value)}
                        placeholder="owner / admin / sales"
                      />
                    ) : null}
                  </ToolbarGroup>
                </ToolbarSection>
                <ToolbarSection title="Helpers">
                  <ToolbarGroup className="flex flex-wrap items-center gap-2 border-t border-border/40 pt-2">
                    <TBButton pressed={snapEnabled} onClick={() => setSnapEnabled((prev) => !prev)}>
                      Snap
                    </TBButton>
                    <TBButton pressed={showGridOverlay} onClick={() => setShowGridOverlay((prev) => !prev)}>
                      Grid
                    </TBButton>
                    <TBButton pressed={showSnapGuides} onClick={() => setShowSnapGuides((prev) => !prev)}>
                      Guides
                    </TBButton>
                    <span className="text-[11px] uppercase tracking-wide text-muted">Step</span>
                    <input
                      type="number"
                      min="2"
                      max="64"
                      className={joinClasses(TB_INPUT_CLASS, "w-16")}
                      value={gridStepPx}
                      onChange={(event) => setGridStepPx(clamp(Number(event.target.value) || 8, 2, 64))}
                    />
                  </ToolbarGroup>
                </ToolbarSection>
                {selectedMovableIds.length && !previewMode && (
                  <ToolbarSection title="Selection" badge={`${selectedMovableIds.length} selected`}>
                    <ToolbarGroup className="flex flex-wrap items-center gap-2 rounded-lg border border-border/50 bg-muted/20 p-2">
                      <TBButton onClick={() => setHiddenForElements(selectedMovableIds, !allSelectedHidden)}>
                        {allSelectedHidden ? "Show selected" : "Hide selected"}
                      </TBButton>
                      <TBButton onClick={() => setLockedForElements(selectedMovableIds, !allSelectedLocked)}>
                        {allSelectedLocked ? "Unlock selected" : "Lock selected"}
                      </TBButton>
                      <TBButton onClick={duplicateSelection}>Duplicate</TBButton>
                      <TBButton onClick={() => removeElements(selectedMovableIds)}>Delete</TBButton>
                      <TBButton onClick={() => reorderSelectedLayers("front")}>Bring Front</TBButton>
                      <TBButton onClick={() => reorderSelectedLayers("back")}>Send Back</TBButton>
                      <select
                        className={joinClasses(TB_INPUT_CLASS, "min-w-[128px]")}
                        defaultValue=""
                        onChange={(event) => {
                          const value = event.target.value;
                          if (!value) return;
                          if (value === "dist-x") handleDistribute("x");
                          else if (value === "dist-y") handleDistribute("y");
                          else handleAlign(value);
                          event.target.value = "";
                        }}
                      >
                        <option value="">Align...</option>
                        <option value="left">Align Left</option>
                        <option value="center">Align Center X</option>
                        <option value="right">Align Right</option>
                        <option value="top">Align Top</option>
                        <option value="middle">Align Center Y</option>
                        <option value="bottom">Align Bottom</option>
                        <option value="dist-x">Distribute H</option>
                        <option value="dist-y">Distribute V</option>
                      </select>
                    </ToolbarGroup>
                  </ToolbarSection>
                )}
                <ToolbarSection title="View">
                  <ToolbarGroup className="flex flex-wrap items-center gap-2 border-t border-border/40 pt-2">
                    <TBButton onClick={() => setViewport((prev) => ({ ...prev, zoom: 100, panX: 0, panY: 0 }))}>
                      Reset view
                    </TBButton>
                    <TBButton pressed={showHideElementsPanel} onClick={() => setShowHideElementsPanel((prev) => !prev)}>
                      Show/Hide
                    </TBButton>
                    <TBButton onClick={loadLayout} disabled={loading}>
                      Reload
                    </TBButton>
                    <TBButton onClick={copySelectionToClipboard} disabled={!selectedMovableIds.length}>
                      Copy
                    </TBButton>
                    <TBButton onClick={pasteFromClipboard}>Paste</TBButton>
                    <details className="relative ml-auto">
                      <summary
                        className={joinClasses(
                          "inline-flex h-9 cursor-pointer list-none items-center rounded-lg border border-border/60 bg-background/70 px-3 text-xs text-foreground hover:bg-muted/60",
                          TB_FOCUS_RING
                        )}
                      >
                        More
                      </summary>
                      <div className="absolute right-0 z-30 mt-2 grid min-w-[280px] gap-2 rounded-xl border border-border/70 bg-surface/95 p-3 shadow-xl">
                        <span className="text-[11px] uppercase tracking-wide text-muted">Templates</span>
                        <select
                          className={joinClasses(TB_INPUT_CLASS, "w-full")}
                          value={selectedTemplateId}
                          onChange={(event) => setSelectedTemplateId(event.target.value)}
                        >
                          <option value="">Select template</option>
                          {templateOptions.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                              {item.scope === "global" ? " (global)" : ""}
                            </option>
                          ))}
                        </select>
                        <div className="grid grid-cols-2 gap-2">
                          <TBButton onClick={() => setShowSaveTemplateModal(true)}>Save template</TBButton>
                          <TBButton disabled={!selectedTemplateId} onClick={() => applyTemplateById(selectedTemplateId)}>
                            Apply template
                          </TBButton>
                          <TBButton disabled={!selectedTemplateId} onClick={handleDeleteTemplate}>
                            Delete template
                          </TBButton>
                          <TBButton onClick={handleExportJson}>Export JSON</TBButton>
                        </div>
                        <TBButton
                          onClick={() => {
                            setImportSummary("");
                            setImportText("");
                            setShowImportModal(true);
                          }}
                        >
                          Import JSON
                        </TBButton>
                        <TBButton onClick={() => setShowHelpPanel((prev) => !prev)}>Help</TBButton>
                        {adapter && typeof adapter.applyHiddenState === "function" && (
                          <TBButton onClick={applyHiddenStateToPopup}>Apply Hidden to Popup</TBButton>
                        )}
                        {import.meta.env?.DEV && (
                          <TBButton pressed={showDiagnosticsPanel} onClick={() => setShowDiagnosticsPanel((prev) => !prev)}>
                            Diagnostics
                          </TBButton>
                        )}
                        <TBButton
                          className="border-red-500/50 text-red-300 hover:bg-red-500/10"
                          onClick={() => setShowResetConfirmModal(true)}
                        >
                          Reset layout
                        </TBButton>
                      </div>
                    </details>
                  </ToolbarGroup>
                  {showHideElementsPanel && (
                    <div className="mt-2 rounded-xl border border-border/60 bg-surface/35 p-3">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          className={joinClasses(TB_INPUT_CLASS, "min-w-[220px] flex-1")}
                          placeholder="Search by name, type, or id..."
                          value={hiddenSearchQuery}
                          onChange={(event) => setHiddenSearchQuery(event.target.value)}
                        />
                        <TBButton onClick={() => setHiddenForElements(selectedMovableIds, true)} disabled={!selectedMovableIds.length}>
                          Hide selected
                        </TBButton>
                        <TBButton onClick={() => setHiddenForElements(selectedMovableIds, false)} disabled={!selectedMovableIds.length}>
                          Show selected
                        </TBButton>
                        <TBButton onClick={() => setHiddenStateForAllRows(false)} disabled={!hiddenStats.hidden}>
                          Show all
                        </TBButton>
                        <TBButton
                          onClick={() => {
                            if (!hiddenStats.visible) return;
                            if (!window.confirm("Hide all elements in this list?")) return;
                            setHiddenStateForAllRows(true);
                          }}
                          disabled={!hiddenStats.visible}
                        >
                          Hide all
                        </TBButton>
                        <label className="inline-flex items-center gap-2 rounded-lg border border-border/50 bg-background/60 px-2 py-1 text-xs text-muted">
                          <input
                            type="checkbox"
                            checked={showOnlyHiddenRows}
                            onChange={(event) => setShowOnlyHiddenRows(event.target.checked)}
                            className={joinClasses("h-3.5 w-3.5 rounded border-border/70", TB_FOCUS_RING)}
                          />
                          Only hidden
                        </label>
                        <div className="ml-auto inline-flex items-center gap-1">
                          <TBBadge tone="success">Visible {hiddenStats.visible}</TBBadge>
                          <TBBadge tone="muted">Hidden {hiddenStats.hidden}</TBBadge>
                        </div>
                      </div>
                      {!filteredVisibilityRows.length ? (
                        <p className="text-xs text-muted">No elements match your search.</p>
                      ) : (
                        <div className="grid max-h-64 gap-2 overflow-auto pr-1">
                          <details open className="rounded-lg border border-border/50 bg-background/30 p-2">
                            <summary className="cursor-pointer list-none text-[11px] uppercase tracking-wide text-muted">
                              Element checklist ({filteredVisibilityRows.length})
                            </summary>
                            <div className="mt-2 grid gap-1">
                              {filteredVisibilityRows.map((row) => (
                                <label
                                  key={`check-${row.id}`}
                                  className={joinClasses(
                                    "inline-flex items-center gap-2 rounded-md px-2 py-1 text-xs",
                                    selectedIds.includes(row.id) ? "bg-accent/10 ring-1 ring-accent/30" : "hover:bg-muted/40",
                                    row.hidden ? "opacity-70" : ""
                                  )}
                                >
                                  <input
                                    type="checkbox"
                                    checked={!row.hidden}
                                    onChange={(event) => toggleElementHidden(row.id, !event.target.checked)}
                                    className={joinClasses("h-3.5 w-3.5 rounded border-border/70", TB_FOCUS_RING)}
                                    aria-label={`${row.hidden ? "Show" : "Hide"} element ${row.label}`}
                                  />
                                  <span className="truncate">{row.label}</span>
                                </label>
                              ))}
                            </div>
                          </details>
                          <div className="space-y-1">
                            <p className="text-[11px] uppercase tracking-wide text-muted">Visible ({visibleRows.length})</p>
                            {visibleRows.map((row) => (
                              <HiddenRow
                                key={row.id}
                                id={row.id}
                                icon={row.icon}
                                typeTone={row.typeTone}
                                typeLabel={row.typeLabel}
                                label={row.label}
                                hidden={row.hidden}
                                locked={row.locked}
                                canToggleLock={!isFixedLayoutElementId(row.id)}
                                unmapped={import.meta.env?.DEV ? !row.mappedToAdapter : false}
                                selected={selectedIds.includes(row.id)}
                                onSelect={() => {
                                  setSelectedIds(setSingleSelection(row.id));
                                  focusElementInViewport(row.id);
                                }}
                                onToggleHidden={() => toggleElementHidden(row.id, !row.hidden)}
                                onToggleLock={() => toggleElementLock(row.id, !row.locked)}
                              />
                            ))}
                          </div>
                          <div className="space-y-1">
                            <p className="text-[11px] uppercase tracking-wide text-muted">Hidden ({hiddenRows.length})</p>
                            {hiddenRows.map((row) => (
                              <HiddenRow
                                key={row.id}
                                id={row.id}
                                icon={row.icon}
                                typeTone={row.typeTone}
                                typeLabel={row.typeLabel}
                                label={row.label}
                                hidden={row.hidden}
                                locked={row.locked}
                                canToggleLock={!isFixedLayoutElementId(row.id)}
                                unmapped={import.meta.env?.DEV ? !row.mappedToAdapter : false}
                                selected={selectedIds.includes(row.id)}
                                onSelect={() => {
                                  setSelectedIds(setSingleSelection(row.id));
                                  focusElementInViewport(row.id);
                                }}
                                onToggleHidden={() => toggleElementHidden(row.id, !row.hidden)}
                                onToggleLock={() => toggleElementLock(row.id, !row.locked)}
                              />
                            ))}
                          </div>
                        </div>
                      )}
                      {import.meta.env?.DEV && hiddenSyncMismatches.length && (
                        <p className="mt-2 text-xs text-amber-300">
                          Hidden sync mismatch on {hiddenSyncMismatches.length} element(s). Use “Apply Hidden to Popup” from More.
                        </p>
                      )}
                    </div>
                  )}
                </ToolbarSection>
          {showHelpPanel ? (
            <div className="mt-2 grid gap-3 rounded-xl border border-border/60 bg-surface/35 p-3 text-xs text-muted">
              <p className="text-sm font-medium text-foreground">Editor Help</p>
              <p>Drag to move, drag handles to resize, Shift+click to multi-select, and hold Space to pan.</p>
              <div className="grid gap-1">
                <p className="text-[11px] uppercase tracking-wide text-muted">Hotkeys</p>
                <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                  <span>Ctrl/Cmd+S</span><span>Save layout</span>
                  <span>Ctrl/Cmd+Z</span><span>Undo</span>
                  <span>Ctrl/Cmd+Shift+Z / Ctrl+Y</span><span>Redo</span>
                  <span>P</span><span>Open popup preview</span>
                  <span>G</span><span>Toggle grid</span>
                  <span>S</span><span>Toggle snap</span>
                  <span>?</span><span>Toggle help</span>
                  <span>[ / ]</span><span>Layer reorder for selection</span>
                </div>
              </div>
              <div className="grid gap-1">
                <p className="text-[11px] uppercase tracking-wide text-muted">Common issues</p>
                <p>Sanitizer may clamp out-of-bounds layouts, hidden states can diverge until explicitly applied, and adapters may fallback breakpoints when missing.</p>
              </div>
            </div>
          ) : null}
          {import.meta.env?.DEV && showDiagnosticsPanel ? (
            <div className="mt-2 grid gap-1 rounded-xl border border-border/60 bg-surface/35 p-3 text-xs text-muted">
              <p className="text-[11px] uppercase tracking-wide text-muted">Diagnostics</p>
              <p>pageId: {pageId}</p>
              <p>scope: {scope}</p>
              <p>role: {scope === "role" ? role : "(global)"}</p>
              <p>breakpoint: {activeBreakpoint}</p>
              <p>docRevision / savedRevision: {docRevision} / {savedRevision}</p>
              <p>adapter: {adapter ? "yes" : "no"}</p>
              <p>hidden mismatches: {hiddenSyncMismatches.length}</p>
              <p>sanitize: {lastSanitizeChanges ? JSON.stringify(lastSanitizeChanges) : "none"}</p>
              {adapterDiagnostics ? <p>adapter diagnostics: {JSON.stringify(adapterDiagnostics)}</p> : null}
            </div>
          ) : null}
              </div>
            </ToolbarShell>
          </div>
          {showQuickHideMenu ? (
            <div className="absolute left-0 right-0 top-11 z-40 mx-auto w-full max-w-6xl rounded-xl border border-border/70 bg-surface/95 p-3 shadow-xl">
              <div className="mb-2 flex items-center gap-2">
                <p className="text-[11px] uppercase tracking-wide text-muted">Element Visibility</p>
                <button
                  type="button"
                  className={joinClasses(
                    "ml-auto inline-flex h-6 items-center rounded-md border border-border/60 bg-background/70 px-2 text-[10px] text-foreground hover:bg-muted/60",
                    TB_FOCUS_RING
                  )}
                  onClick={() => setShowQuickHideMenu(false)}
                >
                  Close
                </button>
              </div>
              {!quickVisibilityRows.length ? (
                <p className="text-xs text-muted">No elements available.</p>
              ) : (
                <div className="grid grid-cols-4 max-h-56 gap-1 overflow-auto pr-1">
                  {quickVisibilityRows.map((row) => (
                    <label
                      key={`quick-hide-${row.id}`}
                      className={joinClasses(
                        "inline-flex items-center gap-2 rounded-md px-2 py-1 text-xs hover:bg-muted/40",
                        selectedIds.includes(row.id) ? "bg-accent/10 ring-1 ring-accent/30" : "",
                        row.hidden ? "opacity-70" : ""
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={!row.hidden}
                        onChange={(event) => {
                          const shouldHide = !event.target.checked;
                          if (row.source === "adapter-field" && row.fieldKey) {
                            handleToggleHiddenField(row.fieldKey, shouldHide);
                            return;
                          }
                          toggleElementHidden(row.id, shouldHide);
                        }}
                        className={joinClasses("h-3.5 w-3.5 rounded border-border/70", TB_FOCUS_RING)}
                        aria-label={`${row.hidden ? "Show" : "Hide"} element ${row.label}`}
                      />
                      <span
                        className="truncate"
                        onClick={() => {
                          if (row.source !== "adapter-field") {
                            setSelectedIds(setSingleSelection(row.id));
                          }
                        }}
                        title={row.id}
                      >
                        {row.label}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>
        {error ? <p className="form-error">{error}</p> : null}
        {!error && previewMode ? (
          <p className="text-xs text-sky-200">Preview mode is active. Editing interactions are disabled.</p>
        ) : null}
        {!error && saveNotice ? <p className="text-xs text-emerald-300">{saveNotice}</p> : null}
        {importSummary ? <p className="text-xs text-amber-200">{importSummary}</p> : null}
        <div className="mx-auto grid h-full min-h-0 w-full max-w-[1650px] grid-cols-1 gap-2 lg:grid-cols-[240px_minmax(0,1fr)_240px]">
          <div className="min-h-0 overflow-auto rounded-md border border-border/60 bg-surface/35 p-2">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[11px] uppercase tracking-wide text-muted">Palette</p>
              <span
                role="button"
                tabIndex={0}
                className="cursor-pointer select-none px-1 text-[11px] text-muted transition hover:text-foreground"
                onClick={() => setPaletteCollapsed((prev) => !prev)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setPaletteCollapsed((prev) => !prev);
                  }
                }}
                aria-label={paletteCollapsed ? "Expand palette" : "Collapse palette"}
              >
                {paletteCollapsed ? ">" : "v"}
              </span>
            </div>
            {!paletteCollapsed ? (
              <div className="grid gap-1.5">
                {ELEMENT_TYPES.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    className="btn action-btn action-btn--small justify-start"
                    onClick={() => addElement(item.type)}
                    disabled={previewMode}
                  >
                    + {item.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="min-h-0 overflow-hidden rounded-md border border-border/60 bg-surface/30 p-2">
            <div
              ref={viewportRef}
              className={`relative h-full min-h-[420px] w-full overflow-auto rounded-md border border-border/60 bg-slate-950/35 ${
                isPanning ? "cursor-grabbing" : spacePressed ? "cursor-grab" : "cursor-default"
              }`}
              style={{ scrollbarGutter: "stable both-edges" }}
              onWheel={(event) => {
                if (!(event.ctrlKey || event.metaKey)) return;
                event.preventDefault();
                const stageRect =
                  canvasStageRef.current?.getBoundingClientRect() ||
                  viewportRef.current?.getBoundingClientRect();
                if (!stageRect) return;
                const zoomDirection = event.deltaY < 0 ? 1 : -1;
                const nextZoom = clampZoom(viewport.zoom + zoomDirection * 10);
                if (nextZoom === viewport.zoom) return;
                const nextPan = getPanForZoomAroundPoint({
                  clientX: event.clientX,
                  clientY: event.clientY,
                  viewportRect: stageRect,
                  currentZoom: viewport.zoom,
                  nextZoom,
                  panX: viewport.panX,
                  panY: viewport.panY,
                });
                setViewport((prev) => ({
                  ...prev,
                  zoom: nextZoom,
                  panX: nextPan.panX,
                  panY: nextPan.panY,
                }));
              }}
              onMouseDown={(event) => {
                if (!spacePressed || event.button !== 0) return;
                event.preventDefault();
                editorRootRef.current?.focus();
                setIsPanning(true);
                interactionRef.current = {
                  mode: "pan",
                  startX: event.clientX,
                  startY: event.clientY,
                  startPanX: viewport.panX,
                  startPanY: viewport.panY,
                };
              }}
            >
              <div className="flex min-h-full min-w-full items-center justify-center p-2">
                <div
                  ref={canvasStageRef}
                  className="relative"
                  style={{
                    width: `${canvasSize.width}px`,
                    height: `${canvasSize.height}px`,
                  }}
                >
                  <div
                    ref={canvasRef}
                    className="relative h-full w-full bg-slate-950/55"
                    style={{
                      transform: `translate(${viewport.panX}px, ${viewport.panY}px) scale(${scale})`,
                      transformOrigin: "top left",
                    }}
                    onMouseDown={(event) => {
                      if (previewMode || spacePressed || event.button !== 0) return;
                      editorRootRef.current?.focus();
                      setHoveredElementId("");
                      const stageRect =
                        canvasStageRef.current?.getBoundingClientRect() ||
                        viewportRef.current?.getBoundingClientRect();
                      if (!stageRect) {
                        setSelectedIds([]);
                        return;
                      }
                      const rawPoint = clientToCanvasPoint({
                        clientX: event.clientX,
                        clientY: event.clientY,
                        viewportRect: stageRect,
                        zoom: viewport.zoom,
                        panX: viewport.panX,
                        panY: viewport.panY,
                      });
                      const startPoint = {
                        x: clamp(rawPoint.x, 0, canvasSize.width),
                        y: clamp(rawPoint.y, 0, canvasSize.height),
                      };
                      if (!event.shiftKey) {
                        setSelectedIds([]);
                      }
                      setMarqueeRect({ left: startPoint.x, top: startPoint.y, width: 0, height: 0, right: startPoint.x, bottom: startPoint.y });
                      interactionRef.current = {
                        mode: "marquee",
                        startPoint,
                        shiftKey: event.shiftKey,
                      };
                    }}
                  >
                <div
                  ref={popupBoundaryRef}
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: `${popupBoundaryOffset.x}px`,
                    top: `${popupBoundaryOffset.y}px`,
                    width: `${canvasSize.width}px`,
                    height: `${canvasSize.height}px`,
                    pointerEvents: "none",
                    zIndex: 10,
                    backgroundImage: showGridOverlay
                      ? "linear-gradient(to right, rgba(148,163,184,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.16) 1px, transparent 1px)"
                      : undefined,
                    backgroundSize: showGridOverlay ? `${gridStepPx}px ${gridStepPx}px` : undefined,
                    backgroundPosition: "0 0",
                  }}
                />
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: `${popupBoundaryOffset.x}px`,
                    top: `${popupBoundaryOffset.y}px`,
                    width: `${canvasSize.width}px`,
                    height: `${canvasSize.height}px`,
                    border: "2px dashed rgba(56, 189, 248, 0.95)",
                    borderRadius: "10px",
                    boxShadow: "0 0 0 1px rgba(15, 23, 42, 0.9), inset 0 0 0 1px rgba(15, 23, 42, 0.9)",
                    pointerEvents: "none",
                    zIndex: 20,
                  }}
                />
                {activeGuides.map((guide, index) =>
                  guide.axis === "x" ? (
                    <div
                      key={`guide-x-${index}`}
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        left: `${guide.value}px`,
                        top: 0,
                        width: "1px",
                        height: `${canvasSize.height}px`,
                        background: "rgba(56, 189, 248, 0.85)",
                        pointerEvents: "none",
                        zIndex: 25,
                      }}
                    />
                  ) : (
                    <div
                      key={`guide-y-${index}`}
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        left: 0,
                        top: `${guide.value}px`,
                        width: `${canvasSize.width}px`,
                        height: "1px",
                        background: "rgba(56, 189, 248, 0.85)",
                        pointerEvents: "none",
                        zIndex: 25,
                      }}
                    />
                  )
                )}
                {orderedCanvasElements.map((element) => {
                  const isSelected = selectedIds.includes(element.id);
                  const isHovered = hoveredElementId === element.id;
                  return (
                    <div
                      key={element.id}
                      style={resolveElementStyle(element, activeBreakpoint, {
                        selected: isSelected,
                        hovered: isHovered,
                        previewMode,
                      })}
                      onMouseDown={(event) => startPointerInteraction(event, element.id, "drag")}
                      onMouseEnter={() => setHoveredElementId(element.id)}
                      onMouseLeave={() => setHoveredElementId((prev) => (prev === element.id ? "" : prev))}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (!previewMode) handleElementSelection(event, element.id);
                      }}
                    >
                      <ElementPreview element={element} />
                      {(isSelected || isHovered) &&
                      !previewMode &&
                      !element.locked &&
                      !isFixedLayoutElementId(element.id)
                        ? [
                            { key: "nw", className: "-left-1.5 -top-1.5 cursor-nwse-resize" },
                            { key: "ne", className: "-right-1.5 -top-1.5 cursor-nesw-resize" },
                            { key: "sw", className: "-left-1.5 -bottom-1.5 cursor-nesw-resize" },
                            { key: "se", className: "-right-1.5 -bottom-1.5 cursor-nwse-resize" },
                          ].map((handle) => (
                            <button
                              key={handle.key}
                              type="button"
                              className={`absolute h-3.5 w-3.5 rounded-full border border-sky-100 bg-sky-500 shadow ${handle.className}`}
                              onMouseDown={(event) => startPointerInteraction(event, element.id, "resize", handle.key)}
                              aria-label={`Resize ${handle.key}`}
                            />
                          ))
                        : null}
                    </div>
                  );
                })}
                {marqueeRect && !previewMode ? (
                  <div
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      left: `${marqueeRect.left}px`,
                      top: `${marqueeRect.top}px`,
                      width: `${marqueeRect.width}px`,
                      height: `${marqueeRect.height}px`,
                      border: "1px dashed rgba(56, 189, 248, 0.95)",
                      backgroundColor: "rgba(56, 189, 248, 0.18)",
                      pointerEvents: "none",
                      zIndex: 30,
                    }}
                  />
                ) : null}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="min-h-0 overflow-auto rounded-md border border-border/60 bg-surface/35 p-2">
            <div className="mb-2 rounded-md border border-border/60 bg-surface/30 p-2">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[11px] uppercase tracking-wide text-muted">Layers ({breakpointConfig.label})</p>
                <span
                  role="button"
                  tabIndex={0}
                  className="cursor-pointer select-none px-1 text-[11px] text-muted transition hover:text-foreground"
                  onClick={() => setLayersCollapsed((prev) => !prev)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setLayersCollapsed((prev) => !prev);
                    }
                  }}
                  aria-label={layersCollapsed ? "Expand layers" : "Collapse layers"}
                >
                  {layersCollapsed ? ">" : "v"}
                </span>
              </div>
              {!layersCollapsed ? (
                !layerRows.length ? (
                  <p className="text-xs text-muted">No elements yet.</p>
                ) : (
                  <div className="grid max-h-64 gap-1 overflow-auto pr-1">
                    {layerRows.map(({ element, index, hidden }) => {
                      const isSelected = selectedIds.includes(element.id);
                      const dropBefore =
                        layerDropTarget?.id === element.id && layerDropTarget?.position === "before";
                      const dropAfter =
                        layerDropTarget?.id === element.id && layerDropTarget?.position === "after";
                      return (
                        <div
                          key={element.id}
                          role="button"
                          tabIndex={0}
                          draggable={!previewMode}
                          onClick={(event) => {
                            if (previewMode) return;
                            handleElementSelection(event, element.id);
                          }}
                          onKeyDown={(event) => {
                            if (previewMode) return;
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              handleElementSelection(event, element.id);
                            }
                          }}
                          onDragStart={(event) => {
                            if (previewMode) return;
                            setLayerDragId(element.id);
                            setLayerDropTarget(null);
                            event.dataTransfer.effectAllowed = "move";
                            event.dataTransfer.setData("text/plain", element.id);
                          }}
                          onDragOver={(event) => {
                            if (previewMode || !layerDragId || layerDragId === element.id) return;
                            event.preventDefault();
                            const bounds = event.currentTarget.getBoundingClientRect();
                            const position = event.clientY < bounds.top + bounds.height / 2 ? "before" : "after";
                            if (
                              layerDropTarget?.id !== element.id ||
                              layerDropTarget?.position !== position
                            ) {
                              setLayerDropTarget({ id: element.id, position });
                            }
                          }}
                          onDrop={(event) => {
                            if (previewMode) return;
                            event.preventDefault();
                            const dragId = layerDragId || event.dataTransfer.getData("text/plain");
                            const position =
                              layerDropTarget?.id === element.id ? layerDropTarget.position : "after";
                            const mappedPosition = position === "before" ? "after" : "before";
                            reorderLayerByDragDrop(dragId, element.id, mappedPosition);
                            setLayerDragId("");
                            setLayerDropTarget(null);
                          }}
                          onDragEnd={() => {
                            setLayerDragId("");
                            setLayerDropTarget(null);
                          }}
                          className={`rounded border px-1.5 py-1 transition ${
                            isSelected ? "border-blue-400/80 bg-blue-900/20" : "border-border/60 bg-surface/20"
                          } ${hidden ? "opacity-70" : ""}`}
                        >
                          {dropBefore ? <div className="mb-1 h-0.5 w-full bg-blue-400/90" /> : null}
                          <div className="flex items-center gap-1">
                            <span className="cursor-grab select-none text-[11px] text-muted" title="Drag to reorder">
                              ::
                            </span>
                            <button
                              type="button"
                              className="btn action-btn action-btn--small h-6 min-w-[38px] px-1 text-[10px]"
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleElementHidden(element.id, !hidden);
                              }}
                            >
                              {hidden ? "Show" : "Hide"}
                            </button>
                            <button
                              type="button"
                              className="btn action-btn action-btn--small h-6 min-w-[38px] px-1 text-[10px]"
                              disabled={isFixedLayoutElementId(element.id)}
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleElementLock(element.id, !Boolean(element.locked));
                              }}
                            >
                              {isFixedLayoutElementId(element.id) ? "Fixed" : element.locked ? "Unlock" : "Lock"}
                            </button>
                            <span className="rounded border border-border/70 px-1 text-[10px] uppercase text-muted">
                              {element.type}
                            </span>
                            <button
                              type="button"
                              className="btn action-btn action-btn--small ml-auto h-6 min-w-[34px] px-1 text-[10px]"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleElementSelection(event, element.id);
                              }}
                            >
                              Sel
                            </button>
                          </div>
                          <input
                            className="form-input mt-1 h-7 text-xs"
                            value={element.displayName || ""}
                            placeholder={getLayerDisplayName(element, index)}
                            onClick={(event) => event.stopPropagation()}
                            onChange={(event) => setElementDisplayName(element.id, event.target.value)}
                          />
                          {dropAfter ? <div className="mt-1 h-0.5 w-full bg-blue-400/90" /> : null}
                        </div>
                      );
                    })}
                  </div>
                )
              ) : null}
            </div>
            <p className="mb-2 text-[11px] uppercase tracking-wide text-muted">Inspector</p>
            {!selectedElement && !isCanvasSelected ? (
              <p className="text-xs text-muted">Select an element or the canvas background.</p>
            ) : isCanvasSelected ? (
              <div className="grid gap-2 pr-1">
                {field("Type", <input className="form-input h-8" value="canvas" readOnly />)}
                {field(
                  "Popup boundary (w / h)",
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="number"
                      min="320"
                      max="2200"
                      className="form-input h-8"
                      value={popupViewport.width}
                      onChange={(event) => {
                        updateCanvasAndPopupSizing({
                          width: event.target.value,
                          height: popupViewport.height,
                        });
                      }}
                    />
                    <input
                      type="number"
                      min="320"
                      max="2200"
                      className="form-input h-8"
                      value={popupViewport.height}
                      onChange={(event) => {
                        updateCanvasAndPopupSizing({
                          width: popupViewport.width,
                          height: event.target.value,
                        });
                      }}
                    />
                  </div>
                )}
                {field(
                  "Canvas size (w / h)",
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="number"
                      min="320"
                      max="2200"
                      className="form-input h-8"
                      value={getCanvasSizeFromDoc(doc, activeBreakpoint).width}
                      onChange={(event) =>
                        updateCanvasAndPopupSizing({
                          width: event.target.value,
                          height: getCanvasSizeFromDoc(doc, activeBreakpoint).height,
                        })
                      }
                    />
                    <input
                      type="number"
                      min="320"
                      max="2200"
                      className="form-input h-8"
                      value={getCanvasSizeFromDoc(doc, activeBreakpoint).height}
                      onChange={(event) =>
                        updateCanvasAndPopupSizing({
                          width: getCanvasSizeFromDoc(doc, activeBreakpoint).width,
                          height: event.target.value,
                        })
                      }
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="grid gap-2 pr-1">
                {field("Type", <input className="form-input h-8" value={selectedElement.type} readOnly />)}
                {selectedLayout &&
                  field(
                    "Position (x / y)",
                    <div className="grid grid-cols-2 gap-1">
                      <input
                        type="number"
                        min="0"
                        className="form-input h-8"
                        disabled={selectedLayoutLocked}
                        value={Math.round(selectedLayout.x || 0)}
                        onChange={(event) =>
                          updateSelectedLayout({ x: clamp(Number(event.target.value) || 0, 0, canvasSize.width) })
                        }
                      />
                      <input
                        type="number"
                        min="0"
                        className="form-input h-8"
                        disabled={selectedLayoutLocked}
                        value={Math.round(selectedLayout.y || 0)}
                        onChange={(event) =>
                          updateSelectedLayout({ y: clamp(Number(event.target.value) || 0, 0, canvasSize.height) })
                        }
                      />
                    </div>
                  )}
                {selectedLayout &&
                  field(
                    "Size (w / h)",
                    <div className="grid grid-cols-2 gap-1">
                      <input
                        type="number"
                        min="48"
                        className="form-input h-8"
                        disabled={selectedLayoutLocked}
                        value={Math.round(selectedLayout.w || 48)}
                        onChange={(event) =>
                          updateSelectedLayout({
                            w: clamp(
                              Number(event.target.value) || 48,
                              48,
                              canvasSize.width
                            ),
                          })
                        }
                      />
                      <input
                        type="number"
                        min="24"
                        className="form-input h-8"
                        disabled={selectedLayoutLocked}
                        value={Math.round(selectedLayout.h || 24)}
                        onChange={(event) =>
                          updateSelectedLayout({
                            h: clamp(
                              Number(event.target.value) || 24,
                              24,
                              canvasSize.height
                            ),
                          })
                        }
                      />
                    </div>
                  )}
                {selectedLayoutLocked ? (
                  <p className="text-[11px] text-muted">Position and size are locked for this element.</p>
                ) : null}
                {(selectedElement.type === "text" ||
                  selectedElement.type === "button" ||
                  selectedElement.type === "container") &&
                  field(
                    "Text",
                    <textarea
                      className="form-input min-h-[72px]"
                      value={selectedElement.props?.text || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.text = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.props?.formField &&
                  field(
                    "Field key",
                    <input className="form-input h-8" value={selectedElement.props.formField.fieldKey || ""} readOnly />
                  )}
                {selectedElement.props?.formField &&
                  field(
                    "Input type",
                    <select
                      className="form-input h-8"
                      value={selectedElement.props.formField.inputType || "text"}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.formField = element.props.formField || {};
                          element.props.formField.inputType = event.target.value;
                        })
                      }
                    >
                      <option value="text">Text</option>
                      <option value="number">Number</option>
                      <option value="select">Select</option>
                      <option value="checkbox">Checkbox</option>
                    </select>
                  )}
                {selectedElement.props?.formField &&
                  selectedElement.props.formField.inputType !== "checkbox" &&
                  field(
                    "Placeholder",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props.formField.placeholder || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.formField = element.props.formField || {};
                          element.props.formField.placeholder = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.props?.formField &&
                  field(
                    "Required",
                    <label className="inline-flex items-center gap-2 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedElement.props.formField.required)}
                        onChange={(event) =>
                          updateSelectedProps((element) => {
                            element.props.formField = element.props.formField || {};
                            element.props.formField.required = event.target.checked;
                          })
                        }
                      />
                      Required field
                    </label>
                  )}
                {selectedElement.props?.formField &&
                  field(
                    "Current value",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props.formField.value ?? ""}
                      readOnly
                    />
                  )}
                {selectedElement.type === "button" &&
                  field(
                    "Link (href)",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.href || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.href = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "image" &&
                  field(
                    "Image src",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.src || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.src = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "image" &&
                  field(
                    "Alt text",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.alt || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.alt = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "image" &&
                  field(
                    "Thumbnail width",
                    <input
                      type="number"
                      min="48"
                      max="180"
                      className="form-input h-8"
                      value={Number(selectedElement.props?.placeholder?.thumbWidth ?? 72)}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.placeholder = element.props.placeholder || {};
                          element.props.placeholder.thumbWidth = clamp(
                            Number(event.target.value) || 72,
                            48,
                            180
                          );
                        })
                      }
                    />
                  )}
                {selectedElement.type === "image" &&
                  field(
                    "Thumbnail text",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.placeholder?.thumbnailText || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.placeholder = element.props.placeholder || {};
                          element.props.placeholder.thumbnailText = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "image" &&
                  field(
                    "Section title",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.placeholder?.title || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.placeholder = element.props.placeholder || {};
                          element.props.placeholder.title = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "image" &&
                  field(
                    "Pill labels",
                    <input
                      className="form-input h-8"
                      value={Array.isArray(selectedElement.props?.placeholder?.tags)
                        ? selectedElement.props.placeholder.tags.join(", ")
                        : ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.placeholder = element.props.placeholder || {};
                          element.props.placeholder.tags = event.target.value
                            .split(",")
                            .map((value) => value.trim())
                            .filter(Boolean);
                        })
                      }
                    />
                  )}
                {selectedElement.type === "image" &&
                  field(
                    "Helper text",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.placeholder?.helperText || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.placeholder = element.props.placeholder || {};
                          element.props.placeholder.helperText = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "image" &&
                  field(
                    "Pill prefix",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.placeholder?.chipPrefix ?? "+"}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.placeholder = element.props.placeholder || {};
                          element.props.placeholder.chipPrefix = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "input" &&
                  field(
                    "Label",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.label || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.label = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "input" &&
                  field(
                    "Placeholder",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.placeholder || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.placeholder = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "input" &&
                  field(
                    "Width (%)",
                    <input
                      type="number"
                      min="20"
                      max="100"
                      className="form-input h-8"
                      value={Number(selectedElement.props?.width ?? 100)}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.width = clamp(Number(event.target.value) || 100, 20, 100);
                        })
                      }
                    />
                  )}
                {selectedElement.type === "input" &&
                  field(
                    "Required",
                    <label className="inline-flex items-center gap-2 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedElement.props?.required)}
                        onChange={(event) =>
                          updateSelectedProps((element) => {
                            element.props.required = event.target.checked;
                          })
                        }
                      />
                      Required field
                    </label>
                  )}
                {selectedElement.type === "input" &&
                  field(
                    "Helper text",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.helperText || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.helperText = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "select" &&
                  field(
                    "Label",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.label || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.label = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "select" &&
                  field(
                    "Placeholder",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.placeholder || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.placeholder = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "select" &&
                  field(
                    "Options (comma)",
                    <input
                      className="form-input h-8"
                      value={Array.isArray(selectedElement.props?.options) ? selectedElement.props.options.join(", ") : ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.options = event.target.value
                            .split(",")
                            .map((value) => value.trim())
                            .filter(Boolean);
                        })
                      }
                    />
                  )}
                {selectedElement.type === "badge" &&
                  field(
                    "Text",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.text || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.text = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "badge" &&
                  field(
                    "Variant",
                    <select
                      className="form-input h-8"
                      value={selectedElement.props?.variant || "info"}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.variant = event.target.value;
                        })
                      }
                    >
                      <option value="info">Info</option>
                      <option value="success">Success</option>
                      <option value="warn">Warn</option>
                      <option value="error">Error</option>
                    </select>
                  )}
                {selectedElement.type === "badge" &&
                  field(
                    "Icon",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.icon || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.icon = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "card" &&
                  field(
                    "Title",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.title || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.title = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "card" &&
                  field(
                    "Card padding",
                    <input
                      type="number"
                      min="0"
                      max="80"
                      className="form-input h-8"
                      value={Number(selectedElement.props?.padding ?? 12)}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.padding = clamp(Number(event.target.value) || 12, 0, 80);
                        })
                      }
                    />
                  )}
                {selectedElement.type === "card" &&
                  field(
                    "Card border",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.border || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.border = event.target.value;
                        })
                      }
                    />
                  )}
                {selectedElement.type === "card" &&
                  field(
                    "Card background",
                    <input
                      className="form-input h-8"
                      value={selectedElement.props?.background || ""}
                      onChange={(event) =>
                        updateSelectedProps((element) => {
                          element.props.background = event.target.value;
                        })
                      }
                    />
                  )}
                {field(
                  "Padding",
                  <input
                    type="number"
                    className="form-input h-8"
                    value={selectedElement.props?.style?.padding ?? 0}
                    onChange={(event) =>
                      updateSelectedProps((element) => {
                        element.props.style = element.props.style || {};
                        element.props.style.padding = Number(event.target.value) || 0;
                      })
                    }
                  />
                )}
                {field(
                  "Background",
                  <input
                    type="text"
                    className="form-input h-8"
                    placeholder="#0f172a"
                    value={selectedElement.props?.style?.backgroundColor || ""}
                    onChange={(event) =>
                      updateSelectedProps((element) => {
                        element.props.style = element.props.style || {};
                        element.props.style.backgroundColor = event.target.value;
                      })
                    }
                  />
                )}
                {field(
                  "Border color",
                  <input
                    type="text"
                    className="form-input h-8"
                    placeholder="#334155"
                    value={selectedElement.props?.style?.borderColor || ""}
                    onChange={(event) =>
                      updateSelectedProps((element) => {
                        element.props.style = element.props.style || {};
                        element.props.style.borderColor = event.target.value;
                      })
                    }
                  />
                )}
                {field(
                  "Border width",
                  <input
                    type="number"
                    className="form-input h-8"
                    value={selectedElement.props?.style?.borderWidth ?? 0}
                    onChange={(event) =>
                      updateSelectedProps((element) => {
                        element.props.style = element.props.style || {};
                        element.props.style.borderWidth = Number(event.target.value) || 0;
                      })
                    }
                  />
                )}
                {field(
                  "Font size",
                  <input
                    type="number"
                    className="form-input h-8"
                    value={selectedElement.props?.style?.fontSize ?? 14}
                    onChange={(event) =>
                      updateSelectedProps((element) => {
                        element.props.style = element.props.style || {};
                        element.props.style.fontSize = Number(event.target.value) || 14;
                      })
                    }
                  />
                )}
                {field(
                  "Text color",
                  <input
                    type="text"
                    className="form-input h-8"
                    placeholder="#f8fafc"
                    value={selectedElement.props?.style?.color || ""}
                    onChange={(event) =>
                      updateSelectedProps((element) => {
                        element.props.style = element.props.style || {};
                        element.props.style.color = event.target.value;
                      })
                    }
                  />
                )}
                <button
                  type="button"
                  className="btn action-btn action-btn--small border border-red-500/60 text-red-300"
                  onClick={() =>
                    removeElements(
                      selectedMovableIds.length ? selectedMovableIds : [selectedElement.id]
                    )
                  }
                >
                  Delete selected
                </button>
              </div>
            )}
          </div>
        </div>
        {showSaveTemplateModal ? (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4">
            <div className="w-full max-w-md rounded-md border border-border/70 bg-surface/95 p-3">
              <p className="mb-2 text-sm font-semibold text-slate-100">Save Template</p>
              <div className="grid gap-2">
                {field(
                  "Template name",
                  <input
                    className="form-input h-8"
                    value={templateName}
                    onChange={(event) => setTemplateName(event.target.value)}
                    placeholder="My popup template"
                  />
                )}
                {field(
                  "Scope",
                  <select
                    className="form-input h-8"
                    value={templateScope}
                    onChange={(event) => setTemplateScope(event.target.value)}
                  >
                    <option value="page">Current page only</option>
                    <option value="global">Global template</option>
                  </select>
                )}
                <div className="mt-1 flex justify-end gap-2">
                  <button type="button" className="btn" onClick={() => setShowSaveTemplateModal(false)}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn auth-submit"
                    disabled={!templateName.trim()}
                    onClick={handleSaveTemplate}
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}
        {showExportModal ? (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4">
            <div className="w-full max-w-3xl rounded-md border border-border/70 bg-surface/95 p-3">
              <p className="mb-2 text-sm font-semibold text-slate-100">Export Layout JSON</p>
              <textarea className="form-input min-h-[300px] w-full font-mono text-[11px]" value={exportText} readOnly />
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  className="btn action-btn action-btn--small"
                  onClick={() => copyToSystemClipboard(exportText)}
                >
                  Copy
                </button>
                <button type="button" className="btn action-btn action-btn--small" onClick={handleDownloadExport}>
                  Download
                </button>
                <button type="button" className="btn" onClick={() => setShowExportModal(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        ) : null}
        {showCanvasPreview ? (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
            <div className="flex h-full max-h-[86vh] w-full max-w-6xl flex-col overflow-hidden rounded-md border border-border/70 bg-surface/95">
              <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-100">Canvas Preview</p>
                  <p className="text-xs text-muted">
                    {breakpointConfig.label} · {canvasSize.width} x {canvasSize.height}
                  </p>
                </div>
                <button type="button" className="btn" onClick={() => setShowCanvasPreview(false)}>
                  Close
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-auto p-3">
                <div className="grid min-h-full min-w-full place-items-center">
                  <div
                    className="relative bg-slate-950/55"
                    style={{
                      width: `${canvasSize.width}px`,
                      height: `${canvasSize.height}px`,
                    }}
                  >
                    <div
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        left: `${popupBoundaryOffset.x}px`,
                        top: `${popupBoundaryOffset.y}px`,
                        width: `${canvasSize.width}px`,
                        height: `${canvasSize.height}px`,
                        pointerEvents: "none",
                        zIndex: 10,
                        backgroundImage: showGridOverlay
                          ? "linear-gradient(to right, rgba(148,163,184,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.16) 1px, transparent 1px)"
                          : undefined,
                        backgroundSize: showGridOverlay ? `${gridStepPx}px ${gridStepPx}px` : undefined,
                        backgroundPosition: "0 0",
                      }}
                    />
                    <div
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        left: `${popupBoundaryOffset.x}px`,
                        top: `${popupBoundaryOffset.y}px`,
                        width: `${canvasSize.width}px`,
                        height: `${canvasSize.height}px`,
                        border: "2px dashed rgba(56, 189, 248, 0.95)",
                        borderRadius: "10px",
                        boxShadow: "0 0 0 1px rgba(15, 23, 42, 0.9), inset 0 0 0 1px rgba(15, 23, 42, 0.9)",
                        pointerEvents: "none",
                        zIndex: 20,
                      }}
                    />
                    {orderedCanvasElements.map((element) => (
                      <div
                        key={`preview-${element.id}`}
                        style={resolveElementStyle(element, activeBreakpoint, {
                          selected: false,
                          hovered: false,
                          previewMode: true,
                        })}
                      >
                        <ElementPreview element={element} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
        {showImportModal ? (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4">
            <div className="w-full max-w-3xl rounded-md border border-border/70 bg-surface/95 p-3">
              <p className="mb-2 text-sm font-semibold text-slate-100">Import Layout JSON</p>
              <div className="mb-2 flex items-center gap-2">
                <input type="file" accept=".json,application/json" onChange={handleImportFile} />
              </div>
              <textarea
                className="form-input min-h-[300px] w-full font-mono text-[11px]"
                value={importText}
                onChange={(event) => setImportText(event.target.value)}
                placeholder="Paste layout JSON here"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button type="button" className="btn" onClick={() => setShowImportModal(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn auth-submit"
                  disabled={!importText.trim()}
                  onClick={handleImportApply}
                >
                  Apply import
                </button>
              </div>
            </div>
          </div>
        ) : null}
        {showResetConfirmModal ? (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4">
            <div className="w-full max-w-md rounded-md border border-border/70 bg-surface/95 p-3">
              <p className="text-sm font-semibold text-slate-100">Reset layout?</p>
              <p className="mt-1 text-xs text-muted">
                This restores the editor from the source layout for this page and clears current unsaved edits.
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <button type="button" className="btn" onClick={() => setShowResetConfirmModal(false)}>
                  Cancel
                </button>
                <button type="button" className="btn auth-submit" onClick={handleResetLayout}>
                  Reset
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </AppModal>
  );
}

