import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AppModal from "../components/layout/AppModal";
import DashboardToolbar from "../components/DashboardToolbar";
import FormField, { FIELD_CONTROL_CLASS } from "../components/layout/FormField";
import * as inventoryService from "../services/inventoryService";
import * as poService from "../services/purchaseOrderService";
import * as vendorService from "../services/vendorService";
import * as categoriesService from "../services/categoriesService";
import "../styles/dashboard.css";

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "ordered", label: "Ordered" },
  { value: "received", label: "Received" },
  { value: "cancelled", label: "Cancelled" },
];
const STATUS_THEME_STYLES = {
  draft: {
    background: "var(--status-warning-bg)",
    borderColor: "var(--status-warning-border)",
    color: "var(--status-warning-text)",
  },
  ordered: {
    background: "var(--accent-chip-bg)",
    borderColor: "var(--accent-chip-border)",
    color: "hsl(var(--color-accent))",
  },
  received: {
    background: "var(--status-success-bg)",
    borderColor: "var(--status-success-border)",
    color: "var(--status-success-text)",
  },
  cancelled: {
    background: "var(--status-danger-bg)",
    borderColor: "var(--status-danger-border)",
    color: "var(--status-danger-text)",
  },
};
const STATUS_PILLS = STATUS_OPTIONS;
const STATUS_FILTER_OPTIONS = [{ value: "all", label: "All statuses" }, ...STATUS_OPTIONS];
const ORDER_SORT_OPTIONS = [
  { value: "newest", label: "Sort by Newest" },
  { value: "oldest", label: "Sort by Oldest" },
  { value: "reference_asc", label: "Sort by Reference (A-Z)" },
  { value: "reference_desc", label: "Sort by Reference (Z-A)" },
];
const EMPTY_FORM = {
  vendor: "",
  status: "draft",
  notes: "",
  reference: "",
  items: [],
};

const DEFAULT_LINE_DRAFT = {
  inventoryItemId: "",
  categoryId: "",
  categoryLabel: "",
  snapshotSku: "",
  snapshotName: "",
  snapshotVendor: "",
  snapshotUnit: "",
  snapshotCategoryId: "",
  snapshotCategoryLabel: "",
  snapshotCategoryAbbr: "",
  snapshotCost: "0.00",
  snapshotPrice: "",
  palletQuantity: "0",
  quantity: "1",
  cost: "0.00",
  imageName: "",
  imageData: "",
};
const TEMP_ITEM_VALUE_PREFIX = "__temp_item__";

const BACK_BTN_CLASS = "btn admin-back-btn admin-cta--small toolbar-action";
const TOOLBAR_BTN_CLASS = "btn auth-submit admin-cta admin-cta--small toolbar-action";
const SECONDARY_BTN_CLASS =
  "action-btn action-btn--small";
const DANGER_BTN_CLASS =
  "action-btn action-btn--danger action-btn--small";
const MODAL_PRIMARY_BTN_CLASS =
  "btn admin-cta admin-cta--small";
const MODAL_SECONDARY_BTN_CLASS =
  "btn action-btn action-btn--small";
const MODAL_DANGER_BTN_CLASS =
  "btn action-btn action-btn--danger action-btn--small";
const COMPACT_CONTROL_CLASS = `${FIELD_CONTROL_CLASS} h-9 px-2.5 text-sm`;
const NO_SPINNER_CONTROL_CLASS = `${COMPACT_CONTROL_CLASS} no-spinner`;

const getOrderVendorId = (order) =>
  order?.vendor?._id || order?.vendor?.id || order?.vendorId || order?.vendor || "";

const formatCurrency = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    return "$0.00";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

const VALID_OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/;

const getInventoryItemId = (item) => {
  if (!item) return "";
  if (typeof item === "string") {
    return item.trim();
  }
  return String(item?._id || item?.id || "").trim();
};

const isValidObjectId = (value) =>
  VALID_OBJECT_ID_PATTERN.test(String(value || "").trim());

const slugifyValue = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");

const coerceLineItem = (line) => ({
  inventoryItemId: String(line?.inventoryItem?._id || line?.inventoryItem || "").trim(),
  categoryId: String(line?.categoryId || "").trim(),
  category: String(line?.category || "").trim(),
  snapshotSku: String(line?.snapshotSku || line?.sku || "").trim(),
  snapshotName: String(line?.snapshotName || line?.name || line?.product || "").trim(),
  snapshotVendor: String(line?.snapshotVendor || line?.vendor || "").trim(),
  snapshotUnit: String(line?.snapshotUnit || line?.unit || "").trim(),
  snapshotCategoryId: String(line?.snapshotCategoryId || line?.categoryId || "").trim(),
  snapshotCategoryLabel: String(
    line?.snapshotCategoryLabel || line?.categoryLabel || line?.category || ""
  ).trim(),
  snapshotCategoryAbbr: String(line?.snapshotCategoryAbbr || line?.categoryAbbr || "").trim(),
  snapshotCost: Number.isFinite(Number(line?.snapshotCost ?? line?.cost ?? 0))
    ? Number(line?.snapshotCost ?? line?.cost ?? 0).toFixed(2)
    : "0.00",
  snapshotPrice:
    line?.snapshotPrice !== undefined && line?.snapshotPrice !== null && Number.isFinite(Number(line?.snapshotPrice))
      ? Number(line?.snapshotPrice).toFixed(2)
      : line?.price !== undefined && line?.price !== null && Number.isFinite(Number(line?.price))
      ? Number(line?.price).toFixed(2)
      : "",
  palletQuantity: Number(line?.palletQuantity ?? line?.palletQty ?? 0).toString(),
  quantity: Number(line?.quantity ?? 0).toString(),
  cost: Number(line?.cost ?? 0).toFixed(2),
  imageName: String(line?.imageName || line?.image?.name || "").trim(),
  imageData: String(line?.imageData || line?.image?.data || line?.image || "").trim(),
});

const Spinner = ({ className = "h-4 w-4" }) => (
  <span
    className={`${className} animate-spin rounded-full border-2 border-current/25 border-t-current`.trim()}
    aria-hidden="true"
  />
);

