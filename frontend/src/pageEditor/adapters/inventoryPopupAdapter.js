import { getLayout as getSavedLayout } from "../../services/layoutSettingsService";

const BREAKPOINT_IDS = ["desktop", "tablet", "mobile"];
const INVENTORY_CHROME_ELEMENT_IDS = new Set([
  "inventory-popup-title",
  "inventory-popup-close-button",
  "inventory-popup-submit-button",
  "inventory-popup-header-divider",
  "inventory-popup-footer-divider",
]);

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const POPUP_ACTION_EDGE_PX = 16;
const POPUP_ACTION_BOTTOM_PX = POPUP_ACTION_EDGE_PX;
const POPUP_ACTION_RIGHT_PX = POPUP_ACTION_EDGE_PX;
const POPUP_ACTION_HEIGHT_PX = 34;
const POPUP_ACTION_GAP_PX = 9;

const resolveApplyBreakpoint = (layoutConfig, elements) => {
  const requested =
    typeof layoutConfig?.activeBreakpoint === "string" &&
    BREAKPOINT_IDS.includes(layoutConfig.activeBreakpoint)
      ? layoutConfig.activeBreakpoint
      : "desktop";
  const hasRequested = elements.some((element) => element?.layout?.[requested]);
  if (hasRequested) {
    return requested;
  }
  const fallback = BREAKPOINT_IDS.find((breakpoint) =>
    elements.some((element) => element?.layout?.[breakpoint])
  );
  if (import.meta.env?.DEV && fallback && fallback !== requested) {
    console.warn("[InventoryPopupAdapter] missing requested breakpoint layout, using fallback", {
      requested,
      fallback,
    });
  }
  return fallback || requested;
};

const getCanvasMetricsForBreakpoint = (layoutConfig, state, breakpoint) => {
  const canvasConfig = layoutConfig?.canvas && typeof layoutConfig.canvas === "object" ? layoutConfig.canvas : {};
  const targetCanvas = canvasConfig[breakpoint] || canvasConfig.desktop || {};
  const rawWidth = Number(targetCanvas.width);
  const rawHeight = Number(targetCanvas.height);
  const fallbackWidth =
    Number(state?.popupCanvasOverride?.width) || Number(state?.popupEditorViewport?.width) || 1200;
  const fallbackHeight =
    Number(state?.popupCanvasOverride?.height) || Number(state?.popupEditorViewport?.height) || 760;
  const width = Number.isFinite(rawWidth) && rawWidth > 0 ? rawWidth : fallbackWidth;
  const height = Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : fallbackHeight;
  return {
    canvasWidth: clamp(Math.round(width), 360, 2200),
    canvasHeight: clamp(Math.round(height), 360, 2200),
  };
};

const extractInventoryFieldEntries = ({ elements, knownFields, targetBreakpoint, contentBounds }) =>
  elements
    .map((element) => {
      const match = typeof element?.id === "string" ? element.id.match(/^inventory-popup-(.+)$/) : null;
      const fieldKey = element?.props?.formField?.fieldKey || match?.[1] || "";
      if (!knownFields.has(fieldKey)) return null;

      const requestedLayout = element?.layout?.[targetBreakpoint];
      const fallbackLayout =
        element?.layout?.desktop || element?.layout?.tablet || element?.layout?.mobile || {};
      const layout = requestedLayout || fallbackLayout;
      const usedBreakpoint = requestedLayout
        ? targetBreakpoint
        : element?.layout?.desktop
        ? "desktop"
        : element?.layout?.tablet
        ? "tablet"
        : element?.layout?.mobile
        ? "mobile"
        : "unknown";

      const minY = Number(contentBounds?.minY);
      const maxY = Number(contentBounds?.maxY);
      const rawX = Number(layout?.x) || 0;
      const rawY = Number(layout?.y) || 0;
      const rawW = Number(layout?.w) || 0;
      const rawH = Number(layout?.h) || 0;
      const safeW = Math.max(1, rawW);
      const safeH = Math.max(1, rawH);
      let boundedY = rawY;
      if (Number.isFinite(minY)) {
        boundedY = Math.max(minY, boundedY);
      }
      if (Number.isFinite(maxY)) {
        const lower = Number.isFinite(minY) ? minY : 0;
        const upper = Math.max(lower, maxY - safeH);
        boundedY = Math.min(upper, boundedY);
      }

      const yOrigin = Number.isFinite(minY) ? minY : 0;
      const normalizedY = Math.max(0, boundedY - yOrigin);

      return {
        id: element?.id || fieldKey,
        fieldKey,
        x: rawX,
        y: normalizedY,
        w: safeW,
        h: safeH,
        usedBreakpoint,
        style: element?.props?.style && typeof element.props.style === "object" ? element.props.style : {},
        formField:
          element?.props?.formField && typeof element.props.formField === "object"
            ? element.props.formField
            : {},
      };
    })
    .filter(Boolean);

