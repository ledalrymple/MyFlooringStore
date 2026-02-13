import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import DashboardToolbar from "../components/DashboardToolbar";
import PopupHeaderEditorToggle from "../pageEditor/components/PopupHeaderEditorToggle";
import { PAGE_IDS } from "../pageEditor/pageIds";
import { useUser } from "../context/UserContext";
import * as inventoryService from "../services/inventoryService";
import * as categoriesService from "../services/categoriesService";
import { buildInventoryPopupEditorAdapter } from "../pageEditor/adapters/inventoryPopupAdapter";
import { buildDashboardSidebarLinks, normalizeRoleEntry } from "../utils/dashboardSidebarLinks";
import "../styles/dashboard.css";

const STATUS_OPTIONS = [
  { label: "Active (default)", value: "" },
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
  { label: "Low stock", value: "lowstock" },
  { label: "Archived", value: "archived" },
];

const SORT_OPTIONS = [
  { label: "Name", value: "name" },
  { label: "SKU", value: "sku" },
  { label: "Quantity", value: "qty" },
  { label: "Cost", value: "cost" },
  { label: "Price", value: "price" },
  { label: "Last updated", value: "updated" },
];

const EMPTY_FORM = {
  sku: "",
  name: "",
  image: "",
  mainImage: "",
  labelImage: "",
  boxImage: "",
  category: "",
  categoryId: "",
  categoryLabel: "",
  categoryAbbr: "",
  vendor: "",
  unit: "each",
  cost: "",
  price: "",
  retailPricePerBox: "",
  contractorPalletPrice: "",
  contractorMinPallets: "1",
  remnantPricePerSqFt: "",
  quantityOnHand: "",
  palletsOnHand: "",
  reorderLevel: "",
  sqFtPerBox: "",
  boxesPerPallet: "",
  location: "",
  notes: "",
  marketplaceEnabled: false,
  isRemnant: false,
};
const buildFormSnapshot = (form) => ({
  ...EMPTY_FORM,
  ...(form && typeof form === "object" ? form : {}),
  marketplaceEnabled: Boolean(form?.marketplaceEnabled),
  isRemnant: Boolean(form?.isRemnant),
});

const NUMERIC_FIELDS = [
  "cost",
  "price",
  "quantityOnHand",
  "palletsOnHand",
  "reorderLevel",
  "retailPricePerBox",
  "contractorPalletPrice",
  "remnantPricePerSqFt",
];
const MAX_INVENTORY_IMAGE_BYTES = 1024 * 1024; // 1MB
const INVENTORY_IMAGE_OPTIONS = [
  { key: "image", label: "Vendor pic" },
  { key: "mainImage", label: "Main pic" },
  { key: "labelImage", label: "Label pic" },
  { key: "boxImage", label: "Box pic" },
];
const INVENTORY_FORM_FIELD_ORDER = [
  "sku",
  "name",
  "images",
  "category",
  "vendor",
  "cost",
  "quantity",
  "price",
  "marketplaceEnabled",
  "reorder",
  "palletsOnHand",
  "location",
  "notes",
  "unit",
  "retailPricePerBox",
  "contractorPalletPrice",
  "contractorMinPallets",
  "remnantPricePerSqFt",
  "sqFtPerBox",
  "boxesPerPallet",
  "isRemnant",
];
const INVENTORY_FORM_FIELD_LABELS = {
  sku: "SKU",
  name: "Name",
  images: "Images",
  category: "Category",
  vendor: "Vendor",
  cost: "Cost",
  price: "Price",
  marketplaceEnabled: "Marketplace enabled",
  quantity: "Quantity",
  reorder: "Reorder",
  palletsOnHand: "Pallet count",
  location: "Location",
  notes: "Notes",
  unit: "Unit",
  retailPricePerBox: "Retail price per box",
  contractorPalletPrice: "Contractor pallet price",
  contractorMinPallets: "Contractor min pallets",
  remnantPricePerSqFt: "Remnant price per sq ft",
  sqFtPerBox: "Sq ft per box",
  boxesPerPallet: "Boxes per pallet",
  isRemnant: "Is remnant",
};
const INVENTORY_POPUP_FIELD_PROPS = {
  sku: { inputType: "text", placeholder: "SKU", required: true },
  name: { inputType: "text", placeholder: "Name", required: true },
  category: { inputType: "select", placeholder: "Select category", required: true },
  vendor: { inputType: "text", placeholder: "Vendor", required: false },
  cost: { inputType: "number", placeholder: "Cost", required: true },
  quantity: { inputType: "number", placeholder: "Quantity", required: false },
  price: { inputType: "number", placeholder: "Price", required: false },
  marketplaceEnabled: { inputType: "checkbox", placeholder: "", required: false },
  reorder: { inputType: "number", placeholder: "Reorder level", required: false },
  palletsOnHand: { inputType: "number", placeholder: "Pallet count", required: false },
  location: { inputType: "text", placeholder: "Location", required: false },
  notes: { inputType: "text", placeholder: "Notes", required: false },
  unit: { inputType: "text", placeholder: "Unit (each, sqft, roll)", required: false },
  retailPricePerBox: { inputType: "number", placeholder: "Retail price per box", required: false },
  contractorPalletPrice: { inputType: "number", placeholder: "Contractor pallet price", required: false },
  contractorMinPallets: { inputType: "number", placeholder: "Contractor min pallets", required: false },
  remnantPricePerSqFt: { inputType: "number", placeholder: "Remnant price per sq ft", required: false },
  sqFtPerBox: { inputType: "number", placeholder: "Sq ft per box", required: false },
  boxesPerPallet: { inputType: "number", placeholder: "Boxes per pallet", required: false },
  isRemnant: { inputType: "checkbox", placeholder: "", required: false },
};
const INVENTORY_ADVANCED_FIELD_KEYS = new Set([
  "unit",
  "retailPricePerBox",
  "contractorPalletPrice",
  "contractorMinPallets",
  "remnantPricePerSqFt",
  "sqFtPerBox",
  "boxesPerPallet",
  "isRemnant",
]);
const INVENTORY_LAYOUT_STORAGE_KEY = "inventory_form_layout_settings_v1";
const PAGE_EDITOR_PREVIEW_PAYLOAD_KEY = "pageEditor.preview.payload.v1";
const INVENTORY_PAGE_ID = "inventory";
const INVENTORY_GRID_MIN_WIDTH_DEFAULT = 170;
const INVENTORY_GRID_GAP_DEFAULT = 10;
const INVENTORY_GRID_ROW_GAP_DEFAULT = 10;
const INVENTORY_GRID_MODE_DEFAULT = "auto";
const INVENTORY_GRID_COLUMNS_DEFAULT = 3;
const INVENTORY_GRID_ROWS_DEFAULT = 0; // 0 = auto
const INVENTORY_GRID_AUTO_FLOW_DEFAULT = "row dense";
const INVENTORY_GRID_ALIGN_ITEMS_DEFAULT = "start";
const INVENTORY_GRID_JUSTIFY_ITEMS_DEFAULT = "stretch";
const INVENTORY_GRID_PADDING_DEFAULT = 0;
const INVENTORY_GRID_CELL_MIN_HEIGHT_DEFAULT = 0;
const INVENTORY_GRID_OVERLAY_OPACITY_DEFAULT = 16;
const INVENTORY_GRID_MODE_OPTIONS = ["auto", "fixed"];
const INVENTORY_GRID_FLOW_OPTIONS = ["row", "row dense", "column", "column dense"];
const INVENTORY_GRID_ALIGN_OPTIONS = ["start", "center", "end", "stretch"];
const INVENTORY_GRID_JUSTIFY_OPTIONS = ["start", "center", "end", "stretch"];
const POPUP_ACTION_EDGE_PX = 16;
const POPUP_CLOSE_RIGHT_PX = POPUP_ACTION_EDGE_PX;
const POPUP_CLOSE_TOP_PX = POPUP_ACTION_EDGE_PX;
const POPUP_SUBMIT_RIGHT_PX = POPUP_ACTION_EDGE_PX;
const POPUP_SUBMIT_BOTTOM_PX = POPUP_ACTION_EDGE_PX;
const POPUP_FOOTER_DIVIDER_GAP_PX = 9;

const placeQuantityBetweenCostAndPrice = (order) => {
  if (!Array.isArray(order) || !order.length) {
    return order;
  }

  const costIndex = order.indexOf("cost");
  const priceIndex = order.indexOf("price");
  const quantityIndex = order.indexOf("quantity");
  const marketplaceIndex = order.indexOf("marketplaceEnabled");

  if (costIndex === -1 || priceIndex === -1 || quantityIndex === -1 || marketplaceIndex === -1) {
    return order;
  }

  const isLegacyOrder =
    priceIndex === costIndex + 1 &&
    marketplaceIndex === priceIndex + 1 &&
    quantityIndex === marketplaceIndex + 1;

  if (!isLegacyOrder) {
    return order;
  }

  const next = [...order];
  next.splice(quantityIndex, 1);
  const insertAt = next.indexOf("cost") + 1;
  next.splice(insertAt, 0, "quantity");
  return next;
};

const normalizeFieldOrder = (rawOrder) => {
  const base = Array.isArray(rawOrder) ? rawOrder : [];
  const allowed = new Set(INVENTORY_FORM_FIELD_ORDER);
  const seen = new Set();
  const normalized = [];

  base.forEach((fieldKey) => {
    if (!allowed.has(fieldKey) || seen.has(fieldKey)) {
      return;
    }
    seen.add(fieldKey);
    normalized.push(fieldKey);
  });

  INVENTORY_FORM_FIELD_ORDER.forEach((fieldKey) => {
    if (!seen.has(fieldKey)) {
      normalized.push(fieldKey);
    }
  });

  return placeQuantityBetweenCostAndPrice(normalized);
};

