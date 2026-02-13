const BREAKPOINTS = ["desktop", "tablet", "mobile"];
const ELEMENT_Z_INDEX_STEP = 10;

const BREAKPOINT_DEFAULTS = {
  desktop: { width: 980, height: 760 },
  tablet: { width: 768, height: 900 },
  mobile: { width: 390, height: 844 },
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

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

const toNumber = (value, fallback = 0) => {
  const next = Number(value);
  return Number.isFinite(next) ? next : fallback;
};

const getCanvasSize = (config, breakpoint, canvasW, canvasH, minW, minH) => {
  const configured = config?.canvas?.[breakpoint] || {};
  const defaultSize = BREAKPOINT_DEFAULTS[breakpoint] || BREAKPOINT_DEFAULTS.desktop;
  const width = clamp(
    toNumber(configured.width, toNumber(canvasW, defaultSize.width)),
    minW,
    2200
  );
  const height = clamp(
    toNumber(configured.height, toNumber(canvasH, defaultSize.height)),
    minH,
    2200
  );
  return { width, height };
};

const sanitizeBox = (box, canvas, minW, minH) => {
  const raw = {
    x: toNumber(box?.x, 0),
    y: toNumber(box?.y, 0),
    w: toNumber(box?.w, minW),
    h: toNumber(box?.h, minH),
  };
  const sanitized = {
    x: clamp(raw.x, 0, canvas.width),
    y: clamp(raw.y, 0, canvas.height),
    w: clamp(raw.w, minW, canvas.width),
    h: clamp(raw.h, minH, canvas.height),
  };
  sanitized.x = clamp(sanitized.x, 0, Math.max(0, canvas.width - sanitized.w));
  sanitized.y = clamp(sanitized.y, 0, Math.max(0, canvas.height - sanitized.h));
  const changed =
    sanitized.x !== raw.x ||
    sanitized.y !== raw.y ||
    sanitized.w !== raw.w ||
    sanitized.h !== raw.h;
  return { sanitized, changed };
};

export const sanitizeLayoutConfig = (
  config,
  { canvasW, canvasH, minW = 24, minH = 24 } = {}
) => {
  const source = config && typeof config === "object" ? deepClone(config) : {};
  const elements = Array.isArray(source.elements) ? source.elements : [];
  const hasLayoutArrays =
    !elements.length &&
    source.layout &&
    typeof source.layout === "object" &&
    BREAKPOINTS.some((breakpoint) => Array.isArray(source.layout[breakpoint]));

  if (hasLayoutArrays) {
    const next = { ...source, layout: { ...source.layout } };
    let droppedCount = 0;
    let clampedCount = 0;
    let filledBreakpoints = 0;
    let normalizedMetaCount = 0;

    BREAKPOINTS.forEach((breakpoint) => {
      const list = Array.isArray(next.layout[breakpoint]) ? next.layout[breakpoint] : [];
      next.layout[breakpoint] = [];
      const canvas = getCanvasSize(next, breakpoint, canvasW, canvasH, minW, minH);
      list.forEach((item) => {
        const id = typeof item?.id === "string" && item.id.trim() ? item.id.trim() : "";
        const type = typeof item?.type === "string" && item.type.trim() ? item.type.trim() : "";
        if (!id || !type) {
          droppedCount += 1;
          return;
        }
        const candidateZIndex = Number(item?.zIndex);
        const normalizedItem = {
          ...item,
          id,
          type,
          locked: Boolean(item?.locked),
          zIndex: Number.isFinite(candidateZIndex)
            ? candidateZIndex
            : (next.layout[breakpoint].length + 1) * ELEMENT_Z_INDEX_STEP,
        };
        if (!Number.isFinite(candidateZIndex) || item?.locked === undefined) {
          normalizedMetaCount += 1;
        }
        const box = sanitizeBox(normalizedItem, canvas, minW, minH);
        if (box.changed) clampedCount += 1;
        next.layout[breakpoint].push({ ...normalizedItem, ...box.sanitized });
      });
    });

    const desktopList = next.layout.desktop || [];
    const tabletList = next.layout.tablet || [];
    const mobileList = next.layout.mobile || [];

    const ensureFallbackArray = (target, fallbackPrimary, fallbackSecondary) => {
      const present = new Set((target || []).map((item) => item.id));
      const addFrom = (sourceList) => {
        (sourceList || []).forEach((item) => {
          if (!item?.id || present.has(item.id)) return;
          present.add(item.id);
          target.push(deepClone(item));
          filledBreakpoints += 1;
        });
      };
      addFrom(fallbackPrimary);
      addFrom(fallbackSecondary);
    };

    ensureFallbackArray(tabletList, desktopList, null);
    ensureFallbackArray(mobileList, tabletList, desktopList);
    next.layout.desktop = desktopList;
    next.layout.tablet = tabletList;
    next.layout.mobile = mobileList;

    return {
      config: next,
      changed: droppedCount > 0 || clampedCount > 0 || filledBreakpoints > 0 || normalizedMetaCount > 0,
      changes: { droppedCount, clampedCount, filledBreakpoints, normalizedMetaCount },
    };
  }

  const next = {
    ...source,
    elements: [],
  };
  let droppedCount = 0;
  let clampedCount = 0;
  let filledBreakpoints = 0;
  let normalizedMetaCount = 0;

  elements.forEach((element) => {
    const id = typeof element?.id === "string" && element.id.trim() ? element.id.trim() : "";
    const type = typeof element?.type === "string" && element.type.trim() ? element.type.trim() : "";
    if (!id || !type) {
      droppedCount += 1;
      return;
    }

    const originalLayouts = element.layout && typeof element.layout === "object" ? element.layout : {};
    const sanitizedLayouts = {};

    const fallbackDesktop = originalLayouts.desktop || originalLayouts.tablet || originalLayouts.mobile || {};
    const desktopCanvas = getCanvasSize(next, "desktop", canvasW, canvasH, minW, minH);
    const desktopBox = sanitizeBox(fallbackDesktop, desktopCanvas, minW, minH);
    if (!originalLayouts.desktop) {
      filledBreakpoints += 1;
    }
    if (desktopBox.changed) {
      clampedCount += 1;
    }
    sanitizedLayouts.desktop = desktopBox.sanitized;

    const fallbackTablet = originalLayouts.tablet || originalLayouts.desktop || sanitizedLayouts.desktop;
    const tabletCanvas = getCanvasSize(next, "tablet", canvasW, canvasH, minW, minH);
    const tabletBox = sanitizeBox(fallbackTablet, tabletCanvas, minW, minH);
    if (!originalLayouts.tablet) {
      filledBreakpoints += 1;
    }
    if (tabletBox.changed) {
      clampedCount += 1;
    }
    sanitizedLayouts.tablet = tabletBox.sanitized;

    const fallbackMobile =
      originalLayouts.mobile || originalLayouts.tablet || originalLayouts.desktop || sanitizedLayouts.tablet;
    const mobileCanvas = getCanvasSize(next, "mobile", canvasW, canvasH, minW, minH);
    const mobileBox = sanitizeBox(fallbackMobile, mobileCanvas, minW, minH);
    if (!originalLayouts.mobile) {
      filledBreakpoints += 1;
    }
    if (mobileBox.changed) {
      clampedCount += 1;
    }
    sanitizedLayouts.mobile = mobileBox.sanitized;

    const candidateZIndex = Number(element?.zIndex);
    const normalizedElement = {
      ...element,
      id,
      type,
      locked: Boolean(element?.locked),
      zIndex: Number.isFinite(candidateZIndex)
        ? candidateZIndex
        : (next.elements.length + 1) * ELEMENT_Z_INDEX_STEP,
      layout: sanitizedLayouts,
    };
    if (!Number.isFinite(candidateZIndex) || element?.locked === undefined) {
      normalizedMetaCount += 1;
    }
    next.elements.push(normalizedElement);
  });

  next.elements.sort(
    (left, right) =>
      (Number(left?.zIndex) || 0) - (Number(right?.zIndex) || 0)
  );
  next.elements.forEach((element, index) => {
    const nextZIndex = (index + 1) * ELEMENT_Z_INDEX_STEP;
    if ((Number(element?.zIndex) || 0) !== nextZIndex) {
      normalizedMetaCount += 1;
    }
    element.zIndex = nextZIndex;
  });

  const changed =
    droppedCount > 0 ||
    clampedCount > 0 ||
    filledBreakpoints > 0 ||
    normalizedMetaCount > 0 ||
    next.elements.length !== elements.length;

  return {
    config: next,
    changed,
    changes: {
      droppedCount,
      clampedCount,
      filledBreakpoints,
      normalizedMetaCount,
    },
  };
};