const translateCanvasToPopupGrid = (entries, popupMetrics, gridConfig) => {
  const sortedEntries = [...entries].sort((a, b) => (a.y === b.y ? a.x - b.x : a.y - b.y));
  const availableWidth = Math.max(
    240,
    popupMetrics.canvasWidth -
      Math.max(0, Number(gridConfig.padding) || 0) * 2 -
      gridConfig.gap * Math.max(0, gridConfig.columns - 1)
  );
  const columnTrack = Math.max(96, Math.floor(availableWidth / gridConfig.columns));
  const columnStep = Math.max(1, columnTrack + gridConfig.gap);
  const rowBase = Math.max(48, gridConfig.rowBase || 72);
  const rowStep = Math.max(24, rowBase + gridConfig.rowGap);
  const contentHeight = Number(gridConfig.contentHeight);
  const safeContentHeight = Number.isFinite(contentHeight) && contentHeight > 0 ? Math.max(rowBase, contentHeight) : null;
  const maxRowsByContent = safeContentHeight
    ? Math.max(1, Math.floor((safeContentHeight + gridConfig.rowGap) / rowStep))
    : null;
  const translatedByField = {};

  sortedEntries.forEach((entry) => {
    const initialColumnStart = Math.max(
      1,
      Math.min(gridConfig.columns, Math.floor(entry.x / columnStep) + 1)
    );
    const maxSpan = Math.max(1, gridConfig.columns - initialColumnStart + 1);
    const columnSpan = Math.max(1, Math.min(maxSpan, Math.ceil((entry.w || columnTrack) / columnTrack)));
    let rowStart = Math.max(1, Math.floor(entry.y / rowStep) + 1);
    let rowSpan = Math.max(1, Math.ceil((entry.h || rowBase) / rowStep));
    if (maxRowsByContent) {
      rowSpan = Math.min(rowSpan, maxRowsByContent);
      const maxRowStart = Math.max(1, maxRowsByContent - rowSpan + 1);
      rowStart = Math.min(rowStart, maxRowStart);
    }
    const rawOffsetX = Math.round(entry.x - (initialColumnStart - 1) * columnStep);
    const rawOffsetY = Math.round(entry.y - (rowStart - 1) * rowStep);
    let clampedOffsetY = Math.max(0, Math.min(rowStep - 1, rawOffsetY));
    if (safeContentHeight) {
      const usedHeightBeforeOffset = (rowStart - 1) * rowStep + rowSpan * rowStep - gridConfig.rowGap;
      const remaining = safeContentHeight - usedHeightBeforeOffset;
      clampedOffsetY = Math.max(0, Math.min(clampedOffsetY, Math.floor(remaining)));
    }

    translatedByField[entry.fieldKey] = {
      placement: {
        columnStart: initialColumnStart,
        columnSpan,
        rowStart,
        rowSpan,
        offsetX: Math.max(0, Math.min(columnStep - 1, rawOffsetX)),
        offsetY: clampedOffsetY,
      },
      size: {
        width: Math.max(80, Math.round(entry.w || 0)),
        height: Math.max(34, Math.round(entry.h || 0)),
      },
      style: entry.style,
      formField: entry.formField,
    };
  });

  return {
    orderedKeys: [...new Set(sortedEntries.map((entry) => entry.fieldKey))],
    translatedByField,
  };
};