const readInventoryLayoutSettings = () => {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const raw = window.localStorage.getItem(INVENTORY_LAYOUT_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const normalizeHiddenFields = (rawHiddenFields) => {
  if (!rawHiddenFields || typeof rawHiddenFields !== "object") {
    return {};
  }
  return Object.entries(rawHiddenFields).reduce((acc, [fieldKey, hidden]) => {
    if (INVENTORY_FORM_FIELD_ORDER.includes(fieldKey) && Boolean(hidden)) {
      acc[fieldKey] = true;
    }
    return acc;
  }, {});
};

const normalizeFieldSizes = (rawFieldSizes) => {
  if (!rawFieldSizes || typeof rawFieldSizes !== "object") {
    return {};
  }
  return Object.entries(rawFieldSizes).reduce((acc, [fieldKey, size]) => {
    if (!INVENTORY_FORM_FIELD_ORDER.includes(fieldKey) || !size || typeof size !== "object") {
      return acc;
    }
    const width = Number(size.width);
    const height = Number(size.height);
    if (!Number.isFinite(width) || !Number.isFinite(height)) {
      return acc;
    }
    acc[fieldKey] = {
      width: Math.max(0, Math.round(width)),
      height: Math.max(0, Math.round(height)),
    };
    return acc;
  }, {});
};

const normalizeFieldPlacement = (rawFieldPlacement) => {
  if (!rawFieldPlacement || typeof rawFieldPlacement !== "object") {
    return {};
  }
  return Object.entries(rawFieldPlacement).reduce((acc, [fieldKey, placement]) => {
    if (!INVENTORY_FORM_FIELD_ORDER.includes(fieldKey) || !placement || typeof placement !== "object") {
      return acc;
    }
    const columnStart = Number(placement.columnStart);
    const columnSpan = Number(placement.columnSpan);
    const rowStart = Number(placement.rowStart);
    const rowSpan = Number(placement.rowSpan);
    const offsetX = Number(placement.offsetX);
    const offsetY = Number(placement.offsetY);
    if (!Number.isFinite(columnStart) || !Number.isFinite(columnSpan) || !Number.isFinite(rowStart) || !Number.isFinite(rowSpan)) {
      return acc;
    }
    acc[fieldKey] = {
      columnStart: Math.max(1, Math.round(columnStart)),
      columnSpan: Math.max(1, Math.round(columnSpan)),
      rowStart: Math.max(1, Math.round(rowStart)),
      rowSpan: Math.max(1, Math.round(rowSpan)),
      offsetX: Number.isFinite(offsetX) ? Math.max(0, Math.round(offsetX)) : 0,
      offsetY: Number.isFinite(offsetY) ? Math.max(0, Math.round(offsetY)) : 0,
    };
    return acc;
  }, {});
};

const normalizeFieldEditorConfig = (rawConfig) => {
  if (!rawConfig || typeof rawConfig !== "object") {
    return {};
  }
  return Object.entries(rawConfig).reduce((acc, [fieldKey, config]) => {
    if (!INVENTORY_FORM_FIELD_ORDER.includes(fieldKey) || !config || typeof config !== "object") {
      return acc;
    }
    const style = config.style && typeof config.style === "object" ? config.style : {};
    const formField =
      config.formField && typeof config.formField === "object" ? config.formField : {};
    acc[fieldKey] = {
      style: {
        padding: Number.isFinite(Number(style.padding)) ? Number(style.padding) : undefined,
        backgroundColor: style.backgroundColor || undefined,
        color: style.color || undefined,
        fontSize: Number.isFinite(Number(style.fontSize)) ? Number(style.fontSize) : undefined,
        borderColor: style.borderColor || undefined,
        borderWidth: Number.isFinite(Number(style.borderWidth)) ? Number(style.borderWidth) : undefined,
        borderRadius: Number.isFinite(Number(style.borderRadius)) ? Number(style.borderRadius) : undefined,
      },
      formField: {
        label: typeof formField.label === "string" ? formField.label : undefined,
        placeholder: typeof formField.placeholder === "string" ? formField.placeholder : undefined,
        required:
          formField.required === true || formField.required === false
            ? formField.required
            : undefined,
      },
    };
    return acc;
  }, {});
};

const normalizeGridNumber = (rawValue, fallback, min, max) => {
  const numeric = Number(rawValue);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(numeric)));
};

const normalizeGridMode = (rawMode) => (rawMode === "fixed" ? "fixed" : "auto");
const normalizeGridChoice = (rawValue, choices, fallback) =>
  choices.includes(rawValue) ? rawValue : fallback;

const formatCurrency = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return "$0.00";
  }
  return `$${number.toFixed(2)}`;
};

const getStatusLabel = (item) => {
  if (item.archived) return "Archived";
  if (!item.isActive) return "Inactive";
  return "Active";
};

const getInventoryImageUrl = (item) =>
  typeof item?.image === "string" ? item.image.trim() : "";

const getInventoryInitial = (item) => {
  const source = (item?.name || item?.sku || "I").trim();
  return source ? source.charAt(0).toUpperCase() : "I";
};