export default function PurchaseOrdersPage({
  moduleTitle = "Purchase Orders",
  modulePath = "/dashboard/purchase-orders",
} = {}) {
  const moduleSingularLabel =
    moduleTitle === "Special Orders" ? "special order" : "purchase order";
  const modulePluralLabel =
    moduleTitle === "Special Orders" ? "special orders" : "purchase orders";
  const moduleShortLabel = moduleTitle === "Special Orders" ? "SO" : "PO";
  const navigate = useNavigate();
  const location = useLocation();
  const lineSelectRef = useRef(null);
  const quantityInputRef = useRef(null);
  const lineImageInputRef = useRef(null);

  const queryParams = useMemo(() => new URLSearchParams(location.search || ""), [location.search]);
  const vendorId = queryParams.get("vendor") || "";
  const queryPoId = queryParams.get("po") || "";
  const vendorScopedMode = Boolean(vendorId);

  const [orders, setOrders] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortKey, setSortKey] = useState("newest");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState("");
  const [pageSuccess, setPageSuccess] = useState("");
  const [formErrors, setFormErrors] = useState({});
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    vendor: "",
  });
  const [inventoryChoice, setInventoryChoice] = useState("");
  const tempLineOptions = useMemo(
    () =>
      form.items
        .map((line, index) => ({ line, index }))
        .filter(
          ({ line }) =>
            !getInventoryItemId(line.inventoryItem || line.inventoryItemId) &&
            (line.snapshotSku || line.sku || line.snapshotName)
        )
        .map(({ line, index }) => ({
          index,
          label:
            (line.snapshotName ||
              line.snapshotSku ||
              line.label ||
              line.category ||
              `Temp ${index + 1}`) || "",
        })),
    [form.items]
  );
  const [editingId, setEditingId] = useState(queryPoId || "");
  const [showEditor, setShowEditor] = useState(Boolean(queryPoId && !vendorScopedMode));

  const [addItemOpen, setAddItemOpen] = useState(false);
  const [lineDraft, setLineDraft] = useState(DEFAULT_LINE_DRAFT);
  const [lineDraftError, setLineDraftError] = useState("");
  const [categories, setCategories] = useState([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryAbbr, setNewCategoryAbbr] = useState("");
  const [newCategoryMeasurementAbbr, setNewCategoryMeasurementAbbr] = useState("SF");
  const [categoryModalError, setCategoryModalError] = useState("");
  const [categoryModalBusy, setCategoryModalBusy] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [newItemName, setNewItemName] = useState("");
  const [itemModalError, setItemModalError] = useState("");
  const categoryModalInputRef = useRef(null);
  const itemModalInputRef = useRef(null);
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageModalError, setImageModalError] = useState("");
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [editingLineIndex, setEditingLineIndex] = useState(-1);
  const [lineView, setLineView] = useState(null);
  const [lineToRemoveIndex, setLineToRemoveIndex] = useState(-1);
  const [orderToDelete, setOrderToDelete] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [viewingOrder, setViewingOrder] = useState(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState(null);
  const [openStatusMenuId, setOpenStatusMenuId] = useState("");
  const statusMenuRef = useRef(null);

  useEffect(() => {
    const id = getInventoryItemId(lineDraft.inventoryItem || lineDraft.inventoryItemId);
    if (id) {
      setInventoryChoice(id);
      return;
    }
    const snapshotKey =
      (lineDraft.snapshotSku || lineDraft.snapshotName || "")
        ? `${TEMP_ITEM_VALUE_PREFIX}${lineDraft.snapshotSku || lineDraft.snapshotName}`
        : "";
    setInventoryChoice(snapshotKey);
  }, [
    lineDraft.inventoryItem,
    lineDraft.inventoryItemId,
    lineDraft.snapshotSku,
    lineDraft.snapshotName,
  ]);

  const inventoryMap = useMemo(() => {
    const map = new Map();
    for (const item of inventoryItems) {
      const id = getInventoryItemId(item);
      if (!id) {
        continue;
      }
      map.set(id, item);
    }
    return map;
  }, [inventoryItems]);
  const vendorMap = useMemo(() => {
    const map = new Map();
    for (const vendor of vendors) {
      map.set(String(vendor._id), vendor);
    }
    return map;
  }, [vendors]);
  const sortedCategories = useMemo(() => {
    return [...categories].sort((a, b) => {
      const order = (a?.sortOrder ?? 0) - (b?.sortOrder ?? 0);
      if (order) return order;
      const nameA = String(a?.name || "").localeCompare(String(b?.name || ""), undefined, {
        sensitivity: "base",
      });
      return nameA;
    });
  }, [categories]);
  const activeCategoryOptions = useMemo(
    () => sortedCategories.filter((category) => category.active),
    [sortedCategories]
  );
  const categoryLookup = useMemo(() => {
    const map = new Map();
    for (const category of categories) {
      if (category?._id) {
        map.set(String(category._id), category);
      }
    }
    return map;
  }, [categories]);
  const findCategoryByLabel = useCallback(
    (value) => {
      const normalized = String(value || "").trim().toLowerCase();
      if (!normalized) return null;
      return sortedCategories.find((category) => {
        const name = String(category?.name || "").trim().toLowerCase();
        const abbr = String(category?.abbr || "").trim().toLowerCase();
        return name === normalized || abbr === normalized;
      });
    },
    [sortedCategories]
  );
  const refreshCategories = useCallback(async () => {
    try {
      const data = await categoriesService.listCategories();
      setCategories(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Unable to load categories", error);
    }
  }, []);

  useEffect(() => {
    if (lineDraft.categoryLabel && !lineDraft.categoryId) {
      const matched = findCategoryByLabel(lineDraft.categoryLabel);
      if (matched?._id) {
        setLineDraft((prev) => ({
          ...prev,
          categoryId: prev.categoryId || matched._id,
          categoryLabel: matched.name || prev.categoryLabel,
        }));
      }
    }
  }, [lineDraft.categoryLabel, lineDraft.categoryId, findCategoryByLabel]);
  const viewItems = useMemo(() => {
    if (!Array.isArray(viewingOrder?.items)) {
      return [];
    }
    return viewingOrder.items.map((line) => ({
      ...line,
      inventoryItemId: getInventoryItemId(line.inventoryItem || line.inventoryItemId),
    }));
  }, [viewingOrder]);
  const viewTotal = useMemo(() => {
    return viewItems.reduce((sum, line) => {
      const qty = Number(line.quantity);
      const cost = Number(line.cost);
      if (!Number.isFinite(qty) || !Number.isFinite(cost)) {
        return sum;
      }
      return sum + qty * cost;
    }, 0);
  }, [viewItems]);
  const viewPallets = useMemo(
    () =>
      viewItems.reduce((sum, line) => {
        const pallets = Number(line.palletQuantity);
        return sum + (Number.isFinite(pallets) ? pallets : 0);
      }, 0),
    [viewItems]
  );
  const viewQuantity = useMemo(
    () =>
      viewItems.reduce((sum, line) => {
        const qty = Number(line.quantity);
        return sum + (Number.isFinite(qty) ? qty : 0);
      }, 0),
    [viewItems]
  );
  const viewStatusValue = viewingOrder
    ? String(viewingOrder.status || "draft")
        .trim()
        .toLowerCase()
    : "draft";
  const viewStatusLabel = viewStatusValue.charAt(0).toUpperCase() + viewStatusValue.slice(1);
  const viewVendorName =
    viewingOrder?.vendor?.name ||
    vendorMap.get(String(getOrderVendorId(viewingOrder)))?.name ||
    "Vendor";
  const viewReference = String(viewingOrder?.reference || "").trim() || "Reference not set";
  const viewNotes = viewingOrder?.notes?.trim() || "None";
  const viewDate = viewingOrder?.createdAt
    ? new Date(viewingOrder.createdAt)
    : viewingOrder?.receivedAt
    ? new Date(viewingOrder.receivedAt)
    : null;
  const formattedViewDate = viewDate
    ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
        viewDate
      )
    : "Date unavailable";
  const viewCategoryLabel = useMemo(() => {
    if (!lineView) return "Not set";
    const matchedCategory = categoryLookup.get(String(lineView.categoryId || ""));
    return matchedCategory?.abbr || matchedCategory?.name || lineView.category || "Not set";
  }, [lineView, categoryLookup]);

  const applySnapshotLineToDraft = useCallback((line) => {
    if (!line) return;
    const snapshotCategoryLabel =
      (
        line.snapshotCategoryLabel ||
        line.categoryLabel ||
        line.category ||
        ""
      ).trim();
    const snapshotCategoryAbbr = line.snapshotCategoryAbbr || line.categoryAbbr || "";
    const snapshotSku = (line.snapshotSku || line.sku || "").trim();
    const snapshotName = (line.snapshotName || line.name || snapshotSku).trim();
    const snapshotVendor = (line.snapshotVendor || line.vendor || "").trim();
    const snapshotUnit = (line.snapshotUnit || line.unit || "each").trim();
    const snapshotCostValue = Number(line.snapshotCost ?? line.cost ?? 0);
    const snapshotPriceValue = Number(line.snapshotPrice ?? line.price ?? "");
    setLineDraft((prev) => ({
      ...prev,
      inventoryItemId: "",
      snapshotSku,
      snapshotName,
      snapshotVendor,
      snapshotUnit,
      snapshotCategoryId: line.snapshotCategoryId || line.categoryId || "",
      snapshotCategoryLabel,
      snapshotCategoryAbbr,
      snapshotCost: Number.isFinite(snapshotCostValue)
        ? snapshotCostValue.toFixed(2)
        : "0.00",
      snapshotPrice:
        Number.isFinite(snapshotPriceValue) && snapshotPriceValue >= 0
          ? snapshotPriceValue.toFixed(2)
          : "",
    }));
  }, []);

  const handleInventorySelectChange = (value) => {
    if (typeof value === "string" && value.startsWith(TEMP_ITEM_VALUE_PREFIX)) {
      setInventoryChoice(value);
      const index = Number(value.replace(TEMP_ITEM_VALUE_PREFIX, "")) ?? -1;
      const targetLine = form.items[index];
      if (targetLine) {
        applySnapshotLineToDraft(targetLine);
        setEditingLineIndex(index);
        setLineDraftError("");
      }
      return;
    }
    if (value === "__new_item__") {
      setShowItemModal(true);
      setNewItemName("");
      setItemModalError("");
      setLineDraft((prev) => ({ ...prev, inventoryItemId: "" }));
      setLineDraftError("");
      return;
    }

    const selectedId = getInventoryItemId(value);
    if (!selectedId) {
      setLineDraft((prev) => ({ ...prev, inventoryItemId: "" }));
      setLineDraftError("Select an inventory item.");
      return;
    }

    if (!isValidObjectId(selectedId)) {
      setLineDraftError("Select a valid inventory item.");
      return;
    }

    setShowItemModal(false);
    const selectedItem = inventoryMap.get(selectedId);
    const categoryLabelFromItem = String(
      selectedItem?.category ||
        selectedItem?.categoryLabel ||
        selectedItem?.categoryName ||
        ""
    ).trim();
    const explicitCategoryId = String(selectedItem?.categoryId || "").trim();
    let resolvedCategory = null;
    if (explicitCategoryId) {
      resolvedCategory = categoryLookup.get(explicitCategoryId) || null;
    }
    if (!resolvedCategory && categoryLabelFromItem) {
      resolvedCategory = findCategoryByLabel(categoryLabelFromItem);
    }
    const resolvedCategoryId = resolvedCategory?._id || explicitCategoryId || "";
    const resolvedCategoryLabel =
      resolvedCategory?.name || categoryLabelFromItem || selectedItem?.category || "";
    const vendorName =
      vendorMap.get(String(form.vendor))?.name ||
      String(selectedItem?.vendor || "").trim() ||
      "";
    const snapshotCategoryAbbr =
      resolvedCategory?.abbr ||
      selectedItem?.categoryAbbr ||
      selectedItem?.categoryName ||
      "";

    const costCandidates = [
      selectedItem?.contractorPalletPrice,
      selectedItem?.cost,
      selectedItem?.price,
      selectedItem?.retailPricePerBox,
    ];
    const normalizedCost = costCandidates.reduce((acc, candidate) => {
      if (acc !== null) {
        return acc;
      }
      const parsed = Number(candidate);
      return Number.isFinite(parsed) ? parsed : null;
    }, null);
    const preferredCost = Number.isFinite(normalizedCost) ? normalizedCost : 0;

    const defaultPalletCount = Number.isFinite(Number(selectedItem?.contractorMinPallets))
      ? Number(selectedItem.contractorMinPallets)
      : 1;
    const defaultQuantity = Number.isFinite(Number(selectedItem?.boxesPerPallet))
      ? Number(selectedItem.boxesPerPallet)
      : 1;

    const preferredSnapshotPrice = Number.isFinite(selectedItem?.price)
      ? Number(selectedItem.price).toFixed(2)
      : "";
    const preferredSnapshotCost = preferredCost.toFixed(2);
    const draftUpdates = {
      inventoryItemId: selectedId,
      palletQuantity: defaultPalletCount.toString(),
      quantity: defaultQuantity.toString(),
      snapshotSku: selectedItem?.sku || selectedItem?.name || "",
      snapshotName: selectedItem?.name || selectedItem?.sku || "",
      snapshotVendor: vendorName,
      snapshotUnit: selectedItem?.unit || "",
      snapshotCategoryId: resolvedCategoryId,
      snapshotCategoryLabel: resolvedCategoryLabel,
      snapshotCategoryAbbr,
      snapshotCost: preferredSnapshotCost,
      snapshotPrice: preferredSnapshotPrice,
    };

    if (resolvedCategoryId) {
      draftUpdates.categoryId = resolvedCategoryId;
    }
    if (resolvedCategoryLabel) {
      draftUpdates.categoryLabel = resolvedCategoryLabel;
    }

    const currentCost = Number(lineDraft.cost);
    const costNeedsUpdate =
      normalizedCost !== null &&
      (!Number.isFinite(currentCost) || currentCost === 0 || normalizedCost !== currentCost);
    if (costNeedsUpdate) {
      draftUpdates.cost = preferredCost.toFixed(2);
    }

    setLineDraft((prev) => ({
      ...prev,
      ...draftUpdates,
    }));
    setTimeout(() => {
      quantityInputRef.current?.focus();
    }, 0);
    setLineDraftError("");
    setInventoryChoice(selectedId);
  };

  const filteredOrders = useMemo(() => {
    let nextOrders = vendorScopedMode
      ? orders.filter((order) => String(getOrderVendorId(order)) === String(vendorId))
      : [...orders];

    const normalizedSearch = String(search || "").trim().toLowerCase();
    if (normalizedSearch) {
      nextOrders = nextOrders.filter((order) => {
        const vendorName = String(
          order?.vendor?.name || vendorMap.get(String(getOrderVendorId(order)))?.name || ""
        ).toLowerCase();
        const reference = String(order?.reference || "").toLowerCase();
        const notes = String(order?.notes || "").toLowerCase();
        const status = String(order?.status || "").toLowerCase();
        const lineItems = Array.isArray(order?.items)
          ? order.items
              .map((line) =>
                String(
                  line?.snapshotName ||
                    line?.name ||
                    line?.snapshotSku ||
                    line?.sku ||
                    line?.inventoryItemId ||
                    ""
                )
              )
              .join(" ")
              .toLowerCase()
          : "";
        return (
          reference.includes(normalizedSearch) ||
          vendorName.includes(normalizedSearch) ||
          notes.includes(normalizedSearch) ||
          status.includes(normalizedSearch) ||
          lineItems.includes(normalizedSearch)
        );
      });
    }

    if (statusFilter !== "all") {
      nextOrders = nextOrders.filter(
        (order) => String(order.status || "draft").toLowerCase() === statusFilter
      );
    }

    nextOrders.sort((left, right) => {
      const leftReference = String(left.reference || "").trim().toLowerCase();
      const rightReference = String(right.reference || "").trim().toLowerCase();
      const leftDate = Date.parse(left.createdAt || left.updatedAt || 0) || 0;
      const rightDate = Date.parse(right.createdAt || right.updatedAt || 0) || 0;

      switch (sortKey) {
        case "oldest":
          return leftDate - rightDate;
        case "reference_asc":
          return leftReference.localeCompare(rightReference);
        case "reference_desc":
          return rightReference.localeCompare(leftReference);
        case "newest":
        default:
          return rightDate - leftDate;
      }
    });

    return nextOrders;
  }, [orders, search, sortKey, statusFilter, vendorId, vendorMap, vendorScopedMode]);

  const formTotal = useMemo(
    () =>
      form.items.reduce((total, line) => {
        const qty = Number(line.quantity);
        const cost = Number(line.cost);
        if (!Number.isFinite(qty) || !Number.isFinite(cost)) return total;
        return total + qty * cost;
      }, 0),
    [form.items]
  );

  const scopedVendorName = useMemo(
    () => vendorMap.get(String(vendorId))?.name || "Selected vendor",
    [vendorMap, vendorId]
  );

const handleStatusUpdate = useCallback(
  async (orderId, nextStatus) => {
    if (!orderId || !STATUS_PILLS.some((option) => option.value === nextStatus)) {
      return;
    }
      setPageError("");
      setStatusBusyId(orderId);
      try {
        const updated = await poService.updatePurchaseOrder(orderId, { status: nextStatus });
        setOrders((prev) => {
          const copy = [...prev];
          const index = copy.findIndex((entry) => String(entry._id) === String(orderId));
          if (index >= 0) {
            copy[index] = updated;
          }
          return copy;
        });
      } catch (error) {
        setPageError(error?.message || "Unable to update status.");
      } finally {
        setStatusBusyId(null);
      }
    },
    []
  );

  useEffect(() => {
    if (!openStatusMenuId) return undefined;
    const handleClickOutside = (event) => {
      if (
        statusMenuRef.current &&
        !statusMenuRef.current.contains(event.target) &&
        openStatusMenuId
      ) {
        setOpenStatusMenuId("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [openStatusMenuId]);

  const loadPageData = useCallback(async () => {
    setLoading(true);
    setPageError("");
    try {
      const [ordersData, vendorsData, inventoryData] = await Promise.all([
        poService.fetchPurchaseOrders(),
        vendorService.fetchVendors(),
        inventoryService.fetchInventoryItems({ sort: "name" }),
      ]);
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setVendors(Array.isArray(vendorsData) ? vendorsData : []);
      setInventoryItems(Array.isArray(inventoryData) ? inventoryData : []);
      await refreshCategories();
    } catch (error) {
      setPageError(error?.message || `Unable to load ${modulePluralLabel} data.`);
    } finally {
      setLoading(false);
    }
  }, [refreshCategories]);

  useEffect(() => {
    loadPageData();
  }, [loadPageData]);

  useEffect(() => {
    if (loading) return;

    if (vendorScopedMode) {
      setEditingId("");
      setShowEditor(false);
      setForm({
        ...EMPTY_FORM,
        vendor: vendorId,
      });
      return;
    }

    if (queryPoId) {
      const order = orders.find((entry) => String(entry._id) === String(queryPoId));
      if (order) {
        setEditingId(order._id);
        setShowEditor(true);
      setForm({
        vendor: String(getOrderVendorId(order) || ""),
        status: order.status || "draft",
        notes: order.notes || "",
        reference: order.reference || "",
        items: Array.isArray(order.items) ? order.items.map(coerceLineItem) : [],
      });
      } else {
        setEditingId("");
        setShowEditor(true);
        setForm({ ...EMPTY_FORM });
      }
      return;
    }

    setEditingId("");
    setShowEditor(false);
    setForm({ ...EMPTY_FORM });
  }, [loading, queryPoId, orders, vendorScopedMode, vendorId]);

  const updateFormField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const updateLineField = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((line, lineIndex) =>
        lineIndex === index
          ? {
              ...line,
              [field]: value,
            }
          : line
      ),
    }));
    setFormErrors((prev) => ({ ...prev, items: "" }));
  };

  const resetEditor = () => {
    setEditingId("");
    setShowEditor(false);
    setForm({
      ...EMPTY_FORM,
      vendor: "",
    });
    setFormErrors({});
    setPageSuccess("");
    setPageError("");

    const params = new URLSearchParams(location.search || "");
    params.delete("po");
    params.delete("vendor");
    const nextSearch = params.toString();
    navigate(`${modulePath}${nextSearch ? `?${nextSearch}` : ""}`, {
      replace: true,
    });
  };

  const startNewPurchaseOrder = () => {
    if (vendorScopedMode) {
      return;
    }
    setEditingId("");
    setShowEditor(true);
    setForm({ ...EMPTY_FORM, vendor: "" });
    setFormErrors({});
    setPageSuccess("");
    setPageError("");

    const params = new URLSearchParams(location.search || "");
    params.delete("po");
    params.delete("vendor");
    const nextSearch = params.toString();
    navigate(`${modulePath}${nextSearch ? `?${nextSearch}` : ""}`, {
      replace: true,
    });
  };

  const handleRefresh = async () => {
    if (loading || refreshing) return;
    setRefreshing(true);
    try {
      await loadPageData();
      setPageSuccess(`${moduleTitle} refreshed.`);
    } finally {
      setRefreshing(false);
    }
  };

  const saveOrder = async (event) => {
    event.preventDefault();
    setPageError("");
    setPageSuccess("");

    const nextErrors = {};
    const normalizedItems = [];
      const invalidInventoryLines = [];

    if (!form.vendor) {
      nextErrors.vendor = "Select a vendor.";
    }

    if (!STATUS_OPTIONS.some((option) => option.value === form.status)) {
      nextErrors.status = "Select a valid status.";
    }

    if (!form.reference?.trim()) {
      nextErrors.reference = "Reference number is required.";
    }

    if (!form.items.length) {
      nextErrors.items = "Add at least one line item.";
    }

    for (let index = 0; index < form.items.length; index += 1) {
      const line = form.items[index];
      const inventoryItemId = getInventoryItemId(line.inventoryItemId || line.inventoryItem);
      const hasInventoryId = Boolean(inventoryItemId && isValidObjectId(inventoryItemId));
      const snapshotSku = String(line.snapshotSku || line.sku || "").trim();
      const snapshotName = String(line.snapshotName || line.name || snapshotSku || "").trim();
      const snapshotCategoryLabel = String(
        line.snapshotCategoryLabel || line.categoryLabel || line.category || ""
      ).trim();
      const snapshotCostValue = Number(line.snapshotCost ?? line.cost ?? 0);
      const snapshotPriceValue = Number(line.snapshotPrice ?? line.price ?? "");
      const hasSnapshot =
        snapshotSku &&
        snapshotName &&
        snapshotCategoryLabel &&
        Number.isFinite(snapshotCostValue) &&
        snapshotCostValue >= 0;
      const quantity = Number(line.quantity);
      const palletQuantity = Number(line.palletQuantity ?? 0);
      const cost = Number(line.cost);

      const hasInvalidInventoryId = Boolean(inventoryItemId && !isValidObjectId(inventoryItemId));
      if (hasInvalidInventoryId && !hasSnapshot) {
        invalidInventoryLines.push(index + 1);
        continue;
      }
      if (!hasInventoryId && !hasSnapshot) {
        invalidInventoryLines.push(index + 1);
        continue;
      }
      if (!Number.isFinite(quantity) || quantity <= 0) {
        nextErrors.items = `Line ${index + 1} quantity must be greater than 0.`;
        break;
      }
      if (!Number.isFinite(cost) || cost < 0) {
        nextErrors.items = `Line ${index + 1} cost cannot be negative.`;
        break;
      }
      if (!Number.isFinite(palletQuantity) || palletQuantity < 0) {
        nextErrors.items = `Line ${index + 1} pallet quantity must be 0 or more.`;
        break;
      }
      normalizedItems.push({
        inventoryItem: hasInventoryId ? inventoryItemId : undefined,
        inventoryItemId: hasInventoryId ? inventoryItemId : undefined,
        categoryId: line.categoryId || undefined,
        category: (line.category || line.categoryLabel || snapshotCategoryLabel).trim(),
        palletQuantity,
        quantity,
        cost,
        imageName: line.imageName || "",
        imageData: line.imageData || "",
        snapshotSku,
        snapshotName,
        snapshotVendor: String(line.snapshotVendor || line.vendor || "").trim(),
        snapshotUnit: String(line.snapshotUnit || line.unit || "").trim(),
        snapshotCategoryId: String(line.snapshotCategoryId || line.categoryId || "").trim(),
        snapshotCategoryLabel,
        snapshotCategoryAbbr: String(line.snapshotCategoryAbbr || line.categoryAbbr || "").trim(),
        snapshotCost: Number.isFinite(snapshotCostValue) ? snapshotCostValue : cost,
        snapshotPrice:
          Number.isFinite(snapshotPriceValue) && snapshotPriceValue >= 0
            ? snapshotPriceValue
            : undefined,
      });
    }
    if (!nextErrors.items && invalidInventoryLines.length) {
      const lineLabel = invalidInventoryLines.length > 1 ? "Lines" : "Line";
      nextErrors.items = `${lineLabel} ${invalidInventoryLines.join(", ")} need a valid inventory item selection.`;
    }

    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      return;
    }

    const payload = {
      vendor: form.vendor,
      status: form.status,
      notes: (form.notes || "").trim(),
      reference: (form.reference || "").trim(),
      items: normalizedItems,
    };

    if (import.meta.env.DEV) {
      console.log("Purchase order payload ready:", payload);
    }

    setSaving(true);
    try {
      const wasEditing = Boolean(editingId);
      const saved = editingId
        ? await poService.updatePurchaseOrder(editingId, payload)
        : await poService.createPurchaseOrder(payload);

      setOrders((prev) => {
        const nextList = prev.filter((entry) => String(entry._id) !== String(saved._id));
        return [saved, ...nextList];
      });

      const nextId = saved?._id || editingId;
      setEditingId(nextId);
      setPageSuccess(editingId ? `${moduleTitle} updated.` : `${moduleTitle} created.`);
      setShowEditor(false);

      const params = new URLSearchParams(location.search || "");
      params.delete("po");
      params.delete("vendor");
      const nextSearch = params.toString();
      navigate(`${modulePath}${nextSearch ? `?${nextSearch}` : ""}`, {
        replace: true,
      });
    } catch (error) {
      setPageError(error?.message || `Unable to save ${moduleSingularLabel}.`);
    } finally {
      setSaving(false);
    }
  };

  const openEditOrder = (order) => {
    if (vendorScopedMode) {
      return;
    }
    const targetId = String(order?._id || "");
    if (!targetId) return;
    setShowEditor(true);
    const params = new URLSearchParams(location.search || "");
    params.set("po", targetId);
    params.delete("vendor");
    navigate(`${modulePath}?${params.toString()}`);
  };

  const openViewOrder = (order) => {
    const targetId = String(order?._id || "");
    if (!targetId) return;
    setViewingOrder(order);
    setShowViewModal(true);
  };

  const confirmDeleteOrder = async () => {
    if (!orderToDelete?._id) return;
    setConfirmBusy(true);
    setPageError("");
    setPageSuccess("");

    try {
      await poService.deletePurchaseOrder(orderToDelete._id);
      setOrders((prev) =>
        prev.filter((entry) => String(entry._id) !== String(orderToDelete._id))
      );
      if (String(orderToDelete._id) === String(editingId)) {
        resetEditor();
      }
      setPageSuccess(`${moduleTitle} deleted.`);
      setOrderToDelete(null);
    } catch (error) {
      setPageError(error?.message || `Unable to delete ${moduleSingularLabel}.`);
    } finally {
      setConfirmBusy(false);
    }
  };

  const resetLineDraftState = useCallback(() => {
    setLineDraft({ ...DEFAULT_LINE_DRAFT });
    setLineDraftError("");
    setShowCategoryModal(false);
    setNewCategoryName("");
    setNewCategoryAbbr("");
    setNewCategoryMeasurementAbbr("SF");
    setCategoryModalError("");
    setShowItemModal(false);
    setNewItemName("");
    setItemModalError("");
    setShowImageModal(false);
    setImageModalError("");
    quantityInputRef.current?.blur();
    lineImageInputRef.current?.value && (lineImageInputRef.current.value = "");
    setEditingLineIndex(-1);
    setInventoryChoice("");
  }, []);
  const handleSelectInput = useCallback((event) => {
    (event.target)?.select();
  }, []);

  const handleCategorySelectChange = (value) => {
    if (value === "__manage_categories__") {
      setShowCategoryModal(true);
      setLineDraft((prev) => ({
        ...prev,
        categoryId: "",
      }));
      setLineDraftError("");
      setCategoryModalError("");
      return;
    }

    setShowCategoryModal(false);
    if (!value) {
      setLineDraft((prev) => ({
        ...prev,
        categoryId: "",
        categoryLabel: "",
      }));
      setLineDraftError("");
      return;
    }

    const selectedCategory = categoryLookup.get(String(value));
    setLineDraft((prev) => ({
      ...prev,
      categoryId: selectedCategory?._id || "",
      categoryLabel: selectedCategory?.name || "",
      snapshotCategoryId: selectedCategory?._id || "",
      snapshotCategoryLabel: selectedCategory?.name || "",
      snapshotCategoryAbbr: selectedCategory?.abbr || "",
    }));
    setLineDraftError("");
  };

  const handleCreateCategory = async () => {
    const trimmedName = newCategoryName.trim();
    const trimmedAbbr = newCategoryAbbr.trim();
    if (!trimmedName) {
      setCategoryModalError("Enter a category name.");
      return;
    }
    if (!trimmedAbbr || trimmedAbbr.length < 2 || trimmedAbbr.length > 6) {
      setCategoryModalError("Abbreviation must be 2-6 characters.");
      return;
    }
    setCategoryModalBusy(true);
    setCategoryModalError("");
    try {
      await categoriesService.createCategory({
        name: trimmedName,
        abbr: trimmedAbbr,
        measurementAbbr: newCategoryMeasurementAbbr.trim(),
      });
      await refreshCategories();
      setShowCategoryModal(false);
      setNewCategoryName("");
      setNewCategoryAbbr("");
      setNewCategoryMeasurementAbbr("SF");
      setLineDraftError("");
    } catch (error) {
      setCategoryModalError(error?.message || "Unable to save category.");
    } finally {
      setCategoryModalBusy(false);
    }
  };

  const handleDeleteCategory = async (categoryId) => {
    if (!categoryId) return;
    setCategoryModalBusy(true);
    setCategoryModalError("");
    try {
      await categoriesService.removeCategory(categoryId);
      await refreshCategories();
    } catch (error) {
      setCategoryModalError(error?.message || "Unable to remove category.");
    } finally {
      setCategoryModalBusy(false);
    }
  };

  const handleCreateInventoryItem = () => {
    const trimmed = newItemName.trim();
    if (!trimmed) {
      setItemModalError("Enter an item name.");
      return;
    }

    const normalizedSlug = slugifyValue(trimmed);
    const baseSku = normalizedSlug ? normalizedSlug.toUpperCase() : `ITEM-${Date.now()}`;
    const existingSkus = new Set(
      inventoryItems.map((item) => String(item.sku || "")
        .trim()
        .toUpperCase())
    );
    let candidateSku = baseSku;
    let suffix = 1;
    while (!candidateSku || existingSkus.has(candidateSku)) {
      candidateSku = `${baseSku || "ITEM"}-${suffix}`;
      suffix += 1;
    }

    const vendorLabel = vendorMap.get(String(form.vendor))?.name || "";
    setLineDraft((prev) => ({
      ...prev,
      inventoryItemId: "",
      snapshotSku: candidateSku,
      snapshotName: trimmed,
      snapshotVendor: vendorLabel,
      snapshotUnit: prev.snapshotUnit || "each",
    }));
    setInventoryChoice(`${TEMP_ITEM_VALUE_PREFIX}${candidateSku}`);
    setShowItemModal(false);
    setNewItemName("");
    setItemModalError("");
    setLineDraftError("");
  };

  const handleLineImageChange = (event) => {
    setImageModalError("");
    const input = event.target;
    const file = input.files?.[0];
    if (!file) {
      setLineDraft((prev) => ({ ...prev, imageName: "", imageData: "" }));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setLineDraft((prev) => ({
        ...prev,
        imageName: file.name,
        imageData: String(reader.result ?? ""),
      }));
      input.value = "";
    };
    reader.onerror = () => {
      setImageModalError("Unable to load the selected image.");
    };
    reader.readAsDataURL(file);
  };

  const saveLineDraft = () => {
    const quantity = Number(lineDraft.quantity);
    const palletQuantity = Number(lineDraft.palletQuantity ?? 0);
    const cost = Number(lineDraft.cost);
    const normalizedInventoryItemId = getInventoryItemId(lineDraft.inventoryItemId);
    const hasInventoryId = Boolean(
      normalizedInventoryItemId && isValidObjectId(normalizedInventoryItemId)
    );
    const snapshotSku = (lineDraft.snapshotSku || "").trim();
    const snapshotName = (lineDraft.snapshotName || lineDraft.snapshotSku || "").trim();
    const snapshotCategoryLabel = (
      lineDraft.snapshotCategoryLabel ||
      lineDraft.categoryLabel ||
      lineDraft.category ||
      ""
    ).trim();
    const snapshotCostRaw = Number(lineDraft.snapshotCost ?? lineDraft.cost ?? 0);
    const hasSnapshot =
      snapshotSku &&
      snapshotName &&
      snapshotCategoryLabel &&
      Number.isFinite(snapshotCostRaw) &&
      snapshotCostRaw >= 0;

    if (!hasInventoryId && !hasSnapshot) {
      setLineDraftError("Select an inventory item or fill SKU, name, category, and cost.");
      return;
    }

    if (hasInventoryId && !isValidObjectId(normalizedInventoryItemId)) {
      setLineDraftError("Select a valid inventory item.");
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setLineDraftError("Quantity must be greater than 0.");
      return;
    }

    if (!Number.isFinite(cost) || cost < 0) {
      setLineDraftError("Cost must be a valid non-negative number.");
      return;
    }
    if (!Number.isFinite(palletQuantity) || palletQuantity < 0) {
      setLineDraftError("Pallet quantity must be a valid non-negative number.");
      return;
    }

    const snapshotPriceCandidate =
      lineDraft.snapshotPrice !== "" && lineDraft.snapshotPrice !== undefined
        ? Number(lineDraft.snapshotPrice)
        : undefined;

    setForm((prev) => {
      const normalizedLine = {
        inventoryItemId: hasInventoryId ? normalizedInventoryItemId : undefined,
        inventoryItem: hasInventoryId ? normalizedInventoryItemId : undefined,
        categoryId: lineDraft.categoryId || "",
        category: (lineDraft.categoryLabel || "").trim(),
        palletQuantity: palletQuantity.toString(),
        quantity: quantity.toString(),
        cost: cost.toFixed(2),
        imageName: lineDraft.imageName || "",
        imageData: lineDraft.imageData || "",
        snapshotSku,
        snapshotName,
        snapshotVendor: lineDraft.snapshotVendor || "",
        snapshotUnit: lineDraft.snapshotUnit || "",
        snapshotCategoryId: lineDraft.snapshotCategoryId || lineDraft.categoryId || "",
        snapshotCategoryLabel,
        snapshotCategoryAbbr: lineDraft.snapshotCategoryAbbr || "",
        snapshotCost: Number.isFinite(snapshotCostRaw) ? snapshotCostRaw : cost,
        snapshotPrice: Number.isFinite(snapshotPriceCandidate)
          ? snapshotPriceCandidate
          : undefined,
      };

      const targetIndex =
        editingLineIndex >= 0 && editingLineIndex < prev.items.length
          ? editingLineIndex
          : -1;

      if (targetIndex >= 0) {
        const nextItems = prev.items.map((line, index) =>
          index === targetIndex ? normalizedLine : line
        );
        return {
          ...prev,
          items: nextItems,
        };
      }

      return {
        ...prev,
        items: [...prev.items, normalizedLine],
      };
    });

    setFormErrors((prev) => ({ ...prev, items: "" }));
    resetLineDraftState();
    setAddItemOpen(false);
  };

  const handleLineEdit = (line, index) => {
    const editingInventoryId = getInventoryItemId(line.inventoryItem || line.inventoryItemId);
    const matchedCategory =
      line.categoryId && categoryLookup.get(String(line.categoryId))
        ? categoryLookup.get(String(line.categoryId))
        : findCategoryByLabel(line.category);
    setLineDraft({
      inventoryItemId: editingInventoryId,
      categoryId: matchedCategory?._id || "",
      categoryLabel: matchedCategory?.name || line.category || "",
      palletQuantity: line.palletQuantity || "0",
      quantity: line.quantity || "1",
      cost: line.cost || "0.00",
      imageName: line.imageName || "",
      imageData: line.imageData || "",
      snapshotSku: line.snapshotSku || line.sku || "",
      snapshotName: line.snapshotName || line.name || "",
      snapshotVendor: line.snapshotVendor || line.vendor || "",
      snapshotUnit: line.snapshotUnit || line.unit || "",
      snapshotCategoryId: line.snapshotCategoryId || line.categoryId || "",
      snapshotCategoryLabel:
        line.snapshotCategoryLabel || line.categoryLabel || line.category || "",
      snapshotCategoryAbbr: line.snapshotCategoryAbbr || "",
      snapshotCost: Number.isFinite(Number(line.snapshotCost ?? line.cost ?? 0))
        ? Number(line.snapshotCost ?? line.cost ?? 0).toFixed(2)
        : "0.00",
      snapshotPrice:
        (line.snapshotPrice ?? line.price) !== undefined &&
        Number.isFinite(Number(line.snapshotPrice ?? line.price))
          ? Number(line.snapshotPrice ?? line.price).toFixed(2)
          : "",
    });
    setLineDraftError("");
    setEditingLineIndex(index);
    setAddItemOpen(true);
    setTimeout(() => {
      quantityInputRef.current?.focus();
    }, 0);
  };

  const handleLineView = (line) => {
    setLineView(line);
  };

  const lineRemovalOpen = lineToRemoveIndex >= 0;
  const deleteOrderOpen = Boolean(orderToDelete);
  const confirmModalOpen = lineRemovalOpen || deleteOrderOpen;

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
          <div className="dashboard-header">
            <h1>{moduleTitle}</h1>
            <p className="muted">Create and manage orders with consistent line-item entry.</p>
          </div>

          {pageError ? (
            <p className="muted" style={{ color: "hsl(var(--color-danger))" }}>
              {pageError}
            </p>
          ) : null}
          {pageSuccess && !pageError ? (
            <p className="muted" style={{ color: "hsl(var(--color-success))" }}>
              {pageSuccess}
            </p>
          ) : null}

          <section className="dashboard-grid page-grid--single">
            <div className="panel panel--full-width">
              <DashboardToolbar
                controls={
                  <>
                    <button
                      type="button"
                      className={BACK_BTN_CLASS}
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
                      className="list-filter"
                      type="text"
                      placeholder="Search name, SKU, vendor"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      aria-label="Search inventory"
                    />
                  </>
                }
                actions={
                  <>
                  {!vendorScopedMode ? (
                    <button
                      type="button"
                      className={TOOLBAR_BTN_CLASS}
                      onClick={startNewPurchaseOrder}
                      title={`New ${moduleSingularLabel}`}
                      aria-label={`New ${moduleSingularLabel}`}
                    >
                      <span aria-hidden="true">+</span>
                      <span>{moduleShortLabel}</span>
                    </button>
                  ) : null}
                    <button
                      type="button"
                      className={TOOLBAR_BTN_CLASS}
                      onClick={handleRefresh}
                      title={`Refresh ${modulePluralLabel}`}
                      aria-label={`Refresh ${modulePluralLabel}`}
                      disabled={loading || refreshing}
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
                      <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
                    </button>
                  </>
                }
              />
              <div className="panel-toolbar-subline">
                <select
                  className="list-select"
                  aria-label={`${moduleSingularLabel} status filter`}
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  {STATUS_FILTER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <select
                  className="list-select"
                  aria-label={`${moduleSingularLabel} sort`}
                  value={sortKey}
                  onChange={(event) => setSortKey(event.target.value)}
                >
                  {ORDER_SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="panel-body panel-body--scroll">
                {loading ? <p className="muted">{`Loading ${modulePluralLabel}...`}</p> : null}

                {!loading && !filteredOrders.length ? (
                  <p className="muted">
                    {vendorScopedMode
                      ? `No ${modulePluralLabel} found for this vendor.`
                      : `No ${modulePluralLabel} yet. Use + ${moduleShortLabel} to create one.`}
                  </p>
                ) : null}

                {!loading && filteredOrders.length ? (
                  <div className="admin-list">
                  {filteredOrders.map((order) => {
                    const total = (order.items || []).reduce((sum, line) => {
                      const qty = Number(line.quantity);
                      const cost = Number(line.cost);
                      if (!Number.isFinite(qty) || !Number.isFinite(cost)) return sum;
                      return sum + qty * cost;
                    }, 0);
                    const vendorName =
                      order?.vendor?.name || vendorMap.get(String(getOrderVendorId(order)))?.name || "Vendor";
                    const itemsCount = Array.isArray(order.items) ? order.items.length : 0;
                    const palletCount = (order.items || []).reduce((sum, line) => {
                      const pallets = Number(line.palletQuantity);
                      return sum + (Number.isFinite(pallets) ? pallets : 0);
                    }, 0);
                    const referenceNumber = String(order.reference || "").trim() || "Reference not set";
                    const statusValue = String(order.status || "draft").toLowerCase();
                    const statusLabel = statusValue.charAt(0).toUpperCase() + statusValue.slice(1);
                    return (
                      <div key={order._id} className="customer-row vendor-row">
                        <div className="customer-main">
                          <span className="customer-name">{referenceNumber}</span>
                          <div className="customer-row-meta grid w-full max-w-[calc(100%-150px)] grid-cols-[minmax(210px,1fr)_minmax(80px,auto)_minmax(90px,auto)_minmax(120px,auto)] items-center gap-1 text-xs text-muted">
                            <span className="font-semibold text-text">{vendorName}</span>
                            <span>{itemsCount} items</span>
                            <span>{palletCount} pallets</span>
                            <span className="font-semibold text-text">{formatCurrency(total)}</span>
                          </div>
                        </div>
                          {!vendorScopedMode ? (
                    <div className="vendor-actions flex items-center gap-2">
                      <div className="relative" ref={openStatusMenuId === order._id ? statusMenuRef : null}>
                        <button
                          type="button"
                        className={`status-pill status-pill--${statusValue} flex items-center justify-center gap-1 px-2 py-[0.1rem] text-[11px] font-semibold rounded-full min-w-[90px]`}
                          style={STATUS_THEME_STYLES[statusValue]}
                          aria-haspopup="true"
                          aria-expanded={openStatusMenuId === order._id}
                          onClick={() =>
                            setOpenStatusMenuId((prev) => (prev === order._id ? "" : order._id))
                          }
                        >
                          <span>{statusLabel}</span>
                          <span aria-hidden="true">▾</span>
                        </button>
                        {openStatusMenuId === order._id ? (
                          <div className="absolute right-0 z-20 mt-1 min-w-[90px] rounded-lg bg-transparent shadow-xl p-1 space-y-1">
                            {STATUS_PILLS.map((pill) => {
                              const isActive = statusValue === pill.value;
                              return (
                                <button
                                  type="button"
                                  key={pill.value}
                                  className={`
                                    flex w-full items-center justify-between gap-2 px-2 py-[0.1rem] text-left text-[11px]
                                    ${isActive ? "bg-border/20 font-semibold" : "hover:bg-border/10"}
                                  `}
                                  style={{
                                    ...STATUS_THEME_STYLES[pill.value],
                                    borderRadius: "999px",
                                  }}
                                  disabled={statusBusyId === order._id}
                                  onClick={() => {
                                    handleStatusUpdate(order._id, pill.value);
                                    setOpenStatusMenuId("");
                                  }}
                                >
                                  <span>{pill.label}</span>
                                  {isActive ? (
                                    <span aria-hidden="true">✓</span>
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        className={SECONDARY_BTN_CLASS}
                        onClick={() => openViewOrder(order)}
                      >
                        View
                      </button>
                      <button
                        type="button"
                        className={SECONDARY_BTN_CLASS}
                        onClick={() => openEditOrder(order)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className={DANGER_BTN_CLASS}
                        onClick={() => setOrderToDelete(order)}
                      >
                        Delete
                      </button>
                    </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            </div>
          </section>

      </div>
    </div>

      <AppModal
        open={showViewModal}
        onClose={() => setShowViewModal(false)}
        title="View Purchase Order"
        size="sm"
        compact
        className="max-w-md"
      >
        {viewingOrder ? (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="m-0 text-xs font-semibold text-text">{viewReference}</p>
              <span className={`status-pill status-pill--${viewStatusValue}`}>
                {viewStatusLabel}
              </span>
            </div>
            <div className="grid gap-2 text-[11px] text-muted sm:grid-cols-3">
              <div className="space-y-1">
                <p className="m-0 text-[11px] font-semibold text-text">Vendor</p>
                <p className="m-0">{viewVendorName}</p>
                <p className="m-0 text-[11px] font-semibold text-text">Notes</p>
                <p className="m-0">{viewNotes}</p>
              </div>
              <div className="space-y-0.5">
                <p className="m-0 text-[11px] font-semibold text-text">Quantity</p>
                <p className="m-0">{viewQuantity}</p>
                <p className="m-0 text-[11px] font-semibold text-text">Items</p>
                <p className="m-0">
                  {viewItems.length} items · {viewPallets} pallets
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="m-0 text-[11px] font-semibold text-text">Order Date</p>
                <p className="m-0 text-[11px] text-muted">{formattedViewDate}</p>
                <p className="m-0 text-[11px] font-semibold text-text">Total</p>
                <p className="m-0 font-semibold text-text">{formatCurrency(viewTotal)}</p>
              </div>
            </div>
            {viewItems.length ? (
              <div className="space-y-2 pt-2">
              {viewItems.map((line, index) => (
                <div
                  key={`${line.inventoryItemId || index}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-surface/70 p-2 text-[11px]"
                >
                  <span className="font-semibold text-text">
                    {inventoryMap.get(String(line.inventoryItemId))?.name ||
                      line.snapshotName ||
                      line.name ||
                      line.snapshotSku ||
                      line.sku ||
                      line.inventoryItemId ||
                      "Unknown item"}
                  </span>
                  <span className="text-muted">
                    Qty {line.quantity || "0"} · Pallets {line.palletQuantity || "0"} · Cost{" "}
                    {formatCurrency(line.cost || "0")}
                  </span>
                </div>
              ))}
              </div>
            ) : (
              <p className="m-0 text-xs text-muted">No line items</p>
            )}
          </div>
        ) : (
          <p className="m-0 text-xs text-muted">{`Select a ${moduleSingularLabel} to view.`}</p>
        )}
      </AppModal>

      <AppModal
        open={showEditor && !vendorScopedMode}
        onClose={() => {
          if (saving) return;
          resetEditor();
        }}
        title={editingId ? `Edit ${moduleSingularLabel}` : `New ${moduleSingularLabel}`}
        size="sm"
        compact
        className="max-w-md"
        contentClassName="overflow-hidden"
        isBusy={saving}
        footer={
          <div className="flex justify-end">
            <button
              type="submit"
              form="po-editor-form"
              className={MODAL_PRIMARY_BTN_CLASS}
              disabled={saving}
            >
              {saving ? <Spinner /> : null}
              <span>
                {saving
                  ? "Saving..."
                  : editingId
                  ? `Save ${moduleShortLabel}`
                  : `Create ${moduleShortLabel}`}
              </span>
            </button>
          </div>
        }
      >
        <form id="po-editor-form" onSubmit={saveOrder} className="flex flex-col gap-1.5">
          <div className="rounded-md border border-border/60 bg-surface p-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField id="po-vendor" label="Vendor" required error={formErrors.vendor} density="compact">
                <select
                  id="po-vendor"
                  className={COMPACT_CONTROL_CLASS}
                  value={form.vendor}
                  onChange={(event) => updateFormField("vendor", event.target.value)}
                  disabled={saving}
                >
                  <option value="">Select vendor</option>
                  {vendors.map((vendor) => (
                    <option key={vendor._id} value={vendor._id}>
                      {vendor.name || vendor.email || vendor.phone || vendor._id}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="po-status" label="Status" required error={formErrors.status} density="compact">
                <select
                  id="po-status"
                  className={COMPACT_CONTROL_CLASS}
                  value={form.status}
                  onChange={(event) => updateFormField("status", event.target.value)}
                  disabled={saving}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField
                id="po-reference"
                label="Reference Number"
                required
                density="compact"
                error={formErrors.reference}
              >
                <input
                  id="po-reference"
                  type="text"
                  className={COMPACT_CONTROL_CLASS}
                  value={form.reference}
                  onChange={(event) => updateFormField("reference", event.target.value)}
                  placeholder="Enter reference number"
                  disabled={saving}
                />
              </FormField>
              <FormField id="po-notes" label="Notes" density="compact">
                <input
                  id="po-notes"
                  type="text"
                  className={COMPACT_CONTROL_CLASS}
                  value={form.notes}
                  onChange={(event) => updateFormField("notes", event.target.value)}
                  placeholder="Optional"
                  disabled={saving}
                />
              </FormField>
            </div>

            <div className="mt-1.5 rounded-md border border-border/55 bg-bg/35 p-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-2">
                  <h4 className="m-0 text-sm font-semibold text-text">Line Items</h4>
                  <p className="m-0 text-xs text-muted">Total {formatCurrency(formTotal)}</p>
                </div>
                <button
                  type="button"
                  className={MODAL_SECONDARY_BTN_CLASS}
                  onClick={() => {
                    resetLineDraftState();
                    setAddItemOpen(true);
                  }}
                  disabled={saving}
                >
                  + Item
                </button>
              </div>

              {formErrors.items ? (
                <p className="mt-1 text-xs font-semibold text-danger">{formErrors.items}</p>
              ) : null}

              {!form.items.length ? (
                <p className="mt-1 text-xs text-muted">No items</p>
              ) : (
                <div className="mt-1.5 space-y-1">
                  <div
                    className="overflow-y-auto pr-1"
                    style={{ maxHeight: "calc(3 * 70px)" }}
                  >
                    <div className="space-y-1">
                      {form.items.map((line, index) => {
                        const item = inventoryMap.get(String(line.inventoryItemId));
                        return (
                          <div
                            key={`${line.inventoryItemId}-${index}`}
                            className="grid grid-cols-1 gap-1.5 rounded-md border border-border/55 bg-surface/60 p-1.5 md:grid-cols-[1.2fr_0.6fr_0.5fr_auto]"
                          >
                            <div className="min-w-0">
                              <p className="m-0 truncate text-xs font-semibold text-text">
                                {item?.name ||
                                  line.snapshotName ||
                                  line.name ||
                                  line.snapshotSku ||
                                  line.sku ||
                                  "Unknown item"}
                              </p>
                            </div>
                            <div className="flex items-center text-xs text-muted">
                              <span className="font-semibold text-muted">Pallets: </span>
                              <span className="ml-1">{line.palletQuantity || "0"}</span>
                            </div>
                            <div className="flex items-center md:items-center">
                              <p className="m-0 text-xs font-semibold text-text">Qty: {line.quantity}</p>
                            </div>
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                className="action-btn action-btn--small"
                                onClick={() => handleLineView(line)}
                                disabled={saving}
                              >
                                View
                              </button>
                              <button
                                type="button"
                                className="action-btn action-btn--small"
                                onClick={() => handleLineEdit(line, index)}
                                disabled={saving}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="action-btn action-btn--danger action-btn--small"
                                onClick={() => setLineToRemoveIndex(index)}
                                disabled={saving}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {form.items.length ? (
                <div className="mt-1.5 border-t border-border/45 pt-1.5">
                  <div className="flex items-center justify-between">
                    <p className="m-0 text-xs text-muted">Total</p>
                    <p className="m-0 text-sm font-semibold text-text">{formatCurrency(formTotal)}</p>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </form>
      </AppModal>

      <AppModal
        open={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        title="Image preview"
        size="sm"
        compact
        className="max-w-xs"
      >
        <div className="flex justify-center">
            {lineDraft.imageData ? (
              <img
                src={lineDraft.imageData}
                alt={`Preview of ${lineDraft.imageName}`}
                className="max-h-[60vh] max-w-full rounded-md border border-border/40 object-contain"
              />
            ) : (
            <p className="text-xs text-muted">No image available</p>
          )}
        </div>
      </AppModal>

      <AppModal
        open={addItemOpen}
        onClose={() => {
          if (saving) return;
          setAddItemOpen(false);
          resetLineDraftState();
        }}
        title={editingLineIndex >= 0 ? "Edit Item" : "Add Item"}
        size="sm"
        compact
      className="max-w-md"
        initialFocusRef={lineSelectRef}
        footer={
          <div className="flex flex-wrap items-center justify-end gap-1">
            <button type="button" className={MODAL_PRIMARY_BTN_CLASS} onClick={saveLineDraft}>
              Add item
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="text-sm font-semibold text-text">Item image</div>
            <div className="flex justify-center">
              {lineDraft.imageData ? (
                <button
                  type="button"
                  className="auth-thumbnail-button flex h-36 w-36 items-center justify-center rounded-xl overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent/50 transition"
                  onClick={() => setShowPreviewModal(true)}
                  aria-label="Open item image preview"
                >
                  <img
                    src={lineDraft.imageData}
                    alt={`Preview of ${lineDraft.imageName}`}
                    className="h-full w-full object-cover border border-border/40 rounded-lg"
                  />
                </button>
              ) : (
                <div className="flex h-36 w-36 items-center justify-center rounded-xl border border-border/40 bg-bg/50">
                  <p className="m-0 text-[11px] text-muted text-center px-3">No image selected</p>
                </div>
              )}
            </div>
            <div className="flex justify-center">
              <button
                type="button"
                className={MODAL_SECONDARY_BTN_CLASS}
                onClick={() => {
                  setImageModalError("");
                  setShowImageModal(true);
                }}
                aria-label={lineDraft.imageData ? "Update item image" : "Add an image"}
              >
                {lineDraft.imageData ? "Update image" : "Add image"}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <FormField
                id="line-item"
                label="Inventory item"
                required
                density="compact"
                className="flex-row items-center gap-2"
              >
                  <select
                    id="line-item"
                    ref={lineSelectRef}
                    className={COMPACT_CONTROL_CLASS}
                    value={inventoryChoice || ""}
                    onChange={(event) => handleInventorySelectChange(event.target.value)}
                  >
                  <option value="" disabled hidden>
                    Select item
                  </option>
                  {lineDraft.snapshotSku ? (
                    <option
                      value={`${TEMP_ITEM_VALUE_PREFIX}${lineDraft.snapshotSku}`}
                    >
                      {lineDraft.snapshotSku}
                      {lineDraft.snapshotName &&
                      lineDraft.snapshotName.trim() !== lineDraft.snapshotSku.trim()
                        ? " - " + lineDraft.snapshotName
                        : ""}
                    </option>
                  ) : null}
                  <option value="__new_item__">+ Item</option>
                  {inventoryItems.map((item) => {
                    const optionId = getInventoryItemId(item);
                    if (!optionId) {
                      return null;
                    }
                    return (
                      <option key={optionId} value={optionId}>
                        {item.name || item.sku || optionId}
                      </option>
                    );
                  })}
                  {tempLineOptions.length
                    ? tempLineOptions.map((temp) => (
                        <option
                          key={`temp-${temp.index}`}
                          value={`${TEMP_ITEM_VALUE_PREFIX}${temp.index}`}
                        >
                          {temp.label}
                        </option>
                      ))
                    : null}
                </select>
              </FormField>
              {lineDraftError ? (
                <p className="text-xs font-medium text-danger" role="alert">
                  {lineDraftError}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                id="line-category"
                label="Category"
                required
                density="compact"
                className="flex-row items-center gap-2"
              >
                <div className="flex flex-col gap-1">
                  <select
                    id="line-category"
                    className={COMPACT_CONTROL_CLASS}
                    value={lineDraft.categoryId || ""}
                    onChange={(event) => handleCategorySelectChange(event.target.value)}
                  >
                    <option value="" disabled hidden>
                      Select category
                    </option>
                    <option value="__manage_categories__">Manage categories</option>
                    {activeCategoryOptions.map((category) => (
                      <option key={category._id} value={category._id}>
                      {category.abbr ? `${category.abbr} — ${category.name}` : category.name}
                      {category.measurementAbbr ? ` (${category.measurementAbbr})` : ""}
                      </option>
                    ))}
                  </select>
                  {!lineDraft.categoryId && lineDraft.categoryLabel ? (
                    <p className="text-[11px] text-muted">Legacy: {lineDraft.categoryLabel}</p>
                  ) : null}
                </div>
              </FormField>

              <FormField
                id="line-pallet-qty"
                label="Pallet Qty"
                required
                density="compact"
                className="flex-row items-center gap-2"
              >
                <input
                  id="line-pallet-qty"
                  type="number"
                  min="0"
                  step="1"
                  className={COMPACT_CONTROL_CLASS}
                  value={lineDraft.palletQuantity}
                  onChange={(event) =>
                    setLineDraft((prev) => ({
                      ...prev,
                      palletQuantity: event.target.value,
                    }))
                  }
                  onFocus={handleSelectInput}
                />
              </FormField>

              <FormField
                id="line-qty"
                label="Quantity"
                required
                density="compact"
                className="flex-row items-center gap-2"
              >
                <input
                  id="line-qty"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  className={NO_SPINNER_CONTROL_CLASS}
                  ref={quantityInputRef}
                  value={lineDraft.quantity}
                  onChange={(event) =>
                    setLineDraft((prev) => ({
                      ...prev,
                      quantity: event.target.value,
                    }))
                  }
                  onFocus={handleSelectInput}
                />
              </FormField>

              <FormField
                id="line-cost"
                label="Cost (USD)"
                required
                density="compact"
                className="flex-row items-center gap-2"
              >
                <input
                  id="line-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  className={COMPACT_CONTROL_CLASS}
                  value={lineDraft.cost}
                  onChange={(event) =>
                    setLineDraft((prev) => ({
                      ...prev,
                      cost: event.target.value,
                    }))
                  }
                  onFocus={handleSelectInput}
                />
              </FormField>
            </div>
          </div>
        </div>
      </AppModal>

      <AppModal
        open={Boolean(lineView)}
        onClose={() => setLineView(null)}
        title="Line item details"
        size="sm"
        compact
        className="max-w-xs"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className="btn action-btn action-btn--small"
              onClick={() => setLineView(null)}
            >
              Close
            </button>
          </div>
        }
      >
        {lineView ? (
          <div className="space-y-2 text-sm">
            <p className="m-0 text-xs font-semibold text-text">
              {inventoryMap.get(String(lineView.inventoryItemId))?.name ||
                lineView.snapshotName ||
                lineView.name ||
                lineView.snapshotSku ||
                lineView.sku ||
                "Unknown item"}
            </p>
            <p className="m-0 text-[11px] text-muted">
              Category: {viewCategoryLabel}
            </p>
            <p className="m-0 text-[11px] text-muted">Pallet Qty: {lineView.palletQuantity || "0"}</p>
            <p className="m-0 text-[11px] text-muted">Quantity: {lineView.quantity || "1"}</p>
            <p className="m-0 text-[11px] text-muted">
              Cost: {formatCurrency(lineView.cost || "0")}
            </p>
            {lineView.imageName ? (
              <p className="m-0 text-[11px] text-muted">Image: {lineView.imageName}</p>
            ) : (
              <p className="m-0 text-[11px] text-muted">No image attached</p>
            )}
          </div>
        ) : null}
      </AppModal>

      <AppModal
        open={showImageModal}
        onClose={() => {
          if (saving) return;
          setShowImageModal(false);
          setImageModalError("");
        }}
        title={lineDraft.imageData ? "Update item image" : "Add item image"}
        size="sm"
        compact
        className="max-w-xs"
        initialFocusRef={lineImageInputRef}
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className={MODAL_PRIMARY_BTN_CLASS}
              onClick={() => setShowImageModal(false)}
            >
              Save
            </button>
          </div>
        }
      >
        <div className="grid gap-3">
          <FormField id="line-image-picker" label="" density="compact">
            <div className="flex items-center gap-6">
              <div className="flex-1 flex justify-center">
                <button
                  type="button"
                  className={`auth-thumbnail-button flex h-28 w-28 items-center justify-center rounded-md bg-transparent transition overflow-hidden ${lineDraft.imageData ? "" : "cursor-not-allowed opacity-70"}`}
                  onClick={() => {
                    if (lineDraft.imageData) {
                      setShowPreviewModal(true);
                    }
                  }}
                  disabled={!lineDraft.imageData}
                >
                  {lineDraft.imageData ? (
                    <img
                      src={lineDraft.imageData}
                      alt={`Preview of ${lineDraft.imageName}`}
                      className="h-full w-full rounded-md object-cover"
                    />
                ) : (
                  <span className="text-xs text-center">No image selected</span>
                )}
                </button>
              </div>
              <div className="flex-1 flex flex-col items-center gap-3 text-xs text-muted text-center">
                <span className="font-medium text-[12px]">Upload image</span>
                <button
                  type="button"
                  className={MODAL_SECONDARY_BTN_CLASS}
                  onClick={() => lineImageInputRef.current?.click()}
                >
                  Choose file
                </button>
              </div>
            </div>
            <input
              id="line-image-picker"
              ref={lineImageInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                setImageModalError("");
                handleLineImageChange(event);
              }}
            />
          </FormField>
          {imageModalError ? (
            <p className="text-xs font-medium text-danger" role="alert">
              {imageModalError}
            </p>
          ) : null}
        </div>
      </AppModal>

      <AppModal
        open={showCategoryModal}
        onClose={() => {
          if (categoryModalBusy) return;
          setShowCategoryModal(false);
          setNewCategoryName("");
          setNewCategoryAbbr("");
          setNewCategoryMeasurementAbbr("SF");
          setCategoryModalError("");
        }}
        title="Manage categories"
        size="md"
        compact
        className="max-w-lg"
        initialFocusRef={categoryModalInputRef}
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className={MODAL_PRIMARY_BTN_CLASS}
              onClick={handleCreateCategory}
              disabled={categoryModalBusy}
            >
              {categoryModalBusy ? "Saving..." : "Add category"}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {categoryModalError ? (
            <p className="text-xs font-medium text-danger" role="alert">
              {categoryModalError}
            </p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField
              id="new-category"
              label="Category name"
              density="compact"
              className="sm:col-span-2"
            >
              <input
                id="new-category"
                type="text"
                className={COMPACT_CONTROL_CLASS}
                value={newCategoryName}
                onChange={(event) => setNewCategoryName(event.target.value)}
                placeholder="Category name"
                ref={categoryModalInputRef}
              />
            </FormField>
            <FormField id="new-category-abbr" label="Abbreviation" density="compact">
              <input
                id="new-category-abbr"
                type="text"
                className={COMPACT_CONTROL_CLASS}
                value={newCategoryAbbr}
                onChange={(event) => setNewCategoryAbbr(event.target.value)}
                placeholder="2-6 chars"
                maxLength={6}
              />
            </FormField>
            <FormField id="new-category-unit" label="Measurement unit" density="compact">
              <select
                id="new-category-unit"
                className={COMPACT_CONTROL_CLASS}
                value={newCategoryMeasurementAbbr}
                onChange={(event) => setNewCategoryMeasurementAbbr(event.target.value)}
              >
                <option value="SF">Square feet (SF)</option>
                <option value="SY">Square yards (SY)</option>
              </select>
            </FormField>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {categories.length ? (
              categories.map((category) => (
                <div
                  key={category._id}
                  className="flex items-center justify-between gap-3 rounded border border-border/60 px-3 py-2"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-bg-muted text-xs font-semibold uppercase text-text">
                      {category.abbr || category.name?.slice(0, 2) || "?"}
                    </span>
                    <div className="flex flex-col text-sm">
                      <span className="font-medium text-text">{category.name}</span>
                      <span className="text-[11px] text-muted">
                        {category.active ? "Active" : "Inactive"}
                      </span>
                      {category.measurementAbbr ? (
                        <span className="text-[11px] text-muted">
                          Unit: {category.measurementAbbr}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn action-btn action-btn--small"
                    onClick={() => handleDeleteCategory(category._id)}
                    disabled={categoryModalBusy}
                  >
                    {category.active ? "Delete" : "Remove"}
                  </button>
                </div>
              ))
            ) : (
              <p className="text-xs text-muted">No categories yet.</p>
            )}
          </div>
        </div>
      </AppModal>

      <AppModal
        open={showItemModal}
        onClose={() => {
          if (saving) return;
          setShowItemModal(false);
          setNewItemName("");
          setItemModalError("");
        }}
        title="Add item"
        size="sm"
        compact
        className="max-w-xs"
        initialFocusRef={itemModalInputRef}
        footer={
          <div className="flex justify-end">
              <button
                type="button"
                className={MODAL_PRIMARY_BTN_CLASS}
                onClick={handleCreateInventoryItem}
              >
                Add item
              </button>
          </div>
        }
      >
        <FormField
          id="new-item"
          label="Item name"
          density="compact"
          error={itemModalError}
        >
          <input
            id="new-item"
            type="text"
            className={COMPACT_CONTROL_CLASS}
            value={newItemName}
            onChange={(event) => setNewItemName(event.target.value)}
            placeholder="Item name"
            ref={itemModalInputRef}
          />
        </FormField>
      </AppModal>

      <AppModal
        open={confirmModalOpen}
        onClose={() => {
          if (confirmBusy) return;
          setLineToRemoveIndex(-1);
          setOrderToDelete(null);
        }}
        title={lineRemovalOpen ? "Remove line item?" : `Delete ${moduleSingularLabel}?`}
        description={
          lineRemovalOpen
            ? "This removes the line from the editor. This action cannot be undone."
            : `This permanently deletes the ${moduleSingularLabel} and cannot be undone.`
        }
        size="sm"
        isBusy={confirmBusy}
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              className={SECONDARY_BTN_CLASS}
              onClick={() => {
                setLineToRemoveIndex(-1);
                setOrderToDelete(null);
              }}
              disabled={confirmBusy}
            >
              Cancel
            </button>
            <button
              type="button"
              className={DANGER_BTN_CLASS}
              disabled={confirmBusy}
              onClick={async () => {
                if (lineRemovalOpen) {
                  setForm((prev) => ({
                    ...prev,
                    items: prev.items.filter((line, index) => index !== lineToRemoveIndex),
                  }));
                  setLineToRemoveIndex(-1);
                  return;
                }
                await confirmDeleteOrder();
              }}
            >
              {confirmBusy ? <Spinner /> : null}
              <span>Confirm</span>
            </button>
          </div>
        }
      >
        <p className="m-0 text-sm text-muted">
          {lineRemovalOpen
            ? `Select Confirm to remove this line item from the current ${moduleSingularLabel}.`
            : `Select Confirm to permanently delete this ${moduleSingularLabel}.`}
        </p>
      </AppModal>
    </>
  );
}