const validateTranslatedLayout = ({ entries, popupMetrics, translated, targetBreakpoint }) => {
  if (!import.meta.env?.DEV) return [];
  const issues = [];

  entries.forEach((entry) => {
    if (entry.usedBreakpoint !== targetBreakpoint) {
      issues.push({
        type: "breakpoint-mismatch",
        id: entry.id,
        fieldKey: entry.fieldKey,
        requested: targetBreakpoint,
        used: entry.usedBreakpoint,
      });
    }
    if (entry.x < 0 || entry.y < 0 || entry.w <= 0 || entry.h <= 0) {
      issues.push({
        type: "negative-or-zero",
        id: entry.id,
        fieldKey: entry.fieldKey,
        x: entry.x,
        y: entry.y,
        w: entry.w,
        h: entry.h,
      });
    }
    if (entry.x + entry.w > popupMetrics.canvasWidth || entry.y + entry.h > popupMetrics.canvasHeight) {
      issues.push({
        type: "out-of-bounds",
        id: entry.id,
        fieldKey: entry.fieldKey,
        x: entry.x,
        y: entry.y,
        w: entry.w,
        h: entry.h,
        canvasWidth: popupMetrics.canvasWidth,
        canvasHeight: popupMetrics.canvasHeight,
      });
    }
  });

  const bounds = entries.map((entry) => ({
    id: entry.id,
    fieldKey: entry.fieldKey,
    x1: entry.x,
    y1: entry.y,
    x2: entry.x + entry.w,
    y2: entry.y + entry.h,
  }));
  for (let index = 0; index < bounds.length; index += 1) {
    for (let compareIndex = index + 1; compareIndex < bounds.length; compareIndex += 1) {
      const a = bounds[index];
      const b = bounds[compareIndex];
      const overlaps = a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
      if (overlaps) {
        issues.push({
          type: "overlap-warning",
          pair: [a.id, b.id],
        });
      }
    }
  }

  if (issues.length) {
    console.warn("[InventoryPopupAdapter] layout translation validation", {
      breakpoint: targetBreakpoint,
      issues,
      translated,
    });
  }
  return issues;
};