export default function InventoryPage() {
  const { user, logout } = useUser() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;
  const isPopupPreviewRequest = useMemo(() => {
    const params = new URLSearchParams(location.search || "");
    return params.get("pageEditorPreview") === "1" && params.get("pageEditorPopupPreview") === "1";
  }, [location.search]);

  const name = user?.name || user?.email || "User";
  const email = user?.email || "";
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const lowerRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const isOwner = lowerRoles.includes("owner");
  const roleLabel = roles.length ? roles.join(", ") : "Staff";
  const savedLayoutSettings = useMemo(() => readInventoryLayoutSettings(), []);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [vendorFilter, setVendorFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortKey, setSortKey] = useState("name");
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [formBaseline, setFormBaseline] = useState(() => buildFormSnapshot(EMPTY_FORM));
  const [editingId, setEditingId] = useState(null);
  const [adjustValues, setAdjustValues] = useState({});
  const [showForm, setShowForm] = useState(false);
  const [viewItem, setViewItem] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [showAdvancedFields, setShowAdvancedFields] = useState(false);
  const [showDevSettings, setShowDevSettings] = useState(false);
  const [enableFieldDrag, setEnableFieldDrag] = useState(() =>
    savedLayoutSettings.enableFieldDrag !== undefined
      ? Boolean(savedLayoutSettings.enableFieldDrag)
      : true
  );
  const [enableFieldResize, setEnableFieldResize] = useState(() =>
    savedLayoutSettings.enableFieldResize !== undefined
      ? Boolean(savedLayoutSettings.enableFieldResize)
      : false
  );
  const [fieldSizes, setFieldSizes] = useState(() =>
    normalizeFieldSizes(savedLayoutSettings.fieldSizes)
  );
  const [fieldPlacement, setFieldPlacement] = useState(() =>
    normalizeFieldPlacement(savedLayoutSettings.fieldPlacement)
  );
  const [fieldEditorConfig, setFieldEditorConfig] = useState(() =>
    normalizeFieldEditorConfig(savedLayoutSettings.fieldEditorConfig)
  );
  const [gridMinWidth, setGridMinWidth] = useState(() =>
    normalizeGridNumber(
      savedLayoutSettings.gridMinWidth,
      INVENTORY_GRID_MIN_WIDTH_DEFAULT,
      120,
      320
    )
  );
  const [gridMode, setGridMode] = useState(() =>
    normalizeGridChoice(
      normalizeGridMode(savedLayoutSettings.gridMode),
      INVENTORY_GRID_MODE_OPTIONS,
      INVENTORY_GRID_MODE_DEFAULT
    )
  );
  const [gridColumns, setGridColumns] = useState(() =>
    normalizeGridNumber(savedLayoutSettings.gridColumns, INVENTORY_GRID_COLUMNS_DEFAULT, 1, 6)
  );
  const [gridGap, setGridGap] = useState(() =>
    normalizeGridNumber(savedLayoutSettings.gridGap, INVENTORY_GRID_GAP_DEFAULT, 4, 40)
  );
  const [gridRowGap, setGridRowGap] = useState(() =>
    normalizeGridNumber(savedLayoutSettings.gridRowGap, INVENTORY_GRID_ROW_GAP_DEFAULT, 4, 48)
  );
  const [gridRows, setGridRows] = useState(() =>
    normalizeGridNumber(savedLayoutSettings.gridRows, INVENTORY_GRID_ROWS_DEFAULT, 0, 12)
  );
  const [gridAutoFlow, setGridAutoFlow] = useState(() =>
    normalizeGridChoice(
      savedLayoutSettings.gridAutoFlow,
      INVENTORY_GRID_FLOW_OPTIONS,
      INVENTORY_GRID_AUTO_FLOW_DEFAULT
    )
  );
  const [gridAlignItems, setGridAlignItems] = useState(() =>
    normalizeGridChoice(
      savedLayoutSettings.gridAlignItems,
      INVENTORY_GRID_ALIGN_OPTIONS,
      INVENTORY_GRID_ALIGN_ITEMS_DEFAULT
    )
  );
  const [gridJustifyItems, setGridJustifyItems] = useState(() =>
    normalizeGridChoice(
      savedLayoutSettings.gridJustifyItems,
      INVENTORY_GRID_JUSTIFY_OPTIONS,
      INVENTORY_GRID_JUSTIFY_ITEMS_DEFAULT
    )
  );
  const [gridPadding, setGridPadding] = useState(() =>
    normalizeGridNumber(savedLayoutSettings.gridPadding, INVENTORY_GRID_PADDING_DEFAULT, 0, 24)
  );
  const [gridCellMinHeight, setGridCellMinHeight] = useState(() =>
    normalizeGridNumber(
      savedLayoutSettings.gridCellMinHeight,
      INVENTORY_GRID_CELL_MIN_HEIGHT_DEFAULT,
      0,
      120
    )
  );
  const [gridOverlayOpacity, setGridOverlayOpacity] = useState(() =>
    normalizeGridNumber(
      savedLayoutSettings.gridOverlayOpacity,
      INVENTORY_GRID_OVERLAY_OPACITY_DEFAULT,
      0,
      40
    )
  );
  const [showGridOverlay, setShowGridOverlay] = useState(() =>
    Boolean(savedLayoutSettings.showGridOverlay)
  );
  const [hiddenFields, setHiddenFields] = useState(() =>
    normalizeHiddenFields(savedLayoutSettings.hiddenFields)
  );
  const [fieldOrder, setFieldOrder] = useState(() =>
    normalizeFieldOrder(savedLayoutSettings.fieldOrder)
  );
  const [dragFieldKey, setDragFieldKey] = useState("");
  const [selectedImageKey, setSelectedImageKey] = useState("image");
  const [activeImageMenuKey, setActiveImageMenuKey] = useState("");
  const [imageFilenames, setImageFilenames] = useState({});
  const inventoryImageInputRefs = useRef({});
  const fieldRefs = useRef({});
  const popupBodyRef = useRef(null);
  const popupPanelRef = useRef(null);
  const popupCloseButtonRef = useRef(null);
  const popupSubmitRef = useRef(null);
  const [popupEditorViewport, setPopupEditorViewport] = useState({ width: 720, height: 760 });
  const [popupCanvasOverride, setPopupCanvasOverride] = useState(null);
  const [popupChromeConfig, setPopupChromeConfig] = useState({});
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState("");
  const popupPreviewHydratedRef = useRef(false);
  const popupPanelStyle = useMemo(() => {
    const overrideWidth = Number(popupCanvasOverride?.width);
    const overrideHeight = Number(popupCanvasOverride?.height);
    const computedWidth = Number.isFinite(overrideWidth) ? overrideWidth : 720;
    const width = Math.max(420, Math.min(2200, computedWidth));
    const height = Number.isFinite(overrideHeight) ? Math.max(360, Math.min(2200, overrideHeight)) : null;
    return {
      "--admin-popup-width": `${width}px`,
      position: "relative",
      ...(height ? { minHeight: `${height}px` } : {}),
    };
  }, [popupCanvasOverride]);
  const popupCloseLayout = popupChromeConfig?.closeButton?.layout || {};
  const popupTitleLayout = popupChromeConfig?.title?.layout || {};
  const popupHeaderDivider = popupChromeConfig?.headerDivider || {};
  const popupFooterDivider = popupChromeConfig?.footerDivider || {};
  const popupTitleText =
    String(popupChromeConfig?.title?.text || "").trim() || (editingId ? "Edit inventory item" : "Add inventory item");
  const popupSubmitText =
    String(popupChromeConfig?.submitButton?.text || "").trim() || (editingId ? "Update" : "Add item");
  const popupTitleStyle = useMemo(() => {
    const left = Math.max(0, Number(popupTitleLayout.x) || 0);
    const top = Math.max(0, Number(popupTitleLayout.y) || 0);
    const width = Math.max(120, Number(popupTitleLayout.w) || 120);
    const height = Math.max(28, Number(popupTitleLayout.h) || 28);
    if (!Number.isFinite(left) || !Number.isFinite(top)) return undefined;
    return {
      position: "absolute",
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
      margin: 0,
      display: "flex",
      alignItems: "center",
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis",
      zIndex: 21,
      pointerEvents: "none",
    };
  }, [popupTitleLayout.h, popupTitleLayout.w, popupTitleLayout.x, popupTitleLayout.y]);
  const popupCloseStyle = useMemo(() => {
    const width = Math.max(24, Number(popupCloseLayout.w) || 24);
    const height = Math.max(24, Number(popupCloseLayout.h) || 24);
    return {
      position: "absolute",
      right: `${POPUP_CLOSE_RIGHT_PX}px`,
      top: `${POPUP_CLOSE_TOP_PX}px`,
      width: `${width}px`,
      height: `${height}px`,
      borderRadius: "8px",
      zIndex: 30,
    };
  }, [popupCloseLayout.h, popupCloseLayout.w]);
  const POPUP_SUBMIT_BOTTOM = `${POPUP_SUBMIT_BOTTOM_PX}px`;
  const POPUP_SUBMIT_RIGHT = `${POPUP_SUBMIT_RIGHT_PX}px`;
  const POPUP_SUBMIT_ESTIMATED_HEIGHT_PX = 34;
  const POPUP_FOOTER_DIVIDER_GAP = `${POPUP_FOOTER_DIVIDER_GAP_PX}px`;
  const popupSubmitStyle = useMemo(
    () => ({
      position: "absolute",
      right: POPUP_SUBMIT_RIGHT,
      bottom: POPUP_SUBMIT_BOTTOM,
      zIndex: 35,
      width: "fit-content",
      minWidth: "max-content",
      height: "auto",
      minHeight: "unset",
      margin: 0,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      padding: "0.45rem 0.9rem",
      lineHeight: 1,
      whiteSpace: "nowrap",
    }),
    [POPUP_SUBMIT_BOTTOM, POPUP_SUBMIT_RIGHT]
  );
  const popupUnsavedStyle = useMemo(
    () => ({
      position: "absolute",
      left: "1.3rem",
      bottom: "1.15rem",
      zIndex: 35,
      fontSize: "0.78rem",
      fontWeight: 600,
      color: "hsl(var(--color-muted))",
      whiteSpace: "nowrap",
      pointerEvents: "none",
      userSelect: "none",
    }),
    []
  );
  const popupHeaderDividerStyle = useMemo(() => {
    const layout = popupHeaderDivider?.layout || {};
    const style = popupHeaderDivider?.style || {};
    const hasLayout = ["x", "y", "w", "h"].some((key) => layout?.[key] !== undefined);
    if (!hasLayout) return undefined;
    const left = Math.max(0, Number(layout.x) || 0);
    const top = Math.max(0, Number(layout.y) || 0);
    const width = Math.max(1, Number(layout.w) || Number(popupEditorViewport.width) || 1);
    const height = Math.max(1, Math.min(2, Number(style.borderWidth) || 1));
    const backgroundColor = String(style.borderColor || style.color || "hsl(var(--color-border) / 0.8)");
    return {
      position: "absolute",
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
      backgroundColor,
      borderRadius: 0,
      pointerEvents: "none",
      zIndex: 22,
    };
  }, [popupHeaderDivider, popupEditorViewport.width]);
  const popupFooterDividerStyle = useMemo(() => {
    const layout = popupFooterDivider?.layout || {};
    const style = popupFooterDivider?.style || {};
    const hasLayout = ["x", "y", "w", "h"].some((key) => layout?.[key] !== undefined);
    if (!hasLayout) return undefined;
    const left = Math.max(0, Number(layout.x) || 0);
    const top = Math.max(0, Number(layout.y) || 0);
    const width = Math.max(1, Number(layout.w) || Number(popupEditorViewport.width) || 1);
    const height = Math.max(1, Math.min(2, Number(style.borderWidth) || 1));
    const backgroundColor = String(style.borderColor || style.color || "hsl(var(--color-border) / 0.8)");
    return {
      position: "absolute",
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
      backgroundColor,
      borderRadius: 0,
      pointerEvents: "none",
      zIndex: 22,
    };
  }, [popupFooterDivider, popupEditorViewport.width]);
  const popupBodyStyle = {
    paddingBottom: `calc(${POPUP_SUBMIT_BOTTOM} + ${POPUP_SUBMIT_ESTIMATED_HEIGHT_PX}px + 1.75rem)`,
  };
  useEffect(() => {
    if (!showForm) return;
    const popupPanel = popupPanelRef.current;
    if (!popupPanel) return;

    const syncBodySize = () => {
      const nextWidth = Math.max(420, Math.min(2200, Math.round(popupPanel.clientWidth || 720)));
      const nextHeight = Math.max(420, Math.min(2200, Math.round(popupPanel.clientHeight || 760)));
      setPopupEditorViewport((prev) =>
        prev.width === nextWidth && prev.height === nextHeight
          ? prev
          : { width: nextWidth, height: nextHeight }
      );
    };

    syncBodySize();
    let observer;
    if (typeof window !== "undefined" && typeof window.ResizeObserver === "function") {
      observer = new window.ResizeObserver(syncBodySize);
      observer.observe(popupPanel);
    } else if (typeof window !== "undefined") {
      window.addEventListener("resize", syncBodySize);
    }

    return () => {
      if (observer) {
        observer.disconnect();
      } else if (typeof window !== "undefined") {
        window.removeEventListener("resize", syncBodySize);
      }
    };
  }, [showForm]);
  useEffect(() => {
    if (!showForm) return;
    if (typeof window === "undefined") return;

    const syncChromeFromRuntime = () => {
      const panel = popupPanelRef.current;
      const close = popupCloseButtonRef.current;
      const submit = popupSubmitRef.current;
      if (!panel || !submit || !close) return;
      const panelWidth = Math.max(1, Math.round(panel.clientWidth || 0));
      const panelHeight = Math.max(1, Math.round(panel.clientHeight || 0));
      const panelRect = panel.getBoundingClientRect();
      const closeRect = close.getBoundingClientRect();
      const closeWidth = Math.max(20, Math.round(closeRect.width || close.offsetWidth || close.clientWidth || 24));
      const closeHeight = Math.max(20, Math.round(closeRect.height || close.offsetHeight || close.clientHeight || 24));
      const closeX = Math.max(0, Math.round(closeRect.left - panelRect.left));
      const closeY = Math.max(0, Math.round(closeRect.top - panelRect.top));
      const submitWidth = Math.max(96, Math.round(submit.offsetWidth || submit.clientWidth || 0));
      const submitHeight = Math.max(28, Math.round(submit.offsetHeight || submit.clientHeight || 0));
      const submitX = Math.max(0, panelWidth - submitWidth - POPUP_SUBMIT_RIGHT_PX);
      const submitY = Math.max(0, panelHeight - submitHeight - POPUP_SUBMIT_BOTTOM_PX);
      const dividerHeight = Math.max(
        1,
        Math.min(2, Number(popupFooterDivider?.style?.borderWidth) || 1)
      );
      const dividerY = Math.max(0, submitY - POPUP_FOOTER_DIVIDER_GAP_PX - dividerHeight);

      setPopupChromeConfig((prev) => {
        const currentSubmit = prev?.submitButton?.layout || {};
        const currentFooter = prev?.footerDivider?.layout || {};
        const currentClose = prev?.closeButton?.layout || {};
        const closeUnchanged =
          Math.round(Number(currentClose.x) || 0) === closeX &&
          Math.round(Number(currentClose.y) || 0) === closeY &&
          Math.round(Number(currentClose.w) || 0) === closeWidth &&
          Math.round(Number(currentClose.h) || 0) === closeHeight;
        const submitUnchanged =
          Math.round(Number(currentSubmit.x) || 0) === submitX &&
          Math.round(Number(currentSubmit.y) || 0) === submitY &&
          Math.round(Number(currentSubmit.w) || 0) === submitWidth &&
          Math.round(Number(currentSubmit.h) || 0) === submitHeight;
        const footerUnchanged =
          Math.round(Number(currentFooter.x) || 0) === 0 &&
          Math.round(Number(currentFooter.y) || 0) === dividerY &&
          Math.round(Number(currentFooter.w) || 0) === panelWidth &&
          Math.round(Number(currentFooter.h) || 0) === dividerHeight;
        if (closeUnchanged && submitUnchanged && footerUnchanged) {
          return prev;
        }
        return {
          ...(prev || {}),
          closeButton: {
            ...(prev?.closeButton || {}),
            layout: {
              x: closeX,
              y: closeY,
              w: closeWidth,
              h: closeHeight,
            },
            text: String(prev?.closeButton?.text || "X"),
          },
          submitButton: {
            ...(prev?.submitButton || {}),
            layout: {
              x: submitX,
              y: submitY,
              w: submitWidth,
              h: submitHeight,
            },
            text: String(prev?.submitButton?.text || popupSubmitText || "Update"),
          },
          footerDivider: {
            ...(prev?.footerDivider || {}),
            layout: {
              x: 0,
              y: dividerY,
              w: panelWidth,
              h: dividerHeight,
            },
            style: {
              ...(prev?.footerDivider?.style || {}),
            },
          },
        };
      });
    };

    syncChromeFromRuntime();
    const frame = window.requestAnimationFrame(syncChromeFromRuntime);
    window.addEventListener("resize", syncChromeFromRuntime);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", syncChromeFromRuntime);
    };
  }, [popupFooterDivider?.style?.borderWidth, popupSubmitText, showForm]);
  const editorAdapterStateRef = useRef({});
  editorAdapterStateRef.current = {
    categories,
    fieldOrder,
    fieldSizes,
    formState,
    gridCellMinHeight,
    gridColumns,
    gridGap,
    gridMode,
    gridPadding,
    hiddenFields,
    popupEditorViewport,
    popupCanvasOverride,
    popupChromeConfig,
    showAdvancedFields,
  };

  const inventoryPopupEditorAdapter = useMemo(
    () =>
      buildInventoryPopupEditorAdapter({
        getState: () => editorAdapterStateRef.current,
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
        constants: {
          INVENTORY_FORM_FIELD_ORDER,
          INVENTORY_ADVANCED_FIELD_KEYS,
          INVENTORY_IMAGE_OPTIONS,
          INVENTORY_FORM_FIELD_LABELS,
          INVENTORY_POPUP_FIELD_PROPS,
          INVENTORY_GRID_COLUMNS_DEFAULT,
          INVENTORY_GRID_GAP_DEFAULT,
          PAGE_ID: INVENTORY_PAGE_ID,
        },
      }),
    []
  );
  const inventoryPageEditorMeta = useMemo(
    () =>
      inventoryPopupEditorAdapter?.getPageMeta?.() || {
        pageId: INVENTORY_PAGE_ID,
        sourcePageId: INVENTORY_PAGE_ID,
      },
    [inventoryPopupEditorAdapter]
  );

  useEffect(() => {
    let cancelled = false;
    inventoryPopupEditorAdapter.loadPersistedLayout({
      isCancelled: () => cancelled,
    });
    return () => {
      cancelled = true;
    };
  }, [inventoryPopupEditorAdapter]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(
      INVENTORY_LAYOUT_STORAGE_KEY,
      JSON.stringify({
        enableFieldDrag,
        enableFieldResize,
        fieldSizes,
        fieldPlacement,
        fieldEditorConfig,
        gridMode,
        gridColumns,
        gridMinWidth,
        gridGap,
        gridRowGap,
        gridRows,
        gridAutoFlow,
        gridAlignItems,
        gridJustifyItems,
        gridPadding,
        gridCellMinHeight,
        gridOverlayOpacity,
        showGridOverlay,
        hiddenFields,
        fieldOrder: normalizeFieldOrder(fieldOrder),
      })
    );
  }, [
    enableFieldDrag,
    enableFieldResize,
    fieldSizes,
    fieldPlacement,
    fieldEditorConfig,
    gridColumns,
    gridGap,
    gridMode,
    gridMinWidth,
    gridRowGap,
    gridRows,
    gridAutoFlow,
    gridAlignItems,
    gridJustifyItems,
    gridPadding,
    gridCellMinHeight,
    gridOverlayOpacity,
    showGridOverlay,
    hiddenFields,
    fieldOrder,
  ]);

  useEffect(() => {
    let cancelled = false;
    const loadItems = async () => {
      try {
        setLoading(true);
        setError("");
        const params = {};
        if (search.trim()) params.search = search.trim();
        if (categoryFilter) params.category = categoryFilter;
        if (vendorFilter) params.vendor = vendorFilter;
        if (statusFilter) params.status = statusFilter;
        if (sortKey) params.sort = sortKey;
        const data = await inventoryService.fetchInventoryItems(params);
        if (!cancelled) {
          setItems(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Unable to load inventory");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadItems();
    return () => {
      cancelled = true;
    };
  }, [search, categoryFilter, vendorFilter, statusFilter, sortKey, refreshIndex]);

  const loadCategories = useCallback(async () => {
    try {
      setCategoriesLoading(true);
      setCategoriesError("");
      const data = await categoriesService.listCategories();
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      setCategoriesError(err?.message || "Unable to load categories.");
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const categoryOptions = useMemo(() => {
    const set = new Set();
    items.forEach((item) => {
      const label = item.categoryLabel || item.category;
      if (label) set.add(label);
    });
    return Array.from(set).sort();
  }, [items]);

  const vendorOptions = useMemo(() => {
    const set = new Set();
    items.forEach((item) => {
      if (item.vendor) set.add(item.vendor);
    });
    return Array.from(set).sort();
  }, [items]);

  const handleRefresh = () => {
    setRefreshIndex((prev) => prev + 1);
  };

  const handleFormChange = (field, value) => {
    setFormState((prev) => ({
      ...prev,
      [field]: value,
    }));
  };
  const formSnapshot = useMemo(() => buildFormSnapshot(formState), [formState]);
  const unsavedChangeCount = useMemo(() => {
    const keys = Object.keys(EMPTY_FORM);
    let count = 0;
    for (const key of keys) {
      if (formSnapshot[key] !== formBaseline[key]) {
        count += 1;
      }
    }
    return count;
  }, [formBaseline, formSnapshot]);

  const handleCategorySelect = (categoryId) => {
    const selected = categories.find((category) => String(category._id) === String(categoryId));
    if (selected) {
      handleFormChange("categoryId", String(selected._id));
      handleFormChange("categoryLabel", selected.name || "");
      handleFormChange("categoryAbbr", selected.abbr || "");
      handleFormChange("category", selected.name || "");
      return;
    }
    handleFormChange("categoryId", "");
    handleFormChange("categoryLabel", "");
    handleFormChange("categoryAbbr", "");
    handleFormChange("category", "");
  };

  useEffect(() => {
    if (!editingId || !showForm || formState.categoryId || !categories.length) {
      return;
    }
    const label = (formState.categoryLabel || formState.category || "").trim().toLowerCase();
    if (!label) {
      return;
    }
    const matched = categories.find((category) => {
      const name = String(category?.name || "").trim().toLowerCase();
      const abbr = String(category?.abbr || "").trim().toLowerCase();
      return name === label || abbr === label;
    });
    if (!matched?._id) {
      return;
    }
    setFormState((prev) => ({
      ...prev,
      categoryId: String(matched._id),
      categoryLabel: prev.categoryLabel || matched.name || "",
      categoryAbbr: prev.categoryAbbr || matched.abbr || "",
      category: prev.category || matched.name || "",
    }));
  }, [
    categories,
    editingId,
    formState.category,
    formState.categoryId,
    formState.categoryLabel,
    showForm,
  ]);

  const resetForm = () => {
    setFormState(EMPTY_FORM);
    setFormBaseline(buildFormSnapshot(EMPTY_FORM));
    setEditingId(null);
  };

  const openForm = () => {
    resetForm();
    setSelectedImageKey("image");
    setActiveImageMenuKey("");
    setShowDevSettings(false);
    setImageFilenames({});
    setShowAdvancedFields(false);
    setShowForm(true);
  };

  const closeForm = () => {
    resetForm();
    setSelectedImageKey("image");
    setActiveImageMenuKey("");
    setShowDevSettings(false);
    setImagePreview(null);
    setImageFilenames({});
    setShowAdvancedFields(false);
    setShowForm(false);
    setShowPageEditor(false);
  };

  useEffect(() => {
    if (!isPopupPreviewRequest || popupPreviewHydratedRef.current) {
      return;
    }
    popupPreviewHydratedRef.current = true;
    openForm();
    if (typeof window === "undefined") {
      return;
    }
    try {
      const raw = window.localStorage.getItem(PAGE_EDITOR_PREVIEW_PAYLOAD_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.pageId !== INVENTORY_PAGE_ID || !parsed.config || typeof parsed.config !== "object") {
        return;
      }
      const ageMs = Date.now() - (Number(parsed.timestamp) || 0);
      if (ageMs > 1000 * 60 * 30) {
        return;
      }
      inventoryPopupEditorAdapter.applyLayout(
        {
          ...parsed.config,
          activeBreakpoint: parsed.activeBreakpoint || parsed.config.activeBreakpoint || "desktop",
        },
        { syncHiddenFields: false }
      );
    } catch (previewError) {
      if (import.meta.env?.DEV) {
        console.warn("[InventoryPage] failed to hydrate popup preview payload", previewError);
      }
    }
  }, [inventoryPopupEditorAdapter, isPopupPreviewRequest]);

  const handleImageUpload = (fieldKey, event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");
    setFeedback("");

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_INVENTORY_IMAGE_BYTES) {
      setError("Image must be 1MB or smaller.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setFormState((prev) => ({
        ...prev,
        [fieldKey]: reader.result?.toString() || "",
      }));
      setActiveImageMenuKey("");
      setImageFilenames((prev) => ({
        ...prev,
        [fieldKey]: file.name || "",
      }));
    };
    reader.onerror = () => {
      setError("Unable to read that image.");
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const getFieldOrderIndex = useCallback(
    (fieldKey) => {
      const index = fieldOrder.indexOf(fieldKey);
      return index === -1 ? fieldOrder.length : index;
    },
    [fieldOrder]
  );

  const handleFieldDragStart = useCallback((event, fieldKey) => {
    setDragFieldKey(fieldKey);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", fieldKey);
  }, []);

  const handleFieldDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const handleFieldDrop = useCallback(
    (event, targetFieldKey) => {
      event.preventDefault();
      const sourceFieldKey = event.dataTransfer.getData("text/plain") || dragFieldKey;
      if (!sourceFieldKey || sourceFieldKey === targetFieldKey) {
        setDragFieldKey("");
        return;
      }

      setFieldOrder((prev) => {
        const sourceIndex = prev.indexOf(sourceFieldKey);
        const targetIndex = prev.indexOf(targetFieldKey);
        if (sourceIndex === -1 || targetIndex === -1) {
          return prev;
        }
        const next = [...prev];
        next.splice(sourceIndex, 1);
        const insertIndex = sourceIndex < targetIndex ? targetIndex - 1 : targetIndex;
        next.splice(insertIndex, 0, sourceFieldKey);
        return next;
      });

      setDragFieldKey("");
    },
    [dragFieldKey]
  );

  const getDraggableFieldProps = useCallback(
    (fieldKey, style = {}) => {
      const placement = fieldPlacement[fieldKey];
      const hasPlacement = Boolean(placement);
      const savedWidth = Number(fieldSizes[fieldKey]?.width) || 0;
      const savedHeight = Number(fieldSizes[fieldKey]?.height) || 0;
      return {
        ref: (node) => {
          fieldRefs.current[fieldKey] = node;
        },
        draggable: enableFieldDrag,
        onDragStart: enableFieldDrag ? (event) => handleFieldDragStart(event, fieldKey) : undefined,
        onDragOver: enableFieldDrag ? handleFieldDragOver : undefined,
        onDrop: enableFieldDrag ? (event) => handleFieldDrop(event, fieldKey) : undefined,
        onDragEnd: enableFieldDrag ? () => setDragFieldKey("") : undefined,
        style: {
          ...style,
          order: getFieldOrderIndex(fieldKey),
          display: hiddenFields[fieldKey] ? "none" : style.display,
          cursor: enableFieldDrag ? (dragFieldKey === fieldKey ? "grabbing" : "grab") : "default",
          resize: enableFieldResize ? "both" : "none",
          overflow: enableFieldResize ? "auto" : undefined,
          minHeight: gridCellMinHeight > 0 ? `${gridCellMinHeight}px` : style.minHeight,
          width: savedWidth ? `${savedWidth}px` : hasPlacement ? "100%" : style.width,
          maxWidth: hasPlacement ? "100%" : undefined,
          minWidth: 0,
          justifySelf: hasPlacement || enableFieldResize ? "start" : undefined,
          boxSizing: "border-box",
          height: savedHeight ? `${savedHeight}px` : style.height,
          gridColumn: hasPlacement ? `${placement.columnStart} / span ${placement.columnSpan}` : style.gridColumn,
          gridRow: hasPlacement ? `${placement.rowStart} / span ${placement.rowSpan}` : style.gridRow,
          marginLeft: hasPlacement ? `${Math.max(0, Number(placement.offsetX) || 0)}px` : style.marginLeft,
          marginTop: hasPlacement ? `${Math.max(0, Number(placement.offsetY) || 0)}px` : style.marginTop,
        },
      };
    },
    [
      dragFieldKey,
      enableFieldDrag,
      enableFieldResize,
      fieldSizes,
      fieldPlacement,
      fieldEditorConfig,
      gridCellMinHeight,
      hiddenFields,
      getFieldOrderIndex,
      handleFieldDragOver,
      handleFieldDragStart,
      handleFieldDrop,
    ]
  );

  const getFieldInputProps = useCallback(
    (fieldKey, fallbackPlaceholder = "", fallbackRequired = false) => {
      const formConfig = fieldEditorConfig[fieldKey]?.formField || {};
      const placeholder =
        typeof formConfig.placeholder === "string" && formConfig.placeholder.trim()
          ? formConfig.placeholder
          : fallbackPlaceholder;
      const required =
        formConfig.required === true || formConfig.required === false
          ? formConfig.required
          : fallbackRequired;
      return { placeholder, required };
    },
    [fieldEditorConfig]
  );

  const getFieldLabel = useCallback(
    (fieldKey, fallbackLabel) => {
      const configuredLabel = fieldEditorConfig[fieldKey]?.formField?.label;
      if (typeof configuredLabel === "string" && configuredLabel.trim()) {
        return configuredLabel.trim();
      }
      return fallbackLabel;
    },
    [fieldEditorConfig]
  );

  const getFieldControlStyle = useCallback(
    (fieldKey) => {
      const style = fieldEditorConfig[fieldKey]?.style || {};
      return {
        padding:
          style.padding !== undefined && style.padding !== null
            ? `${Math.max(0, Number(style.padding) || 0)}px`
            : undefined,
        backgroundColor: style.backgroundColor || undefined,
        color: style.color || undefined,
        fontSize:
          style.fontSize !== undefined && style.fontSize !== null
            ? `${Math.max(10, Number(style.fontSize) || 12)}px`
            : undefined,
        borderColor: style.borderColor || undefined,
        borderWidth:
          style.borderWidth !== undefined && style.borderWidth !== null
            ? `${Math.max(0, Number(style.borderWidth) || 0)}px`
            : undefined,
        borderStyle:
          style.borderWidth !== undefined && style.borderWidth !== null
            ? "solid"
            : undefined,
        borderRadius:
          style.borderRadius !== undefined && style.borderRadius !== null
            ? `${Math.max(0, Number(style.borderRadius) || 0)}px`
            : undefined,
      };
    },
    [fieldEditorConfig]
  );

  useEffect(() => {
    if (!showForm || !enableFieldResize || typeof window === "undefined") {
      return;
    }

    const cleanupCallbacks = [];
    INVENTORY_FORM_FIELD_ORDER.forEach((fieldKey) => {
      const node = fieldRefs.current[fieldKey];
      if (!node || typeof window.ResizeObserver !== "function") {
        return;
      }
      const resizeObserver = new window.ResizeObserver((entries) => {
        const entry = entries?.[0];
        if (!entry) {
          return;
        }
        const width = Math.round(entry.contentRect.width || 0);
        const height = Math.round(entry.contentRect.height || 0);
        if (!width || !height) {
          return;
        }
        setFieldSizes((prev) => {
          const existing = prev[fieldKey];
          if (existing && existing.width === width && existing.height === height) {
            return prev;
          }
          return {
            ...prev,
            [fieldKey]: { width, height },
          };
        });
      });
      resizeObserver.observe(node);
      cleanupCallbacks.push(() => resizeObserver.disconnect());
    });

    return () => {
      cleanupCallbacks.forEach((cleanup) => cleanup());
    };
  }, [enableFieldResize, fieldOrder, hiddenFields, showForm]);

  const applyGridPreset = useCallback((preset) => {
    if (preset === "compact") {
      setGridMode("auto");
      setGridMinWidth(150);
      setGridColumns(3);
      setGridGap(8);
      setGridRowGap(8);
      setGridRows(0);
      setGridAutoFlow("row dense");
      setGridAlignItems("start");
      setGridJustifyItems("stretch");
      setGridPadding(0);
      setGridCellMinHeight(0);
      setGridOverlayOpacity(14);
      return;
    }
    if (preset === "comfortable") {
      setGridMode("auto");
      setGridMinWidth(182);
      setGridColumns(3);
      setGridGap(12);
      setGridRowGap(12);
      setGridRows(0);
      setGridAutoFlow("row dense");
      setGridAlignItems("start");
      setGridJustifyItems("stretch");
      setGridPadding(4);
      setGridCellMinHeight(0);
      setGridOverlayOpacity(16);
      return;
    }
    if (preset === "spacious") {
      setGridMode("fixed");
      setGridColumns(3);
      setGridMinWidth(210);
      setGridGap(16);
      setGridRowGap(16);
      setGridRows(0);
      setGridAutoFlow("row");
      setGridAlignItems("start");
      setGridJustifyItems("stretch");
      setGridPadding(8);
      setGridCellMinHeight(0);
      setGridOverlayOpacity(18);
      return;
    }
    if (preset === "dense") {
      setGridMode("fixed");
      setGridColumns(4);
      setGridMinWidth(150);
      setGridGap(8);
      setGridRowGap(8);
      setGridRows(0);
      setGridAutoFlow("row dense");
      setGridAlignItems("start");
      setGridJustifyItems("stretch");
      setGridPadding(0);
      setGridCellMinHeight(0);
      setGridOverlayOpacity(12);
      return;
    }
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!formState.sku.trim() || !formState.name.trim()) {
      setError("SKU and Name are required");
      return;
    }
    const hasCategory =
      (typeof formState.categoryId === "string" && formState.categoryId.trim()) ||
      ((formState.categoryLabel || formState.category || "").trim() !== "");
    if (!editingId && !hasCategory) {
      setError("Category is required");
      return;
    }
    if (!editingId && (formState.cost === "" || formState.cost === undefined)) {
      setError("Cost is required");
      return;
    }

    const categoryLabelValue = (formState.categoryLabel || formState.category || "").trim();
    const categoryAbbrValue = (formState.categoryAbbr || "").trim();
    const payload = {
      sku: formState.sku.trim(),
      name: formState.name.trim(),
      image: formState.image.trim(),
      productImage: formState.mainImage.trim(),
      labelImage: formState.labelImage.trim(),
      boxImage: formState.boxImage.trim(),
      category: categoryLabelValue,
      categoryLabel: categoryLabelValue,
      categoryAbbr: categoryAbbrValue,
      vendor: formState.vendor.trim(),
      unit: formState.unit.trim() || "each",
      location: formState.location.trim(),
      notes: formState.notes.trim(),
      marketplaceEnabled: Boolean(formState.marketplaceEnabled),
      isRemnant: Boolean(formState.isRemnant),
    };
    const categoryIdValue =
      typeof formState.categoryId === "string" ? formState.categoryId.trim() : "";
    if (categoryIdValue) {
      payload.categoryId = categoryIdValue;
    }

    for (const key of NUMERIC_FIELDS) {
      const rawValue = formState[key];
      if (rawValue === "" || rawValue === undefined) {
        continue;
      }
      const numericValue = Number(rawValue);
      if (!Number.isFinite(numericValue) || numericValue < 0) {
        setError(`${key} must be a valid number greater than or equal to 0`);
        return;
      }
      payload[key] = numericValue;
    }

    if (formState.sqFtPerBox !== "" && formState.sqFtPerBox !== undefined) {
      const sqFtPerBoxValue = Number(formState.sqFtPerBox);
      if (!Number.isFinite(sqFtPerBoxValue) || sqFtPerBoxValue <= 0) {
        setError("sqFtPerBox must be a valid number greater than 0");
        return;
      }
      payload.sqFtPerBox = sqFtPerBoxValue;
    }

    if (formState.boxesPerPallet !== "" && formState.boxesPerPallet !== undefined) {
      const boxesPerPalletValue = Number(formState.boxesPerPallet);
      if (!Number.isFinite(boxesPerPalletValue) || boxesPerPalletValue < 1) {
        setError("boxesPerPallet must be a valid number greater than or equal to 1");
        return;
      }
      payload.boxesPerPallet = boxesPerPalletValue;
    }

    if (formState.contractorMinPallets !== "" && formState.contractorMinPallets !== undefined) {
      const contractorMinPalletsValue = Number(formState.contractorMinPallets);
      if (!Number.isFinite(contractorMinPalletsValue) || contractorMinPalletsValue < 1) {
        setError("contractorMinPallets must be a valid number greater than or equal to 1");
        return;
      }
      payload.contractorMinPallets = contractorMinPalletsValue;
    }
    try {
      if (editingId) {
        const updated = await inventoryService.updateInventoryItem(editingId, payload);
        setItems((prev) =>
          prev.map((item) => (item._id === updated._id ? updated : item))
        );
        setFeedback("Inventory item updated");
      } else {
        await inventoryService.createInventoryItem(payload);
        setFeedback("Inventory item added");
      }
      closeForm();
      handleRefresh();
    } catch (err) {
      setError(err?.message || "Unable to save item");
    }
  };

  const startEditing = (item) => {
    setError("");
    setFeedback("");
    setEditingId(item._id);
    const itemCategoryId =
      typeof item?.categoryId === "string"
        ? item.categoryId.trim()
        : String(item?.categoryId?._id || "").trim();
    const fallbackCategoryLabel = String(item?.categoryLabel || item?.category || "").trim();
    const fallbackCategoryAbbr = String(item?.categoryAbbr || "").trim();
    const matchedCategory = categories.find((category) => {
      if (itemCategoryId && String(category?._id) === itemCategoryId) {
        return true;
      }
      if (!fallbackCategoryLabel) {
        return false;
      }
      const name = String(category?.name || "").trim().toLowerCase();
      const abbr = String(category?.abbr || "").trim().toLowerCase();
      const label = fallbackCategoryLabel.toLowerCase();
      return name === label || abbr === label;
    });

    const nextFormState = {
      sku: item.sku || "",
      name: item.name || "",
      image: item.image || "",
      mainImage: item.productImage || "",
      labelImage: item.labelImage || "",
      boxImage: item.boxImage || "",
      category: matchedCategory?.name || fallbackCategoryLabel,
      categoryId: matchedCategory?._id
        ? String(matchedCategory._id)
        : itemCategoryId,
      categoryLabel: matchedCategory?.name || fallbackCategoryLabel,
      categoryAbbr: matchedCategory?.abbr || fallbackCategoryAbbr,
      vendor: item.vendor || "",
      unit: item.unit || "each",
      cost: item.cost?.toString() || "",
      price: item.price?.toString() || "",
      retailPricePerBox: item.retailPricePerBox?.toString() || "",
      contractorPalletPrice: item.contractorPalletPrice?.toString() || "",
      contractorMinPallets:
        item.contractorMinPallets !== undefined && item.contractorMinPallets !== null
          ? item.contractorMinPallets.toString()
          : "1",
      remnantPricePerSqFt: item.remnantPricePerSqFt?.toString() || "",
      quantityOnHand: item.quantityOnHand?.toString() || "",
      palletsOnHand: item.palletsOnHand?.toString() || "",
      reorderLevel: item.reorderLevel?.toString() || "",
      sqFtPerBox:
        item.sqFtPerBox !== undefined && item.sqFtPerBox !== null
          ? item.sqFtPerBox.toString()
          : "",
      boxesPerPallet:
        item.boxesPerPallet !== undefined && item.boxesPerPallet !== null
          ? item.boxesPerPallet.toString()
          : "",
      location: item.location || "",
      notes: item.notes || "",
      marketplaceEnabled: Boolean(item.marketplaceEnabled),
      isRemnant: Boolean(item.isRemnant),
    };
    setFormState(nextFormState);
    setFormBaseline(buildFormSnapshot(nextFormState));
    setSelectedImageKey("image");
    setActiveImageMenuKey("");
    setShowForm(true);
    setImageFilenames({});
    setShowAdvancedFields(false);
    setViewItem(null);
  };

  const openView = (item) => {
    setViewItem(item);
  };

  const viewFieldGroups = useMemo(() => {
    if (!viewItem) {
      return { filled: [], empty: [], notes: "" };
    }

    const textOrNull = (value) => {
      const text = String(value ?? "").trim();
      return text || null;
    };
    const numberOrZero = (value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : 0;
    };
    const optionalNumberText = (value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? String(parsed) : null;
    };
    const optionalCurrency = (value, suffix = "") => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? `${formatCurrency(parsed)}${suffix}` : null;
    };

    const fields = [
      { label: "SKU", value: textOrNull(viewItem.sku) },
      { label: "Category", value: textOrNull(viewItem.categoryLabel || viewItem.category) },
      { label: "Vendor", value: textOrNull(viewItem.vendor) },
      { label: "Unit", value: textOrNull(viewItem.unit) || "each" },
      { label: "Status", value: getStatusLabel(viewItem) },
      { label: "Quantity", value: String(numberOrZero(viewItem.quantityOnHand)) },
      { label: "Pallet count", value: String(numberOrZero(viewItem.palletsOnHand)) },
      { label: "Reorder", value: String(numberOrZero(viewItem.reorderLevel)) },
      { label: "Cost", value: formatCurrency(viewItem.cost) },
      { label: "Price", value: formatCurrency(viewItem.price) },
      { label: "Sq ft per box", value: optionalNumberText(viewItem.sqFtPerBox) },
      { label: "Boxes per pallet", value: optionalNumberText(viewItem.boxesPerPallet) },
      { label: "Marketplace enabled", value: viewItem.marketplaceEnabled ? "Enabled" : "Disabled" },
      { label: "Retail price per box", value: optionalCurrency(viewItem.retailPricePerBox) },
      { label: "Contractor pallet price", value: optionalCurrency(viewItem.contractorPalletPrice) },
      { label: "Contractor min pallets", value: optionalNumberText(viewItem.contractorMinPallets) },
      { label: "Remnant price per sq ft", value: optionalCurrency(viewItem.remnantPricePerSqFt, "/sf") },
      { label: "Is remnant", value: viewItem.isRemnant ? "Yes" : "No" },
      { label: "Location", value: textOrNull(viewItem.location) },
    ];

    const filled = fields.filter((field) => field.value !== null);
    const empty = fields.filter((field) => field.value === null);

    return {
      filled,
      empty,
      notes: textOrNull(viewItem.notes),
    };
  }, [viewItem]);

  const selectedImageOption =
    INVENTORY_IMAGE_OPTIONS.find((option) => option.key === selectedImageKey) ||
    INVENTORY_IMAGE_OPTIONS[0];
  const selectedImageValue = String(formState[selectedImageOption.key] || "").trim();

  const handleArchive = async (id) => {
    setError("");
    setFeedback("");
    try {
      await inventoryService.archiveInventoryItem(id);
      setFeedback("Item archived");
      handleRefresh();
    } catch (err) {
      setError(err?.message || "Unable to archive item");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this inventory item?")) {
      return;
    }
    setError("");
    setFeedback("");
    try {
      await inventoryService.deleteInventoryItem(id);
      setFeedback("Item deleted");
      setItems((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setError(err?.message || "Unable to delete item");
    }
  };

  const handleAdjust = async (id, delta) => {
    if (!delta) {
      return;
    }
    setError("");
    setFeedback("");
    try {
      const updated = await inventoryService.adjustInventoryQuantity(id, delta);
      setItems((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
      setFeedback("Quantity adjusted");
    } catch (err) {
      setError(err?.message || "Unable to adjust quantity");
    }
  };

  const handleManualAdjust = (id) => {
    const raw = adjustValues[id];
    if (!raw) {
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      setError("Enter a valid adjustment");
      return;
    }
    handleAdjust(id, parsed);
    setAdjustValues((prev) => ({ ...prev, [id]: "" }));
  };

  const SidebarComponent = () => (
    <Sidebar
      name={name}
      email={email}
      roleLabel={roleLabel}
      links={buildDashboardSidebarLinks(path, lowerRoles)}
      onNavigate={(href) => navigate(href)}
      onLogout={() =>
        logout?.().finally(() => {
          navigate("/login", { replace: true });
        })
      }
    />
  );

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
      <div className="dashboard-header">
        <h1>Inventory</h1>
        <p className="muted">Track stock, highlight low quantities, and adjust on the fly.</p>
      </div>

      {error && (
        <p className="muted" style={{ color: "#f87171" }}>
          {error}
        </p>
      )}
      {feedback && !error && (
        <p className="muted" style={{ color: "#4ade80" }}>
          {feedback}
        </p>
      )}

      <section className="dashboard-grid page-grid--single">
        <div
          className="panel panel--full-width"
          style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}
        >
          <DashboardToolbar
            controls={
              <>
                <button
                  type="button"
                  className="btn admin-back-btn admin-cta--small toolbar-action"
                  onClick={() => navigate(-1)}
                  title="Back"
                  aria-label="Go back"
                >
                  <span aria-hidden="true">{"\u21A9"}</span>
                  <span>Back</span>
                </button>
                <h3 className="dashboard-toolbar-title" style={{ margin: 0 }}>
                  
                </h3>
                <input
                  type="search"
                  className="list-filter"
                  placeholder="Search name, SKU, vendor"
                  aria-label="Search inventory"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </>
            }
            actions={
              <>
                <button
                  type="button"
                  className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                  onClick={openForm}
                  aria-label="Add inventory item"
                  title="Add item"
                >
                  <span aria-hidden="true">+</span>
                  <span>Item</span>
                </button>
                <button
                  type="button"
                  className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                  onClick={handleRefresh}
                  aria-label="Refresh inventory"
                  title="Refresh inventory"
                >
                  <span aria-hidden="true">
                    <svg
                      viewBox="0 0 20 20"
                      width="12"
                      height="12"
                      fill="currentColor"
                      style={{ display: "block" }}
                    >
                      <path d="M10 3a7 7 0 1 1-6.32 4H2.5a.75.75 0 0 1 0-1.5h3.25a.75.75 0 0 1 .75.75V8.5a.75.75 0 0 1-1.5 0V7.5A5.5 5.5 0 1 0 10 4.5a.75.75 0 0 1 0-1.5z" />
                    </svg>
                  </span>
                  <span>Refresh</span>
                </button>
              </>
            }
          />

          {error && (
            <p className="muted" style={{ color: "#f87171" }}>
              {error}
            </p>
          )}
          {feedback && !error && (
            <p className="muted" style={{ color: "#4ade80" }}>
              {feedback}
            </p>
          )}

          <div className="inventory-toolbar-subline panel-toolbar-subline">
            <select
              className="list-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Inventory status"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              className="list-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Category filter"
            >
              <option value="">All categories</option>
              {categoryOptions.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <select
              className="list-select"
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              aria-label="Vendor filter"
            >
              <option value="">All vendors</option>
              {vendorOptions.map((vendor) => (
                <option key={vendor} value={vendor}>
                  {vendor}
                </option>
              ))}
            </select>
            <select
              className="list-select"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value)}
              aria-label="Sort inventory"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="panel-body panel-body--scroll">
            {loading && <p className="muted">Loading inventory.</p>}
            {!loading && !items.length && (
              <p className="muted">No items match the selected filters.</p>
            )}

            {!!items.length && (
              <div className="inventory-list">
                {items.map((item) => {
                  const lowStock =
                    !item.archived && item.quantityOnHand <= (item.reorderLevel ?? 0);
                  const imageUrl = getInventoryImageUrl(item);
                  return (
                    <div
                      key={item._id}
                      className={`customer-row inventory-row${lowStock ? " inventory-row--low-stock" : ""}${
                        item.archived ? " inventory-row--archived" : ""
                      }`}
                    >
                      <div className="customer-main" style={{ minWidth: 0 }}>
                        <div className="inventory-row-thumb" aria-hidden="true">
                          {imageUrl ? (
                            <img
                              src={imageUrl}
                              alt=""
                              loading="lazy"
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                                const fallback = event.currentTarget.nextElementSibling;
                                if (fallback) fallback.style.display = "inline-flex";
                              }}
                            />
                          ) : null}
                          <span
                            className="inventory-row-thumb-fallback"
                            style={{ display: imageUrl ? "none" : "inline-flex" }}
                          >
                            {getInventoryInitial(item)}
                          </span>
                        </div>
                        <span
                          className="customer-name"
                          title={item.name || "Inventory item"}
                        >
                          {item.name || "Inventory item"}
                        </span>
                        <div className="inventory-row-meta">
                          <span className="inventory-row-quantity">
                            Qty {item.quantityOnHand ?? 0}
                          </span>
                          <span>Pallets {item.palletsOnHand ?? 0}</span>
                          {item.sqFtPerBox ? <span>{item.sqFtPerBox} sf/box</span> : null}
                          {item.marketplaceEnabled ? (
                            <span className="inventory-chip">Marketplace</span>
                          ) : null}
                          {item.category && <span>{item.category}</span>}
                          {item.vendor && <span>{item.vendor}</span>}
                          {item.location && <span>{item.location}</span>}
                          {item.reorderLevel > 0 && <span>Reorder {item.reorderLevel}</span>}
                          {lowStock && (
                            <span className="inventory-chip inventory-chip--low">
                              Low stock
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="customer-actions inventory-row-actions">
                        <button
                          type="button"
                          className="action-btn action-btn--small"
                          onClick={() => openView(item)}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className="action-btn action-btn--small"
                          onClick={() => startEditing(item)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="action-btn action-btn--danger action-btn--small"
                          onClick={() => handleDelete(item._id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
        </div>
      </div>

      {showForm && (
        <div
          className="admin-popup admin-popup--lg admin-popup--visible"
          style={{
            opacity: 1,
            pointerEvents: "auto",
          }}
        >
          <div ref={popupPanelRef} className="admin-popup__panel" style={popupPanelStyle}>
          {popupHeaderDividerStyle ? <div aria-hidden="true" style={popupHeaderDividerStyle} /> : null}
          {popupFooterDividerStyle ? <div aria-hidden="true" style={popupFooterDividerStyle} /> : null}
          <div
            className="admin-popup__header"
            style={popupHeaderDividerStyle ? { borderBottomColor: "transparent" } : undefined}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.7rem",
                flexWrap: "nowrap",
                minWidth: 0,
                width: "100%",
              }}
            >
              <h4
                style={{
                  margin: 0,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  minWidth: 0,
                  maxWidth: "60%",
                }}
              >
                {popupTitleText}
              </h4>
              <PopupHeaderEditorToggle
                pageId={PAGE_IDS.INVENTORY_POPUP_SETTINGS}
                adapter={inventoryPopupEditorAdapter}
                modalProps={{
                  defaultPageId: inventoryPageEditorMeta.pageId,
                  sourcePageId: inventoryPageEditorMeta.sourcePageId,
                }}
              />
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  fontSize: "0.78rem",
                  color: "hsl(var(--color-muted))",
                  whiteSpace: "nowrap",
                }}
              >
                <input
                  type="checkbox"
                  checked={showDevSettings}
                  onChange={(event) => {
                    setShowDevSettings(event.target.checked);
                  }}
                />
                <span>Admin settings</span>
              </label>
            </div>
            <button
              ref={popupCloseButtonRef}
              type="button"
              className="admin-popup__close"
              style={{
                ...(popupCloseStyle || {}),
                display: "grid",
                placeItems: "center",
                padding: 0,
                lineHeight: 1,
              }}
              onClick={closeForm}
              aria-label="Close inventory form"
              title="Close"
            >
              ×
            </button>
          </div>
          <div className="admin-popup__body" ref={popupBodyRef} style={popupBodyStyle}>
            <form
              className="inventory-form admin-popup__form"
              onSubmit={handleSubmit}
              style={{
                minHeight: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
              }}
            >
            <div
              className="inventory-form-grid"
              style={{
                flex: "1 1 auto",
                minHeight: 0,
                overflowY: "auto",
                gridTemplateColumns:
                  gridMode === "fixed"
                    ? `repeat(${gridColumns}, minmax(0, 1fr))`
                    : `repeat(auto-fit, minmax(${gridMinWidth}px, 1fr))`,
                gridAutoFlow: gridAutoFlow,
                alignItems: gridAlignItems,
                justifyItems: gridJustifyItems,
                columnGap: `${gridGap}px`,
                rowGap: `${gridRowGap}px`,
                gridAutoRows: `minmax(${Math.max(36, Number(gridCellMinHeight) || 36)}px, auto)`,
                gridTemplateRows: gridRows > 0 ? `repeat(${gridRows}, minmax(0, auto))` : undefined,
                backgroundImage: showGridOverlay
                  ? `linear-gradient(to right, hsl(var(--color-primary) / ${Math.max(
                      0,
                      Math.min(100, gridOverlayOpacity)
                    ) / 100}) 1px, transparent 1px), linear-gradient(to bottom, hsl(var(--color-primary) / ${Math.max(
                      0,
                      Math.min(100, gridOverlayOpacity)
                    ) / 100}) 1px, transparent 1px)`
                  : undefined,
                backgroundSize: showGridOverlay
                  ? `${Math.max(24, gridMode === "fixed" ? 120 : gridMinWidth + gridGap)}px ${Math.max(24, 42 + gridRowGap)}px`
                  : undefined,
                borderRadius: showGridOverlay || gridPadding > 0 ? "8px" : undefined,
                padding: `${gridPadding}px`,
              }}
            >
              <label {...getDraggableFieldProps("sku")}>
                <span>{getFieldLabel("sku", "SKU")}</span>
                <input
                  type="text"
                  value={formState.sku}
                  onChange={(e) => handleFormChange("sku", e.target.value)}
                  {...getFieldInputProps("sku", "SKU", true)}
                  style={getFieldControlStyle("sku")}
                />
              </label>
              <label {...getDraggableFieldProps("name")}>
                <span>{getFieldLabel("name", "Name")}</span>
                <input
                  type="text"
                  value={formState.name}
                  onChange={(e) => handleFormChange("name", e.target.value)}
                  {...getFieldInputProps("name", "Name", true)}
                  style={getFieldControlStyle("name")}
                />
              </label>
              <div {...getDraggableFieldProps("images", { gridRow: "span 2" })}>
                <span>{getFieldLabel("images", "Images")}</span>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(64px, 96px)",
                    gap: "0.55rem",
                    marginTop: "0.3rem",
                  }}
                >
                  <div style={{ display: "grid", gap: "0.3rem", justifyItems: "start", position: "relative" }}>
                    <div style={{ display: "flex", alignItems: "stretch", gap: "0.35rem" }}>
                      <div
                        className="auth-thumbnail-button relative flex w-16 items-center justify-center rounded-lg overflow-hidden border bg-transparent cursor-pointer"
                        style={{ borderColor: "hsl(var(--color-text) / 0.35)", minHeight: "4rem", height: "100%" }}
                        onClick={() => {
                          if (selectedImageValue) {
                            setActiveImageMenuKey((prev) =>
                              prev === selectedImageOption.key ? "" : selectedImageOption.key
                            );
                            return;
                          }
                          inventoryImageInputRefs.current[selectedImageOption.key]?.click();
                        }}
                        aria-label={selectedImageValue ? `Edit ${selectedImageOption.label}` : `Add ${selectedImageOption.label}`}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            if (selectedImageValue) {
                              setActiveImageMenuKey((prev) =>
                                prev === selectedImageOption.key ? "" : selectedImageOption.key
                              );
                              return;
                            }
                            inventoryImageInputRefs.current[selectedImageOption.key]?.click();
                          }
                        }}
                      >
                        {selectedImageValue ? (
                          <img
                            src={selectedImageValue}
                            alt={`${selectedImageOption.label} preview`}
                            className="h-full w-full object-cover rounded-md"
                          />
                        ) : (
                          <p className="m-0 text-[9px] text-muted text-center px-1">Click to add image.</p>
                        )}
                        {selectedImageValue && activeImageMenuKey === selectedImageOption.key ? (
                          <div
                            style={{
                              position: "absolute",
                              inset: 0,
                              zIndex: 20,
                              display: "grid",
                              alignContent: "center",
                              justifyItems: "center",
                              gap: "0.2rem",
                              padding: "0.25rem",
                              background: "hsl(var(--color-bg) / 0.58)",
                            }}
                            onClick={(event) => {
                              event.stopPropagation();
                              setActiveImageMenuKey("");
                            }}
                          >
                            <button
                              type="button"
                              className="btn action-btn action-btn--small"
                              style={{
                                width: "100%",
                                padding: "0.15rem 0.2rem",
                                fontSize: "0.6rem",
                                background: "hsl(var(--color-surface) / 0.45)",
                                border: "1px solid hsl(var(--color-text) / 0.28)",
                              }}
                              onClick={() => {
                                setImagePreview({
                                  src: selectedImageValue,
                                  label: selectedImageOption.label,
                                });
                                setActiveImageMenuKey("");
                              }}
                            >
                              View
                            </button>
                            <button
                              type="button"
                              className="btn action-btn action-btn--small"
                              style={{
                                width: "100%",
                                padding: "0.15rem 0.2rem",
                                fontSize: "0.6rem",
                                background: "hsl(var(--color-surface) / 0.45)",
                                border: "1px solid hsl(var(--color-text) / 0.28)",
                              }}
                              onClick={() => {
                                setActiveImageMenuKey("");
                                inventoryImageInputRefs.current[selectedImageOption.key]?.click();
                              }}
                            >
                              Update
                            </button>
                            <button
                              type="button"
                              className="btn action-btn action-btn--small"
                              style={{
                                width: "100%",
                                padding: "0.15rem 0.2rem",
                                fontSize: "0.6rem",
                                background: "hsl(var(--color-surface) / 0.45)",
                                border: "1px solid hsl(var(--color-text) / 0.28)",
                              }}
                              onClick={() => {
                                handleFormChange(selectedImageOption.key, "");
                                setImageFilenames((prev) => ({ ...prev, [selectedImageOption.key]: "" }));
                                setActiveImageMenuKey("");
                              }}
                            >
                              Remove
                            </button>
                          </div>
                        ) : null}
                      </div>
                      <div style={{ display: "grid", gap: "0.25rem" }}>
                        {INVENTORY_IMAGE_OPTIONS.map((option) => {
                          const selected = selectedImageOption.key === option.key;
                          const optionHasImage = String(formState[option.key] || "").trim() !== "";
                          return (
                            <button
                              key={option.key}
                              type="button"
                              className="btn action-btn action-btn--small"
                              style={{
                                minWidth: "6.25rem",
                                padding: "0.15rem 0.6rem",
                                fontSize: "0.62rem",
                                borderRadius: "999px",
                                opacity: selected ? 1 : 0.9,
                                background: optionHasImage ? "var(--status-success-bg)" : "var(--status-danger-bg)",
                                color: optionHasImage ? "var(--status-success-text)" : "var(--status-danger-text)",
                                border: selected
                                  ? optionHasImage
                                    ? "1px solid var(--status-success-border)"
                                    : "1px solid var(--status-danger-border)"
                                  : "1px solid transparent",
                                justifyContent: "center",
                              }}
                              onClick={() => {
                                setSelectedImageKey(option.key);
                                setActiveImageMenuKey("");
                              }}
                            >
                              {optionHasImage ? option.label : `+ ${option.label}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    {INVENTORY_IMAGE_OPTIONS.map((option) => (
                      <input
                        key={option.key}
                        ref={(node) => {
                          inventoryImageInputRefs.current[option.key] = node;
                        }}
                        type="file"
                        accept="image/*"
                        className="inventory-upload-field-input"
                        onChange={(event) => handleImageUpload(option.key, event)}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <label {...getDraggableFieldProps("category")}>
                <span>{getFieldLabel("category", "Category")}</span>
                <select
                  className="form-input"
                  value={formState.categoryId || ""}
                  onChange={(e) => handleCategorySelect(e.target.value)}
                  required={getFieldInputProps("category", "Select category", true).required}
                  style={getFieldControlStyle("category")}
                >
                  <option value="">
                    {categoriesLoading
                      ? "Loading categoriesâ€¦"
                      : getFieldInputProps("category", "Select category", true).placeholder}
                  </option>
                  {categories.map((category) => (
                    <option key={category._id} value={category._id}>
                      {category.abbr ? `${category.abbr} â€” ${category.name}` : category.name}
                      {!category.active ? " (inactive)" : ""}
                    </option>
                  ))}
                </select>
                {categoriesError ? <p className="form-error">{categoriesError}</p> : null}
              </label>
              <label {...getDraggableFieldProps("vendor")}>
                <span>{getFieldLabel("vendor", "Vendor")}</span>
                <input
                  type="text"
                  value={formState.vendor}
                  onChange={(e) => handleFormChange("vendor", e.target.value)}
                  {...getFieldInputProps("vendor", "Vendor")}
                  style={getFieldControlStyle("vendor")}
                />
              </label>
              <label {...getDraggableFieldProps("cost")}>
                <span>{getFieldLabel("cost", "Cost")}</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formState.cost}
                  onChange={(e) => handleFormChange("cost", e.target.value)}
                  {...getFieldInputProps("cost", "Cost", true)}
                  style={getFieldControlStyle("cost")}
                />
              </label>
              <label {...getDraggableFieldProps("price")}>
                <span>{getFieldLabel("price", "Price")}</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formState.price}
                  onChange={(e) => handleFormChange("price", e.target.value)}
                  {...getFieldInputProps("price", "Price")}
                  style={getFieldControlStyle("price")}
                />
              </label>
              <label
                {...getDraggableFieldProps("marketplaceEnabled", {
                  display: "flex",
                  alignItems: "center",
                  gap: "0.35rem",
                })}
              >
                <input
                  type="checkbox"
                  checked={formState.marketplaceEnabled}
                  onChange={(e) => handleFormChange("marketplaceEnabled", e.target.checked)}
                />
                <span>{getFieldLabel("marketplaceEnabled", "Marketplace enabled")}</span>
              </label>

              <label {...getDraggableFieldProps("quantity")}>
                <span>{getFieldLabel("quantity", "Quantity")}</span>
                <input
                  type="number"
                  min="0"
                  value={formState.quantityOnHand}
                  onChange={(e) => handleFormChange("quantityOnHand", e.target.value)}
                  {...getFieldInputProps("quantity", "Quantity")}
                  style={getFieldControlStyle("quantity")}
                />
              </label>
              <label {...getDraggableFieldProps("reorder")}>
                <span>{getFieldLabel("reorder", "Reorder")}</span>
                <input
                  type="number"
                  min="0"
                  value={formState.reorderLevel}
                  onChange={(e) => handleFormChange("reorderLevel", e.target.value)}
                  {...getFieldInputProps("reorder", "Reorder level")}
                  style={getFieldControlStyle("reorder")}
                />
              </label>
              <label {...getDraggableFieldProps("palletsOnHand")}>
                <span>{getFieldLabel("palletsOnHand", "Pallet count")}</span>
                <input
                  type="number"
                  min="0"
                  value={formState.palletsOnHand}
                  onChange={(e) => handleFormChange("palletsOnHand", e.target.value)}
                  {...getFieldInputProps("palletsOnHand", "Pallet count")}
                  style={getFieldControlStyle("palletsOnHand")}
                />
              </label>
              <label {...getDraggableFieldProps("location")}>
                <span>{getFieldLabel("location", "Location")}</span>
                <input
                  type="text"
                  value={formState.location}
                  onChange={(e) => handleFormChange("location", e.target.value)}
                  {...getFieldInputProps("location", "Location")}
                  style={getFieldControlStyle("location")}
                />
              </label>
              <label {...getDraggableFieldProps("notes")}>
                <span>{getFieldLabel("notes", "Notes")}</span>
                <input
                  type="text"
                  value={formState.notes}
                  onChange={(e) => handleFormChange("notes", e.target.value)}
                  {...getFieldInputProps("notes", "Notes")}
                  style={getFieldControlStyle("notes")}
                />
              </label>
              {showAdvancedFields && (
                <>
                  <label {...getDraggableFieldProps("unit")}>
                    <span>{getFieldLabel("unit", "Unit")}</span>
                    <input
                      type="text"
                      value={formState.unit}
                      onChange={(e) => handleFormChange("unit", e.target.value)}
                      {...getFieldInputProps("unit", "Unit (each, sqft, roll)")}
                      style={getFieldControlStyle("unit")}
                    />
                  </label>
                  <label {...getDraggableFieldProps("retailPricePerBox")}>
                    <span>{getFieldLabel("retailPricePerBox", "Retail price per box")}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formState.retailPricePerBox}
                      onChange={(e) => handleFormChange("retailPricePerBox", e.target.value)}
                      {...getFieldInputProps("retailPricePerBox", "Retail price per box")}
                      style={getFieldControlStyle("retailPricePerBox")}
                    />
                  </label>
                  <label {...getDraggableFieldProps("contractorPalletPrice")}>
                    <span>{getFieldLabel("contractorPalletPrice", "Contractor pallet price")}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formState.contractorPalletPrice}
                      onChange={(e) => handleFormChange("contractorPalletPrice", e.target.value)}
                      {...getFieldInputProps("contractorPalletPrice", "Contractor pallet price")}
                      style={getFieldControlStyle("contractorPalletPrice")}
                    />
                  </label>
                  <label {...getDraggableFieldProps("contractorMinPallets")}>
                    <span>{getFieldLabel("contractorMinPallets", "Contractor min pallets")}</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={formState.contractorMinPallets}
                      onChange={(e) => handleFormChange("contractorMinPallets", e.target.value)}
                      {...getFieldInputProps("contractorMinPallets", "Contractor min pallets")}
                      style={getFieldControlStyle("contractorMinPallets")}
                    />
                  </label>
                  <label {...getDraggableFieldProps("remnantPricePerSqFt")}>
                    <span>{getFieldLabel("remnantPricePerSqFt", "Remnant price per sq ft")}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formState.remnantPricePerSqFt}
                      onChange={(e) => handleFormChange("remnantPricePerSqFt", e.target.value)}
                      {...getFieldInputProps("remnantPricePerSqFt", "Remnant price per sq ft")}
                      style={getFieldControlStyle("remnantPricePerSqFt")}
                    />
                  </label>
                  <label {...getDraggableFieldProps("sqFtPerBox")}>
                    <span>{getFieldLabel("sqFtPerBox", "Sq ft per box")}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formState.sqFtPerBox}
                      onChange={(e) => handleFormChange("sqFtPerBox", e.target.value)}
                      {...getFieldInputProps("sqFtPerBox", "Sq ft per box")}
                      style={getFieldControlStyle("sqFtPerBox")}
                    />
                  </label>
                  <label {...getDraggableFieldProps("boxesPerPallet")}>
                    <span>{getFieldLabel("boxesPerPallet", "Boxes per pallet")}</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={formState.boxesPerPallet}
                      onChange={(e) => handleFormChange("boxesPerPallet", e.target.value)}
                      {...getFieldInputProps("boxesPerPallet", "Boxes per pallet")}
                      style={getFieldControlStyle("boxesPerPallet")}
                    />
                  </label>
                  <label
                    {...getDraggableFieldProps("isRemnant", {
                      display: "flex",
                      alignItems: "center",
                      gap: "0.35rem",
                    })}
                  >
                    <input
                      type="checkbox"
                      checked={formState.isRemnant}
                      onChange={(e) => handleFormChange("isRemnant", e.target.checked)}
                    />
                    <span>{getFieldLabel("isRemnant", "Is remnant")}</span>
                  </label>
                </>
              )}
            </div>
            <button
              ref={popupSubmitRef}
              className="btn auth-submit admin-submit-btn"
              type="submit"
              style={popupSubmitStyle}
            >
              {popupSubmitText}
            </button>
            <div style={popupUnsavedStyle}>Unsaved changes: {unsavedChangeCount}</div>
          </form>
          </div>
          </div>
        </div>
      )}
      {showForm && showDevSettings ? (
        <div
          className="admin-popup admin-popup--sm admin-popup--visible admin-popup--stacked"
          style={{ opacity: 1, pointerEvents: "auto" }}
        >
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>Popup settings</h4>
                <PopupHeaderEditorToggle
                  pageId={PAGE_IDS.INVENTORY_POPUP_SETTINGS}
                  adapter={inventoryPopupEditorAdapter}
                  modalProps={{
                    defaultPageId: inventoryPageEditorMeta.pageId,
                    sourcePageId: inventoryPageEditorMeta.sourcePageId,
                  }}
                />
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => {
                  setShowDevSettings(false);
                }}
                aria-label="Close popup settings"
                title="Close"
              >
                X
              </button>
            </div>
            <div className="admin-popup__body">
              <div style={{ display: "grid", gap: "0.55rem" }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                  <input
                    type="checkbox"
                    checked={enableFieldDrag}
                    onChange={(event) => setEnableFieldDrag(event.target.checked)}
                  />
                  <span>Make elements draggable</span>
                </label>
                <label style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                  <input
                    type="checkbox"
                    checked={enableFieldResize}
                    onChange={(event) => setEnableFieldResize(event.target.checked)}
                  />
                  <span>Make elements sizable</span>
                </label>
                <button
                  type="button"
                  className="action-btn action-btn--small"
                  onClick={() => {
                    setFieldOrder(INVENTORY_FORM_FIELD_ORDER);
                    setHiddenFields({});
                    setFieldSizes({});
                    setFieldPlacement({});
                    setFieldEditorConfig({});
                    setGridMode(INVENTORY_GRID_MODE_DEFAULT);
                    setGridColumns(INVENTORY_GRID_COLUMNS_DEFAULT);
                    setGridMinWidth(INVENTORY_GRID_MIN_WIDTH_DEFAULT);
                    setGridGap(INVENTORY_GRID_GAP_DEFAULT);
                    setGridRowGap(INVENTORY_GRID_ROW_GAP_DEFAULT);
                    setGridRows(INVENTORY_GRID_ROWS_DEFAULT);
                    setGridAutoFlow(INVENTORY_GRID_AUTO_FLOW_DEFAULT);
                    setGridAlignItems(INVENTORY_GRID_ALIGN_ITEMS_DEFAULT);
                    setGridJustifyItems(INVENTORY_GRID_JUSTIFY_ITEMS_DEFAULT);
                    setGridPadding(INVENTORY_GRID_PADDING_DEFAULT);
                    setGridCellMinHeight(INVENTORY_GRID_CELL_MIN_HEIGHT_DEFAULT);
                    setGridOverlayOpacity(INVENTORY_GRID_OVERLAY_OPACITY_DEFAULT);
                    setShowGridOverlay(false);
                  }}
                  style={{ justifySelf: "start" }}
                >
                  Reset layout
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {viewItem && (
        <div className="admin-popup admin-popup--md admin-popup--visible" style={{ opacity: 1, pointerEvents: "auto" }}>
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>{viewItem.name || "Inventory item"}</h4>
                <PopupHeaderEditorToggle
                  pageId={PAGE_IDS.INVENTORY_ITEM_VIEW}
                  adapter={inventoryPopupEditorAdapter}
                  modalProps={{
                    defaultPageId: inventoryPageEditorMeta.pageId,
                    sourcePageId: inventoryPageEditorMeta.sourcePageId,
                  }}
                />
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => setViewItem(null)}
                aria-label="Close inventory view"
                title="Close"
              >
                ?
              </button>
            </div>
            <div className="admin-popup__body">
            <div className="inventory-view-grid">
            <div>
              <strong>Image</strong>
              {viewItem.image ? (
                <img
                  src={viewItem.image}
                  alt={viewItem.name || "Inventory"}
                  style={{
                    width: "100%",
                    maxWidth: "140px",
                    height: "88px",
                    marginTop: "0.4rem",
                    objectFit: "cover",
                    borderRadius: "8px",
                    border: "1px solid rgba(255,255,255,0.15)",
                  }}
                />
              ) : (
                <p className="muted">Not set</p>
              )}
            </div>
            {viewFieldGroups.filled.map((field) => (
              <div key={`filled-${field.label}`}>
                <strong>{field.label}</strong>
                <p className="muted">{field.value}</p>
              </div>
            ))}
            {viewFieldGroups.empty.length ? (
              <p
                className="muted inventory-view-notes"
                style={{ margin: 0, padding: "0.2rem 0.1rem 0" }}
              >
                Empty fields
              </p>
            ) : null}
            {viewFieldGroups.empty.map((field) => (
              <div
                key={`empty-${field.label}`}
                style={{ opacity: 0.78, borderStyle: "dashed" }}
              >
                <strong>{field.label}</strong>
                <p className="muted">Not set</p>
              </div>
            ))}
            <div className="inventory-view-notes">
              <strong>Notes</strong>
              <p className="muted">{viewFieldGroups.notes || "No notes"}</p>
            </div>
          </div>
            </div>
            <div className="admin-popup__footer">
              <button
                type="button"
                className="btn action-btn"
                onClick={() => {
                  startEditing(viewItem);
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setViewItem(null)}
              >X</button>
            </div>
          </div>
        </div>
      )}
      {imagePreview?.src ? (
        <div className="admin-popup admin-popup--md admin-popup--visible" style={{ opacity: 1, pointerEvents: "auto" }}>
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>{imagePreview.label || "Image preview"}</h4>
                <PopupHeaderEditorToggle
                  pageId={PAGE_IDS.INVENTORY_IMAGE_PREVIEW}
                  adapter={inventoryPopupEditorAdapter}
                  modalProps={{
                    defaultPageId: inventoryPageEditorMeta.pageId,
                    sourcePageId: inventoryPageEditorMeta.sourcePageId,
                  }}
                />
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => setImagePreview(null)}
                aria-label="Close image preview"
                title="Close"
              >
                X
              </button>
            </div>
            <div className="admin-popup__body" style={{ textAlign: "center" }}>
              <img
                src={imagePreview.src}
                alt={imagePreview.label || "Image preview"}
                style={{
                  width: "100%",
                  maxWidth: "520px",
                  maxHeight: "70vh",
                  objectFit: "contain",
                  borderRadius: "10px",
                  border: "1px solid hsl(var(--color-text) / 0.25)",
                }}
              />
            </div>
          </div>
        </div>
      ) : null}

</>
  );
}