export function buildInventoryPopupEditorAdapter({
  getState,
  setPopupCanvasOverride,
  setPopupChromeConfig,
  setFieldOrder,
  setHiddenFields,
  setFieldSizes,
  setFieldPlacement,
  setFieldEditorConfig,
  setGridMode,
  setGridColumns,
  setGridGap,
  setGridRowGap,
  setGridAutoFlow,
  setGridAlignItems,
  setGridJustifyItems,
  normalizeFieldOrder,
  normalizeGridNumber,
  constants,
}) {
  const {
    INVENTORY_FORM_FIELD_ORDER,
    INVENTORY_ADVANCED_FIELD_KEYS,
    INVENTORY_IMAGE_OPTIONS,
    INVENTORY_FORM_FIELD_LABELS,
    INVENTORY_POPUP_FIELD_PROPS,
    INVENTORY_GRID_COLUMNS_DEFAULT,
    INVENTORY_GRID_GAP_DEFAULT,
    PAGE_ID,
  } = constants;
  let lastApplyBreakpoint = "desktop";
  let lastTranslateWarningCount = 0;
  let lastUnsupportedCount = 0;

  const getPageMeta = () => ({ pageId: PAGE_ID, sourcePageId: PAGE_ID });

  const getSourceLayout = () => {
    const state = getState();
    const {
      categories,
      fieldOrder,
      fieldSizes,
      formState,
      gridColumns,
      gridGap,
      gridMode,
      hiddenFields,
      popupEditorViewport,
      popupCanvasOverride,
      popupChromeConfig,
      showAdvancedFields,
    } = state;
    const visibleFieldKeys = normalizeFieldOrder(fieldOrder).filter((fieldKey) => {
      if (hiddenFields[fieldKey]) return false;
      if (!showAdvancedFields && INVENTORY_ADVANCED_FIELD_KEYS.has(fieldKey)) return false;
      return true;
    });

    const buildLayout = (index, columns, canvasWidth, gap, width, height) => {
      const safeColumns = Math.max(1, columns);
      const safeGap = Math.max(6, Math.round(gap));
      const slotWidth = Math.max(140, Math.floor((canvasWidth - safeGap * (safeColumns + 1)) / safeColumns));
      const itemWidth = Math.min(slotWidth, Math.max(120, Math.round(width)));
      const itemHeight = Math.max(44, Math.round(height));
      const col = index % safeColumns;
      const row = Math.floor(index / safeColumns);
      const x = safeGap + col * (slotWidth + safeGap);
      const y = safeGap + row * (itemHeight + safeGap);

      return {
        x: Math.max(0, Math.min(canvasWidth - itemWidth, x)),
        y: Math.max(0, y),
        w: itemWidth,
        h: itemHeight,
      };
    };

    const desktopColumns = gridMode === "fixed" ? Math.max(1, Math.min(4, Number(gridColumns) || 3)) : 3;
    const popupCanvasWidth = Math.max(
      420,
      Math.min(2200, Number(popupCanvasOverride?.width) || Number(popupEditorViewport.width) || 720)
    );
    const popupCanvasHeight = Math.max(
      420,
      Math.min(2200, Number(popupCanvasOverride?.height) || Number(popupEditorViewport.height) || 760)
    );
    const tabletCanvasWidth = Math.max(360, Math.round(popupCanvasWidth * 0.82));
    const tabletCanvasHeight = Math.max(360, Math.round(popupCanvasHeight * 0.92));
    const mobileCanvasWidth = Math.max(320, Math.round(popupCanvasWidth * 0.6));
    const mobileCanvasHeight = Math.max(360, Math.round(popupCanvasHeight * 0.88));
    const baseGap = Math.max(8, Math.min(24, Number(gridGap) || 10));
    const imageCount = INVENTORY_IMAGE_OPTIONS.reduce((count, option) => {
      return String(formState[option.key] || "").trim() ? count + 1 : count;
    }, 0);
    const selectedCategory = categories.find((category) => category._id === (formState.categoryId || ""));
    const getFieldValue = (fieldKey) => {
      switch (fieldKey) {
        case "images":
          return imageCount > 0 ? `${imageCount} image${imageCount === 1 ? "" : "s"}` : "";
        case "quantity":
          return formState.quantityOnHand;
        case "reorder":
          return formState.reorderLevel;
        case "palletsOnHand":
          return formState.palletsOnHand;
        case "category":
          return formState.categoryLabel || selectedCategory?.name || formState.category || "";
        case "marketplaceEnabled":
          return Boolean(formState.marketplaceEnabled);
        case "isRemnant":
          return Boolean(formState.isRemnant);
        default:
          return formState[fieldKey] ?? "";
      }
    };

    const mappedElements = visibleFieldKeys.map((fieldKey, index) => {
      const isImageField = fieldKey === "images";
      const size = fieldSizes[fieldKey] || {};
      const baseWidth = Number(size.width) || (isImageField ? 300 : 250);
      const baseHeight = Number(size.height) || (isImageField ? 180 : 80);
      const label = INVENTORY_FORM_FIELD_LABELS[fieldKey] || fieldKey;
      const type = isImageField ? "image" : "container";
      const fieldMeta = INVENTORY_POPUP_FIELD_PROPS[fieldKey] || {
        inputType: "text",
        placeholder: label,
        required: false,
      };

      return {
        id: `inventory-popup-${fieldKey}`,
        type,
        props: isImageField
          ? {
              src: "",
              alt: label,
              style: { borderRadius: 8, borderColor: "#334155", borderWidth: 1, padding: 8 },
            }
          : {
              text: label,
              formField: {
                fieldKey,
                label,
                inputType: fieldMeta.inputType,
                placeholder: fieldMeta.placeholder,
                required: Boolean(fieldMeta.required),
                value: getFieldValue(fieldKey),
              },
              style: {
                padding: 10,
                backgroundColor: "#0f172a",
                borderColor: "#334155",
                borderWidth: 1,
                borderRadius: 8,
                fontSize: 13,
                color: "#e2e8f0",
              },
            },
        layout: {
          desktop: buildLayout(index, desktopColumns, popupCanvasWidth, baseGap, baseWidth, baseHeight),
          tablet: buildLayout(
            index,
            Math.max(1, Math.min(2, desktopColumns)),
            tabletCanvasWidth,
            baseGap,
            baseWidth * 0.85,
            baseHeight * 0.9
          ),
          mobile: buildLayout(
            index,
            1,
            mobileCanvasWidth,
            Math.max(6, baseGap - 2),
            baseWidth * 0.72,
            baseHeight * 0.85
          ),
        },
      };
    });

    const buildChromeLayout = (variant, canvasWidth, canvasHeight) => {
      const safeCanvasWidth = Math.max(140, Math.round(canvasWidth));
      const safeCanvasHeight = Math.max(140, Math.round(canvasHeight));
      const readLayout = (layout) => {
        const x = Number(layout?.x);
        const y = Number(layout?.y);
        const w = Number(layout?.w);
        const h = Number(layout?.h);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h)) {
          return null;
        }
        const safeW = Math.max(1, Math.round(w));
        const safeH = Math.max(1, Math.round(h));
        return {
          x: clamp(Math.round(x), 0, Math.max(0, safeCanvasWidth - safeW)),
          y: clamp(Math.round(y), 0, Math.max(0, safeCanvasHeight - safeH)),
          w: safeW,
          h: safeH,
        };
      };
      if (variant === "title") {
        const width = clamp(Math.round(canvasWidth * 0.44), 210, Math.max(210, canvasWidth - 150));
        const height = 44;
        const fallback = {
          x: 16,
          y: 10,
          w: Math.min(width, Math.max(140, canvasWidth - 24)),
          h: height,
        };
        return readLayout(popupChromeConfig?.title?.layout) || fallback;
      }
      if (variant === "close") {
        const width = 96;
        const height = 36;
        const measured = readLayout(popupChromeConfig?.closeButton?.layout);
        const finalWidth = Math.max(24, measured?.w || width);
        const finalHeight = Math.max(24, measured?.h || height);
        const fallback = {
          x: Math.max(8, safeCanvasWidth - finalWidth - POPUP_ACTION_RIGHT_PX),
          y: POPUP_ACTION_EDGE_PX,
          w: finalWidth,
          h: finalHeight,
        };
        return fallback;
      }
      if (variant === "header-divider") {
        const fallback = {
          x: 0,
          y: 58,
          w: Math.max(140, canvasWidth),
          h: 1,
        };
        const measured = readLayout(popupChromeConfig?.headerDivider?.layout);
        if (measured) {
          return {
            ...measured,
            h: Math.max(1, Math.min(2, measured.h)),
          };
        }
        return fallback;
      }
      if (variant === "footer-divider") {
        const measuredFooter = readLayout(popupChromeConfig?.footerDivider?.layout);
        if (measuredFooter) {
          return {
            ...measuredFooter,
            h: Math.max(1, Math.min(2, measuredFooter.h)),
          };
        }
        const measuredSubmit = readLayout(popupChromeConfig?.submitButton?.layout);
        const dividerHeight = Math.max(1, Math.min(2, measuredFooter?.h || 1));
        const submitHeight = Math.max(28, measuredSubmit?.h || POPUP_ACTION_HEIGHT_PX);
        return {
          x: 0,
          y: Math.max(
            64,
            safeCanvasHeight - POPUP_ACTION_BOTTOM_PX - submitHeight - POPUP_ACTION_GAP_PX - dividerHeight
          ),
          w: Math.max(140, canvasWidth),
          h: dividerHeight,
        };
      }
      const width = clamp(Math.round(canvasWidth * 0.28), 160, 260);
      const measuredSubmit = readLayout(popupChromeConfig?.submitButton?.layout);
      const height = Math.max(28, measuredSubmit?.h || POPUP_ACTION_HEIGHT_PX);
      const finalWidth = Math.max(110, measuredSubmit?.w || width);
      return {
        x: Math.max(8, canvasWidth - finalWidth - POPUP_ACTION_RIGHT_PX),
        y: Math.max(8, canvasHeight - height - POPUP_ACTION_BOTTOM_PX),
        w: Math.min(finalWidth, Math.max(130, canvasWidth - 20)),
        h: height,
      };
    };

    const chromeElements = [
      {
        id: "inventory-popup-title",
        type: "text",
        fitExclude: true,
        displayName: "Popup title",
        props: {
          fitExclude: true,
          text: "Edit inventory item",
          style: {
            padding: 6,
            fontSize: 22,
            color: "#f8fafc",
            backgroundColor: "transparent",
            borderWidth: 0,
          },
        },
      },
      {
        id: "inventory-popup-close-button",
        type: "button",
        fitExclude: true,
        displayName: "Close button",
        props: {
          fitExclude: true,
          text: "X",
          style: {
            fontSize: 12,
            color: "#e2e8f0",
            backgroundColor: "#1e293b",
            borderRadius: 8,
            padding: 8,
          },
        },
      },
      {
        id: "inventory-popup-submit-button",
        variant: "submit",
        type: "button",
        fitExclude: true,
        displayName: "Update button",
        props: {
          fitExclude: true,
          text: "Update",
          style: {
            fontSize: 14,
            color: "#ffffff",
            backgroundColor: "#2563eb",
            borderRadius: 8,
            padding: 10,
          },
        },
      },
      {
        id: "inventory-popup-header-divider",
        variant: "header-divider",
        type: "divider",
        fitExclude: true,
        displayName: "Header divider",
        props: {
          fitExclude: true,
          style: {
            borderColor: "#334155",
            borderWidth: 1,
          },
        },
      },
      {
        id: "inventory-popup-footer-divider",
        variant: "footer-divider",
        type: "divider",
        fitExclude: true,
        displayName: "Footer divider",
        props: {
          fitExclude: true,
          style: {
            borderColor: "#334155",
            borderWidth: 1,
          },
        },
      },
    ].map((element) => ({
      ...element,
      layout: {
        desktop: buildChromeLayout(
          element.variant || (element.id.includes("title") ? "title" : element.id.includes("close") ? "close" : "submit"),
          popupCanvasWidth,
          popupCanvasHeight
        ),
        tablet: buildChromeLayout(
          element.variant || (element.id.includes("title") ? "title" : element.id.includes("close") ? "close" : "submit"),
          tabletCanvasWidth,
          tabletCanvasHeight
        ),
        mobile: buildChromeLayout(
          element.variant || (element.id.includes("title") ? "title" : element.id.includes("close") ? "close" : "submit"),
          mobileCanvasWidth,
          mobileCanvasHeight
        ),
      },
    }));

    return {
      version: 2,
      gridSize: Math.max(4, Math.min(24, Math.round(baseGap / 2) * 2)),
      showGrid: true,
      columns: desktopColumns,
      canvas: {
        desktop: { width: popupCanvasWidth, height: popupCanvasHeight },
        tablet: { width: tabletCanvasWidth, height: tabletCanvasHeight },
        mobile: { width: mobileCanvasWidth, height: mobileCanvasHeight },
      },
      elements: [...mappedElements, ...chromeElements],
    };
  };

  const applyLayout = (layoutConfig, options = {}) => {
    const syncHiddenFields = options.syncHiddenFields !== false;
    if (!layoutConfig || typeof layoutConfig !== "object") return;
    const elements = Array.isArray(layoutConfig.elements) ? layoutConfig.elements : [];
    const state = getState();
    const requestedBreakpoint =
      typeof layoutConfig?.activeBreakpoint === "string" && BREAKPOINT_IDS.includes(layoutConfig.activeBreakpoint)
        ? layoutConfig.activeBreakpoint
        : "desktop";
    const targetBreakpoint = elements.length
      ? resolveApplyBreakpoint(layoutConfig, elements)
      : requestedBreakpoint;
    lastApplyBreakpoint = targetBreakpoint;
    const popupMetrics = getCanvasMetricsForBreakpoint(layoutConfig, state, targetBreakpoint);
    setPopupCanvasOverride({ width: popupMetrics.canvasWidth, height: popupMetrics.canvasHeight });
    const findElementLayout = (element) =>
      element?.layout?.[targetBreakpoint] || element?.layout?.desktop || element?.layout?.tablet || element?.layout?.mobile || {};
    const titleElement = elements.find((element) => element?.id === "inventory-popup-title");
    const closeElement = elements.find((element) => element?.id === "inventory-popup-close-button");
    const submitElement = elements.find((element) => element?.id === "inventory-popup-submit-button");
    const headerDividerElement = elements.find((element) => element?.id === "inventory-popup-header-divider");
    const footerDividerElement = elements.find((element) => element?.id === "inventory-popup-footer-divider");
    const headerDividerLayout = headerDividerElement ? findElementLayout(headerDividerElement) : null;
    const footerDividerLayout = footerDividerElement ? findElementLayout(footerDividerElement) : null;
    const submitLayoutSource = submitElement ? findElementLayout(submitElement) : {};
    const closeLayoutSource = closeElement ? findElementLayout(closeElement) : {};
    const closeWidth = Math.max(24, Math.round(Number(closeLayoutSource?.w) || 96));
    const closeHeight = Math.max(24, Math.round(Number(closeLayoutSource?.h) || 36));
    const closeAnchoredLayout = {
      x: Math.max(8, popupMetrics.canvasWidth - closeWidth - POPUP_ACTION_RIGHT_PX),
      y: POPUP_ACTION_EDGE_PX,
      w: closeWidth,
      h: closeHeight,
    };
    const submitHeight = Math.max(28, Math.round(Number(submitLayoutSource?.h) || POPUP_ACTION_HEIGHT_PX));
    const submitWidth = Math.max(
      110,
      Math.min(
        Math.max(130, popupMetrics.canvasWidth - 20),
        Math.round(Number(submitLayoutSource?.w) || Math.round(popupMetrics.canvasWidth * 0.28))
      )
    );
    const submitAnchoredLayout = {
      x: Math.max(8, popupMetrics.canvasWidth - submitWidth - POPUP_ACTION_RIGHT_PX),
      y: Math.max(8, popupMetrics.canvasHeight - submitHeight - POPUP_ACTION_BOTTOM_PX),
      w: submitWidth,
      h: submitHeight,
    };
    const contentBounds = {
      minY:
        Number(headerDividerLayout?.y) +
          Math.max(1, Number(headerDividerLayout?.h) || 1) +
          10 || 0,
      maxY:
        Number(footerDividerLayout?.y) -
        Math.max(16, Math.max(1, Number(footerDividerLayout?.h) || 1) + 10),
    };
    if (!Number.isFinite(contentBounds.minY)) {
      contentBounds.minY = 0;
    }
    if (!Number.isFinite(contentBounds.maxY) || contentBounds.maxY <= contentBounds.minY) {
      contentBounds.maxY = popupMetrics.canvasHeight - 8;
    }
    if (typeof setPopupChromeConfig === "function") {
      setPopupChromeConfig((prev) => ({
        ...(prev || {}),
        title: titleElement
          ? {
              layout: findElementLayout(titleElement),
              text: String(titleElement?.props?.text || "Edit inventory item"),
            }
          : (prev || {}).title,
        closeButton: closeElement
          ? {
              layout: closeAnchoredLayout,
              text: String(closeElement?.props?.text || "X"),
            }
          : (prev || {}).closeButton,
        submitButton: submitElement
          ? {
              layout: submitAnchoredLayout,
              text: String(submitElement?.props?.text || "Update"),
            }
          : (prev || {}).submitButton,
        headerDivider: headerDividerElement
          ? {
              layout: findElementLayout(headerDividerElement),
              style:
                headerDividerElement?.props?.style && typeof headerDividerElement.props.style === "object"
                  ? { ...headerDividerElement.props.style }
                  : {},
            }
          : (prev || {}).headerDivider,
        footerDivider: footerDividerElement
          ? {
              layout: findElementLayout(footerDividerElement),
              style:
                footerDividerElement?.props?.style && typeof footerDividerElement.props.style === "object"
                  ? { ...footerDividerElement.props.style }
                  : {},
            }
          : (prev || {}).footerDivider,
      }));
    }

    if (!elements.length) {
      lastTranslateWarningCount = 0;
      return;
    }

    const knownFields = new Set(INVENTORY_FORM_FIELD_ORDER);
    if (import.meta.env?.DEV) {
      const unsupported = elements
        .map((element) => {
          const match = typeof element?.id === "string" ? element.id.match(/^inventory-popup-(.+)$/) : null;
          const fieldKey = element?.props?.formField?.fieldKey || match?.[1] || "";
          return { id: element?.id || "", type: element?.type || "", fieldKey };
        })
        .filter((item) => !knownFields.has(item.fieldKey) && !INVENTORY_CHROME_ELEMENT_IDS.has(item.id));
      lastUnsupportedCount = unsupported.length;
      if (unsupported.length) {
        console.warn("[InventoryPopupAdapter] skipped unsupported elements", unsupported);
      }
    } else {
      lastUnsupportedCount = 0;
    }
    const keyed = extractInventoryFieldEntries({
      elements,
      knownFields,
      targetBreakpoint,
      contentBounds,
    });
    if (!keyed.length) {
      lastTranslateWarningCount = 0;
      return;
    }

    const nextColumns =
      layoutConfig.columns !== undefined
        ? normalizeGridNumber(layoutConfig.columns, INVENTORY_GRID_COLUMNS_DEFAULT, 1, 6)
        : Math.max(1, state.gridColumns || INVENTORY_GRID_COLUMNS_DEFAULT);
    const nextGap =
      layoutConfig.gridSize !== undefined
        ? normalizeGridNumber(layoutConfig.gridSize, INVENTORY_GRID_GAP_DEFAULT, 4, 40)
        : Math.max(4, Number(state.gridGap) || INVENTORY_GRID_GAP_DEFAULT);
    const translation = translateCanvasToPopupGrid(keyed, popupMetrics, {
      columns: nextColumns,
      gap: nextGap,
      rowGap: nextGap,
      rowBase: Math.max(48, Number(state.gridCellMinHeight) || 72),
      padding: Math.max(0, Number(state.gridPadding) || 0),
      contentHeight: Math.max(120, contentBounds.maxY - contentBounds.minY),
    });
    const validationIssues = validateTranslatedLayout({
      entries: keyed,
      popupMetrics,
      translated: translation,
      targetBreakpoint,
    });
    lastTranslateWarningCount = Array.isArray(validationIssues) ? validationIssues.length : 0;
    const shown = new Set(translation.orderedKeys);

    setFieldOrder((prev) => normalizeFieldOrder([...translation.orderedKeys, ...(prev || [])]));
    if (syncHiddenFields) {
      setHiddenFields((prev) => {
        const next = { ...(prev || {}) };
        INVENTORY_FORM_FIELD_ORDER.forEach((fieldKey) => {
          if (shown.has(fieldKey)) {
            delete next[fieldKey];
          } else {
            next[fieldKey] = true;
          }
        });
        return next;
      });
    }
    setFieldSizes((prev) => {
      const next = { ...(prev || {}) };
      Object.entries(translation.translatedByField).forEach(([fieldKey, config]) => {
        if (config?.size?.width > 0 && config?.size?.height > 0) {
          next[fieldKey] = {
            width: config.size.width,
            height: config.size.height,
          };
        }
      });
      return next;
    });
    setFieldPlacement((prev) => {
      const next = { ...(prev || {}) };
      Object.entries(translation.translatedByField).forEach(([fieldKey, config]) => {
        if (config?.placement) {
          next[fieldKey] = config.placement;
        }
      });
      return next;
    });
    setFieldEditorConfig((prev) => {
      const next = { ...(prev || {}) };
      Object.entries(translation.translatedByField).forEach(([fieldKey, config]) => {
        next[fieldKey] = {
          style: {
            padding: Number.isFinite(Number(config.style?.padding)) ? Number(config.style.padding) : undefined,
            backgroundColor: config.style?.backgroundColor || undefined,
            color: config.style?.color || undefined,
            fontSize: Number.isFinite(Number(config.style?.fontSize)) ? Number(config.style.fontSize) : undefined,
            borderColor: config.style?.borderColor || undefined,
            borderWidth:
              Number.isFinite(Number(config.style?.borderWidth)) ? Number(config.style.borderWidth) : undefined,
            borderRadius:
              Number.isFinite(Number(config.style?.borderRadius))
                ? Number(config.style.borderRadius)
                : undefined,
          },
          formField: {
            label: config.formField?.label || undefined,
            placeholder: config.formField?.placeholder || undefined,
            required:
              config.formField?.required === true || config.formField?.required === false
                ? config.formField.required
                : undefined,
          },
        };
      });
      return next;
    });

    if (layoutConfig.columns !== undefined) {
      setGridMode("fixed");
      setGridColumns(nextColumns);
    }
    if (layoutConfig.gridSize !== undefined) {
      setGridGap(nextGap);
      setGridRowGap(nextGap);
    }
    setGridAutoFlow("row");
    setGridAlignItems("start");
    setGridJustifyItems("start");
  };

  const getHiddenState = () => {
    const state = getState();
    return INVENTORY_FORM_FIELD_ORDER.map((fieldKey) => ({
      key: fieldKey,
      label: INVENTORY_FORM_FIELD_LABELS[fieldKey] || fieldKey,
      hidden: Boolean(state.hiddenFields[fieldKey]),
    }));
  };

  const applyHiddenState = (fieldKey, shouldHide) => {
    setHiddenFields((prev) => {
      const next = { ...(prev || {}) };
      if (shouldHide) {
        next[fieldKey] = true;
      } else {
        delete next[fieldKey];
      }
      return next;
    });
  };

  const getPopupSizing = () => {
    const state = getState();
    const width = Math.max(
      420,
      Math.min(2200, Number(state.popupCanvasOverride?.width) || Number(state.popupEditorViewport?.width) || 720)
    );
    const height = Math.max(
      360,
      Math.min(2200, Number(state.popupCanvasOverride?.height) || Number(state.popupEditorViewport?.height) || 760)
    );
    return { width, height };
  };

  const applyPopupSizing = ({ width, height }) => {
    const nextWidth = Math.max(420, Math.min(2200, Number(width) || 720));
    const nextHeight = Math.max(360, Math.min(2200, Number(height) || 760));
    setPopupCanvasOverride({ width: nextWidth, height: nextHeight });
  };

  const handleEditorSave = ({ pageId, config }) => {
    if (!config || typeof config !== "object") return;
    const hasInventoryElements =
      Array.isArray(config.elements) &&
      config.elements.some((element) => String(element?.id || "").startsWith("inventory-popup-"));
    if (!hasInventoryElements && pageId && pageId !== PAGE_ID) return;
    applyLayout(config, { syncHiddenFields: false });
  };

  const loadPersistedLayout = async (options = {}) => {
    const isCancelled = typeof options.isCancelled === "function" ? options.isCancelled : () => false;
    try {
      const response = await getSavedLayout(PAGE_ID);
      if (isCancelled()) return;
      const config = response?.layout;
      if (config && typeof config === "object") {
        applyLayout(config, { syncHiddenFields: false });
      }
    } catch (error) {
      if (!isCancelled() && import.meta.env?.DEV && error?.status !== 404) {
        console.error("Inventory page editor load failed", error);
      }
    }
  };

  const getDiagnostics = () => ({
    lastApplyBreakpoint,
    lastTranslateWarningCount,
    lastUnsupportedCount,
  });

  return {
    getPageMeta,
    getSourceLayout,
    applyLayout,
    getHiddenState,
    applyHiddenState,
    getPopupSizing,
    applyPopupSizing,
    handleEditorSave,
    loadPersistedLayout,
    getDiagnostics,
  };
}
