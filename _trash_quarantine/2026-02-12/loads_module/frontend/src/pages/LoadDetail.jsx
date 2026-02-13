import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import DashboardToolbar from "../components/DashboardToolbar";
import { useUser } from "../context/UserContext";
import * as lotsService from "../services/lotsService";
import * as inventoryService from "../services/inventoryService";
import { buildDashboardSidebarLinks, normalizeRoleEntry } from "../utils/dashboardSidebarLinks";
import "../styles/dashboard.css";

const EMPTY_VARIANT = {
  colorName: "",
  sku: "",
  sqFtReceived: "",
  sqFtPerBox: "",
  costPerSqFt: "",
  retailPricePerBox: "",
  contractorPalletPrice: "",
  contractorMinPallets: "1",
  remnantPricePerSqFt: "",
  isRemnant: false,
};

const EMPTY_SALE = {
  variantId: "",
  saleType: "homeowner",
  buyerType: "other",
  sqFtSold: "",
  pricePerSqFt: "",
  fees: "",
  paymentMethod: "cash",
  soldAt: "",
  chargeActualRounded: true,
};

const formatCurrency = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "$0.00";
  return `$${number.toFixed(2)}`;
};

const formatDate = (value) => {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return date.toLocaleDateString();
};

const formatPercent = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0%";
  return `${Math.round(number * 100)}%`;
};

const formatDateInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const getDaysSinceReceived = (receivedDate) => {
  if (!receivedDate) return null;
  const date = new Date(receivedDate);
  if (Number.isNaN(date.getTime())) return null;
  const ms = Date.now() - date.getTime();
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
};

const getStatusClass = (status) => {
  switch (status) {
    case "archived":
      return "inventory-status inventory-status--archived";
    case "sold_out":
      return "inventory-status inventory-status--inactive";
    default:
      return "inventory-status inventory-status--active";
  }
};

export default function LoadDetail() {
  const { user, logout } = useUser() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const path = location.pathname;

  const name = user?.name || user?.email || "User";
  const email = user?.email || "";
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const lowerRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const roleLabel = roles.length ? roles.join(", ") : "Staff";
  const isOwner = lowerRoles.includes("owner");
  const isAdmin = lowerRoles.includes("admin");
  const canManageLoads = isOwner || isAdmin;
  const canAddSales = canManageLoads || lowerRoles.includes("sales");

  const [load, setLoad] = useState(null);
  const [variants, setVariants] = useState([]);
  const [sales, setSales] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [inventoryItems, setInventoryItems] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [inventoryError, setInventoryError] = useState("");
  const [variantForm, setVariantForm] = useState(EMPTY_VARIANT);
  const [saleForm, setSaleForm] = useState(EMPTY_SALE);
  const [showVariantForm, setShowVariantForm] = useState(false);
  const [showSaleForm, setShowSaleForm] = useState(false);
  const [showReceiveForm, setShowReceiveForm] = useState(false);
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkVariantId, setLinkVariantId] = useState(null);
  const [linkInventoryId, setLinkInventoryId] = useState("");
  const [linkSqFtPerBox, setLinkSqFtPerBox] = useState("");
  const [editingVariantId, setEditingVariantId] = useState(null);
  const [editingSaleId, setEditingSaleId] = useState(null);
  const [receiveForm, setReceiveForm] = useState({});
  const [receiving, setReceiving] = useState(false);
  const lastSaleVariantId = useRef(null);

  const variantMap = useMemo(() => {
    return new Map(variants.map((variant) => [variant._id, variant]));
  }, [variants]);

  const soldByVariantId = useMemo(() => {
    const map = new Map();
    for (const s of sales) {
      if (!s.variantId) continue;
      const key = typeof s.variantId === "string" ? s.variantId : s.variantId?._id;
      if (!key) continue;
      map.set(key, (map.get(key) || 0) + Number(s.sqFtSold || 0));
    }
    return map;
  }, [sales]);

  const daysSinceReceived = getDaysSinceReceived(load?.receivedDate);
  const inventoryMap = useMemo(() => {
    return new Map(
      inventoryItems.map((item) => [String(item._id), item])
    );
  }, [inventoryItems]);
  const selectedVariant = useMemo(() => {
    if (!saleForm.variantId) return null;
    return variants.find((variant) => String(variant._id) === String(saleForm.variantId));
  }, [saleForm.variantId, variants]);
  const saleBoxesNeeded = useMemo(() => {
    if (!selectedVariant?.sqFtPerBox) return null;
    const sqFtSold = Number(saleForm.sqFtSold);
    if (!Number.isFinite(sqFtSold) || sqFtSold <= 0) return null;
    const boxes = Math.ceil(sqFtSold / selectedVariant.sqFtPerBox);
    return {
      boxes,
      actualSqFt: boxes * selectedVariant.sqFtPerBox,
    };
  }, [saleForm.sqFtSold, selectedVariant]);

  const getDefaultSalePricePerSqFt = ({
    variant,
    buyerType,
    saleType,
    sqFtPerBox,
    boxesPerPallet,
    palletsAvailable,
  }) => {
    const isRemnant =
      saleType === "remnant" ||
      Boolean(variant?.isRemnant) ||
      (Number.isFinite(palletsAvailable) && palletsAvailable < 1);
    const remnantPrice = Number(variant?.remnantPricePerSqFt);
    if (isRemnant && Number.isFinite(remnantPrice) && remnantPrice >= 0) {
      return remnantPrice;
    }
    const retailPrice = Number(variant?.retailPricePerBox);
    if (
      buyerType !== "contractor" &&
      Number.isFinite(retailPrice) &&
      retailPrice >= 0 &&
      Number.isFinite(sqFtPerBox) &&
      sqFtPerBox > 0
    ) {
      return retailPrice / sqFtPerBox;
    }
    const contractorPrice = Number(variant?.contractorPalletPrice);
    if (
      buyerType === "contractor" &&
      Number.isFinite(contractorPrice) &&
      contractorPrice >= 0 &&
      Number.isFinite(boxesPerPallet) &&
      boxesPerPallet > 0 &&
      Number.isFinite(sqFtPerBox) &&
      sqFtPerBox > 0
    ) {
      return contractorPrice / (boxesPerPallet * sqFtPerBox);
    }
    return null;
  };

  const getBoxesOnHand = (variant) => {
    if (!variant) return null;
    if (variant.inventoryItemId) {
      const linked = inventoryMap.get(String(variant.inventoryItemId));
      const qty = Number(linked?.quantityOnHand);
      return Number.isFinite(qty) ? Math.max(qty, 0) : null;
    }
    const sqFtPerBox = Number(variant.sqFtPerBox);
    const sqFtReceived = Number(variant.sqFtReceived);
    if (
      Number.isFinite(sqFtPerBox) &&
      sqFtPerBox > 0 &&
      Number.isFinite(sqFtReceived)
    ) {
      return Math.floor(sqFtReceived / sqFtPerBox);
    }
    return null;
  };

  const getBoxesPerPallet = (variant) => {
    if (!variant?.inventoryItemId) return null;
    const linked = inventoryMap.get(String(variant.inventoryItemId));
    const value = Number(linked?.boxesPerPallet);
    return Number.isFinite(value) && value > 0 ? value : null;
  };

  const selectedBoxesPerPallet = useMemo(() => {
    if (!selectedVariant) return null;
    return getBoxesPerPallet(selectedVariant);
  }, [selectedVariant, inventoryMap]);

  const selectedBoxesOnHand = useMemo(() => {
    if (!selectedVariant) return null;
    return getBoxesOnHand(selectedVariant);
  }, [selectedVariant, inventoryMap]);

  const selectedPalletsAvailable = useMemo(() => {
    if (
      !Number.isFinite(selectedBoxesOnHand) ||
      !Number.isFinite(selectedBoxesPerPallet) ||
      selectedBoxesPerPallet <= 0
    ) {
      return null;
    }
    return Math.floor(selectedBoxesOnHand / selectedBoxesPerPallet);
  }, [selectedBoxesOnHand, selectedBoxesPerPallet]);

  useEffect(() => {
    if (!selectedVariant || saleForm.pricePerSqFt !== "") return;
    const defaultPrice = getDefaultSalePricePerSqFt({
      variant: selectedVariant,
      buyerType: saleForm.buyerType,
      saleType: saleForm.saleType,
      sqFtPerBox: Number(selectedVariant.sqFtPerBox),
      boxesPerPallet: selectedBoxesPerPallet,
      palletsAvailable: selectedPalletsAvailable,
    });
    if (defaultPrice === null) return;
    setSaleForm((prev) =>
      prev.pricePerSqFt === ""
        ? { ...prev, pricePerSqFt: defaultPrice.toFixed(2) }
        : prev
    );
  }, [
    selectedVariant,
    saleForm.buyerType,
    saleForm.saleType,
    saleForm.pricePerSqFt,
    selectedBoxesPerPallet,
    selectedPalletsAvailable,
  ]);

  useEffect(() => {
    if (!selectedVariant) return;
    if (lastSaleVariantId.current === String(selectedVariant._id)) return;
    const shouldBeRemnant =
      Boolean(selectedVariant.isRemnant) ||
      (Number.isFinite(selectedPalletsAvailable) && selectedPalletsAvailable < 1);
    const nextSaleType = shouldBeRemnant ? "remnant" : "homeowner";
    const nextBuyerType = nextSaleType === "remnant" ? "other" : "homeowner";
    setSaleForm((prev) => ({
      ...prev,
      saleType: nextSaleType,
      buyerType: nextBuyerType,
    }));
    lastSaleVariantId.current = String(selectedVariant._id);
  }, [selectedVariant, selectedPalletsAvailable]);

  const loadDetail = async () => {
    try {
      setLoading(true);
      setError("");
      const [detail, metricsData] = await Promise.all([
        lotsService.fetchLoadDetail(id),
        lotsService.fetchMetrics(id),
      ]);
      setLoad(detail?.load || null);
      setVariants(Array.isArray(detail?.variants) ? detail.variants : []);
      setSales(Array.isArray(detail?.recentSales) ? detail.recentSales : []);
      setMetrics(metricsData || null);
    } catch (err) {
      setError(err?.message || "Unable to load load details");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    const loadInventory = async () => {
      try {
        setInventoryLoading(true);
        setInventoryError("");
        const data = await inventoryService.fetchInventoryItems();
        if (!cancelled) {
          setInventoryItems(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setInventoryError(err?.message || "Unable to load inventory items");
        }
      } finally {
        if (!cancelled) {
          setInventoryLoading(false);
        }
      }
    };
    loadInventory();
    return () => {
      cancelled = true;
    };
  }, []);

  const openReceiveForm = () => {
    setError("");
    setFeedback("");
    const nextForm = {};
    variants.forEach((variant) => {
      const inventoryItemId = variant.inventoryItemId ? String(variant.inventoryItemId) : "";
      const inventoryItem = inventoryItemId ? inventoryMap.get(inventoryItemId) : null;
      const sqFtPerBoxValue =
        variant.sqFtPerBox ?? inventoryItem?.sqFtPerBox ?? "";
      const boxesPerPalletValue = inventoryItem?.boxesPerPallet ?? "";
      nextForm[variant._id] = {
        inventoryItemId,
        sqFtPerBox:
          sqFtPerBoxValue !== null && sqFtPerBoxValue !== undefined
            ? String(sqFtPerBoxValue)
            : "",
        boxesPerPallet:
          boxesPerPalletValue !== null && boxesPerPalletValue !== undefined
            ? String(boxesPerPalletValue)
            : "",
      };
    });
    setReceiveForm(nextForm);
    setShowReceiveForm(true);
  };

  const updateReceiveField = (variantId, field, value) => {
    setReceiveForm((prev) => ({
      ...prev,
      [variantId]: {
        ...(prev[variantId] || {}),
        [field]: value,
      },
    }));
  };

  const handleReceiveSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setFeedback("");

    const items = [];
    for (const variant of variants) {
      if (variant.receivedToInventoryAt) {
        continue;
      }
      const values = receiveForm[variant._id] || {};
      const inventoryItemId = values.inventoryItemId?.trim();
      if (!inventoryItemId) {
        continue;
      }
      const sqFtPerBoxValue = Number(values.sqFtPerBox);
      if (!Number.isFinite(sqFtPerBoxValue) || sqFtPerBoxValue <= 0) {
        setError(`Sq ft per box is required for ${variant.colorName || "variant"}`);
        return;
      }
      let boxesPerPalletValue = null;
      if (values.boxesPerPallet !== "" && values.boxesPerPallet !== undefined) {
        const parsed = Number(values.boxesPerPallet);
        if (!Number.isFinite(parsed) || parsed <= 0) {
          setError(`Boxes per pallet must be greater than 0 for ${variant.colorName}`);
          return;
        }
        boxesPerPalletValue = parsed;
      }

      const item = {
        variantId: variant._id,
        inventoryItemId,
        sqFtPerBox: sqFtPerBoxValue,
      };
      if (boxesPerPalletValue) {
        item.boxesPerPallet = boxesPerPalletValue;
      }
      items.push(item);
    }

    if (!items.length) {
      setError("Select at least one variant to receive");
      return;
    }

    setReceiving(true);
    try {
      const result = await lotsService.receiveToInventory(id, { items });
      setFeedback(`Received ${result?.totalBoxesAdded ?? 0} boxes into inventory`);
      setShowReceiveForm(false);
      setReceiveForm({});
      await loadDetail();
      try {
        setInventoryLoading(true);
        setInventoryError("");
        const data = await inventoryService.fetchInventoryItems();
        setInventoryItems(Array.isArray(data) ? data : []);
      } catch (err) {
        setInventoryError(err?.message || "Unable to load inventory items");
      } finally {
        setInventoryLoading(false);
      }
    } catch (err) {
      setError(err?.message || "Unable to receive load to inventory");
    } finally {
      setReceiving(false);
    }
  };

  const handleVariantSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setFeedback("");

    const colorName = variantForm.colorName.trim();
    if (!colorName) {
      setError("Color name is required");
      return;
    }
    const sqFtReceived = Number(variantForm.sqFtReceived);
    if (!Number.isFinite(sqFtReceived) || sqFtReceived < 0) {
      setError("Sq ft received must be a number >= 0");
      return;
    }

    const sqFtPerBoxValue =
      variantForm.sqFtPerBox === "" ? null : Number(variantForm.sqFtPerBox);
    if (sqFtPerBoxValue !== null) {
      if (!Number.isFinite(sqFtPerBoxValue) || sqFtPerBoxValue <= 0) {
        setError("Sq ft per box must be greater than 0");
        return;
      }
    }

    const costPerSqFtValue =
      variantForm.costPerSqFt === "" ? null : Number(variantForm.costPerSqFt);
    if (costPerSqFtValue !== null) {
      if (!Number.isFinite(costPerSqFtValue) || costPerSqFtValue < 0) {
        setError("Cost per sq ft must be a number >= 0");
        return;
      }
    }

    const retailPricePerBoxValue =
      variantForm.retailPricePerBox === ""
        ? null
        : Number(variantForm.retailPricePerBox);
    if (retailPricePerBoxValue !== null) {
      if (!Number.isFinite(retailPricePerBoxValue) || retailPricePerBoxValue < 0) {
        setError("Retail price per box must be a number >= 0");
        return;
      }
    }

    const contractorPalletPriceValue =
      variantForm.contractorPalletPrice === ""
        ? null
        : Number(variantForm.contractorPalletPrice);
    if (contractorPalletPriceValue !== null) {
      if (
        !Number.isFinite(contractorPalletPriceValue) ||
        contractorPalletPriceValue < 0
      ) {
        setError("Contractor pallet price must be a number >= 0");
        return;
      }
    }

    const contractorMinPalletsValue =
      variantForm.contractorMinPallets === ""
        ? null
        : Number(variantForm.contractorMinPallets);
    if (contractorMinPalletsValue !== null) {
      if (
        !Number.isFinite(contractorMinPalletsValue) ||
        contractorMinPalletsValue < 1
      ) {
        setError("Contractor min pallets must be a number >= 1");
        return;
      }
    }

    const remnantPricePerSqFtValue =
      variantForm.remnantPricePerSqFt === ""
        ? null
        : Number(variantForm.remnantPricePerSqFt);
    if (remnantPricePerSqFtValue !== null) {
      if (
        !Number.isFinite(remnantPricePerSqFtValue) ||
        remnantPricePerSqFtValue < 0
      ) {
        setError("Remnant price per sq ft must be a number >= 0");
        return;
      }
    }

    const payload = {
      colorName,
      sku: variantForm.sku.trim(),
      sqFtReceived,
    };
    if (sqFtPerBoxValue !== null) {
      payload.sqFtPerBox = sqFtPerBoxValue;
    }
    if (costPerSqFtValue !== null) {
      payload.costPerSqFt = costPerSqFtValue;
    }
    if (retailPricePerBoxValue !== null) {
      payload.retailPricePerBox = retailPricePerBoxValue;
    }
    if (contractorPalletPriceValue !== null) {
      payload.contractorPalletPrice = contractorPalletPriceValue;
    }
    if (contractorMinPalletsValue !== null) {
      payload.contractorMinPallets = contractorMinPalletsValue;
    }
    if (remnantPricePerSqFtValue !== null) {
      payload.remnantPricePerSqFt = remnantPricePerSqFtValue;
    }
    payload.isRemnant = variantForm.isRemnant;

    try {
      if (editingVariantId) {
        await lotsService.updateVariant(id, editingVariantId, payload);
        setFeedback("Variant updated");
      } else {
        await lotsService.addVariant(id, payload);
        setFeedback("Variant added");
      }
      setVariantForm(EMPTY_VARIANT);
      setShowVariantForm(false);
      setEditingVariantId(null);
      loadDetail();
    } catch (err) {
      setError(
        err?.message ||
          (editingVariantId ? "Unable to update variant" : "Unable to add variant")
      );
    }
  };

  const handleSaleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (variants.length && !saleForm.variantId) {
      setError("Select a color for this sale");
      return;
    }

    if (selectedVariant?.inventoryItemId && !selectedVariant.sqFtPerBox) {
      setError("Sq ft per box is required for linked inventory");
      return;
    }

    if (selectedVariant && saleForm.chargeActualRounded && !selectedVariant.sqFtPerBox) {
      setError("Sq ft per box is required to round sales for this variant");
      return;
    }

    const sqFtSold = Number(saleForm.sqFtSold);
    if (!Number.isFinite(sqFtSold) || sqFtSold <= 0) {
      setError("Sq ft sold must be greater than 0");
      return;
    }

    if (saleForm.buyerType === "contractor" && selectedVariant) {
      if (!selectedVariant.sqFtPerBox || !selectedBoxesPerPallet) {
        setError("Contractor sales require sqFtPerBox and boxesPerPallet");
        return;
      }
      const minPallets = Number.isFinite(Number(selectedVariant.contractorMinPallets))
        ? Number(selectedVariant.contractorMinPallets)
        : 1;
      const minBoxes = minPallets * selectedBoxesPerPallet;
      const boxesNeeded = saleBoxesNeeded?.boxes;
      if (!Number.isFinite(boxesNeeded)) {
        setError("Sq ft per box is required to round sales for this variant");
        return;
      }
      if (boxesNeeded < minBoxes) {
        setError(
          `Contractor sales require at least ${minPallets} pallet(s) (${minBoxes} boxes).`
        );
        return;
      }
    }

    const pricePerSqFt = Number(saleForm.pricePerSqFt);
    if (!Number.isFinite(pricePerSqFt) || pricePerSqFt < 0) {
      setError("Price per sq ft must be a number >= 0");
      return;
    }

    const feesValue = saleForm.fees === "" ? 0 : Number(saleForm.fees);
    if (!Number.isFinite(feesValue) || feesValue < 0) {
      setError("Fees must be a number >= 0");
      return;
    }

    const payload = {
      variantId: saleForm.variantId || undefined,
      buyerType: saleForm.buyerType || "other",
      sqFtSold:
        saleForm.chargeActualRounded && saleBoxesNeeded
          ? saleBoxesNeeded.actualSqFt
          : sqFtSold,
      pricePerSqFt,
      fees: feesValue,
      paymentMethod: saleForm.paymentMethod,
    };

    if (saleForm.soldAt) {
      payload.soldAt = saleForm.soldAt;
    }

    try {
      if (editingSaleId) {
        await lotsService.updateSale(id, editingSaleId, payload);
        setFeedback("Sale updated");
      } else {
        await lotsService.addSale(id, payload);
        setFeedback("Sale recorded");
      }
      setSaleForm(EMPTY_SALE);
      setShowSaleForm(false);
      setEditingSaleId(null);
      loadDetail();
    } catch (err) {
      setError(
        err?.message ||
          (editingSaleId ? "Unable to update sale" : "Unable to record sale")
      );
    }
  };

  const startEditVariant = (variant) => {
    setError("");
    setFeedback("");
    setEditingVariantId(variant._id);
    setVariantForm({
      colorName: variant.colorName || "",
      sku: variant.sku || "",
      sqFtReceived: variant.sqFtReceived?.toString() || "",
      sqFtPerBox:
        variant.sqFtPerBox !== undefined && variant.sqFtPerBox !== null
          ? String(variant.sqFtPerBox)
          : "",
      costPerSqFt:
        variant.costPerSqFt !== undefined && variant.costPerSqFt !== null
          ? String(variant.costPerSqFt)
          : "",
      retailPricePerBox:
        variant.retailPricePerBox !== undefined && variant.retailPricePerBox !== null
          ? String(variant.retailPricePerBox)
          : "",
      contractorPalletPrice:
        variant.contractorPalletPrice !== undefined &&
        variant.contractorPalletPrice !== null
          ? String(variant.contractorPalletPrice)
          : "",
      contractorMinPallets:
        variant.contractorMinPallets !== undefined &&
        variant.contractorMinPallets !== null
          ? String(variant.contractorMinPallets)
          : "1",
      remnantPricePerSqFt:
        variant.remnantPricePerSqFt !== undefined &&
        variant.remnantPricePerSqFt !== null
          ? String(variant.remnantPricePerSqFt)
          : "",
      isRemnant: Boolean(variant.isRemnant),
    });
    setShowVariantForm(true);
  };

  const startEditSale = (sale) => {
    setError("");
    setFeedback("");
    setEditingSaleId(sale._id);
    setSaleForm({
      variantId: sale.variantId || "",
      saleType:
        sale.buyerType === "contractor"
          ? "contractor"
          : sale.buyerType === "homeowner"
            ? "homeowner"
            : "remnant",
      buyerType: sale.buyerType || "other",
      sqFtSold: sale.sqFtSold?.toString() || "",
      pricePerSqFt: sale.pricePerSqFt?.toString() || "",
      fees: sale.fees?.toString() || "",
      paymentMethod: sale.paymentMethod || "cash",
      soldAt: formatDateInput(sale.soldAt),
      chargeActualRounded: true,
    });
    setShowSaleForm(true);
  };

  const startLinkInventory = (variant) => {
    setError("");
    setFeedback("");
    setLinkVariantId(variant._id);
    setLinkInventoryId(variant.inventoryItemId ? String(variant.inventoryItemId) : "");
    setLinkSqFtPerBox(
      variant.sqFtPerBox !== undefined && variant.sqFtPerBox !== null
        ? String(variant.sqFtPerBox)
        : ""
    );
    setShowLinkForm(true);
  };

  const handleLinkInventory = async (event) => {
    event.preventDefault();
    if (!linkVariantId || !linkInventoryId) {
      setError("Select an inventory item to link");
      return;
    }
    const sqFtPerBoxValue = Number(linkSqFtPerBox);
    if (!Number.isFinite(sqFtPerBoxValue) || sqFtPerBoxValue <= 0) {
      setError("Sq ft per box must be greater than 0");
      return;
    }
    setError("");
    setFeedback("");
    try {
      await lotsService.linkVariantInventory(id, linkVariantId, {
        inventoryItemId: linkInventoryId,
        sqFtPerBox: sqFtPerBoxValue,
      });
      setFeedback("Inventory linked");
      setShowLinkForm(false);
      setLinkVariantId(null);
      setLinkInventoryId("");
      setLinkSqFtPerBox("");
      loadDetail();
    } catch (err) {
      setError(err?.message || "Unable to link inventory");
    }
  };

  const handleDeleteSale = async (saleId) => {
    if (!window.confirm("Delete this sale?")) {
      return;
    }
    setError("");
    setFeedback("");
    try {
      await lotsService.deleteSale(id, saleId);
      setFeedback("Sale deleted");
      loadDetail();
    } catch (err) {
      setError(err?.message || "Unable to delete sale");
    }
  };

  const handleDeleteVariant = async (variantId) => {
    if (!window.confirm("Delete this variant?")) {
      return;
    }
    setError("");
    setFeedback("");
    try {
      await lotsService.deleteVariant(id, variantId);
      setFeedback("Variant deleted");
      loadDetail();
    } catch (err) {
      setError(err?.message || "Unable to delete variant");
    }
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
        <h1>{load?.name || "Load detail"}</h1>
        <p className="muted">Review variants, sales, and reorder readiness.</p>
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
        <div className="panel panel--full-width">
          <DashboardToolbar
            controls={
              <>
                <button
                  type="button"
                  className="btn admin-back-btn admin-cta--small toolbar-action"
                  onClick={() => navigate("/dashboard/loads")}
                  title="Back to loads"
                  aria-label="Back to loads"
                >
                  <span aria-hidden="true">
                    <svg
                      viewBox="0 0 20 20"
                      width="12"
                      height="12"
                      fill="currentColor"
                      style={{ display: "block" }}
                    >
                      <path d="M12.5 4.5a.75.75 0 0 1 0 1.5H6.56l3.22 3.22a.75.75 0 1 1-1.06 1.06L4.22 6.78a.75.75 0 0 1 0-1.06l4.5-4.5a.75.75 0 1 1 1.06 1.06L6.56 4.5h5.94z" />
                    </svg>
                  </span>
                  <span>Back</span>
                </button>
                <h3 className="dashboard-toolbar-title" style={{ margin: 0 }}>
                  Load detail
                </h3>
              </>
            }
            actions={
              <>
                <button
                  type="button"
                  className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                  onClick={loadDetail}
                  aria-label="Refresh load"
                  title="Refresh load"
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
                {canManageLoads && (
                  <button
                    type="button"
                    className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                    onClick={openReceiveForm}
                  >
                    <span aria-hidden="true">+</span>
                    <span>Receive</span>
                  </button>
                )}
              </>
            }
          />

          <div className="panel-body panel-body--scroll">
            {loading && <p className="muted">Loading load details.</p>}
            {!loading && load && (
              <div className="inventory-list">
                <div className="inventory-row">
                  <div className="customer-main" style={{ minWidth: 0 }}>
                    <span className="customer-name">{load.name}</span>
                    <div className="inventory-row-meta">
                      {load.supplier && <span>{load.supplier}</span>}
                      <span>Purchased {formatDate(load.purchaseDate)}</span>
                      <span>
                        Received {formatDate(load.receivedDate)}
                        {daysSinceReceived === null
                          ? ""
                          : ` • ${daysSinceReceived} days since received`}
                      </span>
                      {daysSinceReceived === null && (
                        <span className="muted">Not received yet</span>
                      )}
                      <span>{load.totalSqFt ?? 0} sq ft</span>
                      <span>{formatCurrency(load.costPerSqFt)}/sf</span>
                      <span className={getStatusClass(load.status)}>
                        {load.status || "active"}
                      </span>
                    </div>
                  </div>
                </div>

                {metrics && (
                  <div className="inventory-row" style={{ flexDirection: "column" }}>
                    <div className="inventory-row-head">
                      <strong>Metrics</strong>
                      <span className="muted">
                        Reorder progress: {formatPercent(metrics.reorderProgress)}
                      </span>
                    </div>
                    <div className="inventory-row-meta">
                      <span>Cash in {formatCurrency(metrics.cashIn)}</span>
                      <span>Revenue {formatCurrency(metrics.revenue)}</span>
                      <span>COGS {formatCurrency(metrics.cogs)}</span>
                      <span>Gross profit {formatCurrency(metrics.grossProfit)}</span>
                      <span>Remaining {metrics.remainingSqFt ?? 0} sq ft</span>
                      <span>Avg sell {formatCurrency(metrics.avgSellPrice)}</span>
                      <span>Reorder cash {formatCurrency(metrics.reorderCashNeeded)}</span>
                    </div>
                  </div>
                )}

                <div className="inventory-row" style={{ flexDirection: "column" }}>
                  <div
                    className="inventory-row-head"
                    style={{
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "0.75rem",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <strong>Recent sales</strong>
                      <span className="muted">{sales.length} entries</span>
                    </div>
                  </div>
                  {!sales.length && <p className="muted">No sales recorded yet.</p>}
                  {!!sales.length && (
                    <div className="inventory-list">
                      {sales.map((sale) => {
                        const variant = sale.variantId ? variantMap.get(sale.variantId) : null;
                        const buyerLabel = sale.buyerType || "other";
                        let buyerDetail = buyerLabel;
                        if (buyerLabel === "contractor" && variant) {
                          const boxesPerPallet = getBoxesPerPallet(variant);
                          const minPallets = Number.isFinite(
                            Number(variant.contractorMinPallets)
                          )
                            ? Number(variant.contractorMinPallets)
                            : 1;
                          const minBoxes = boxesPerPallet ? minPallets * boxesPerPallet : null;
                          const boxesSold = Number(sale.boxesSold);
                          if (minBoxes && Number.isFinite(boxesSold)) {
                            buyerDetail = `${buyerLabel}${
                              boxesSold >= minBoxes ? " (min met)" : " (below min)"
                            }`;
                          }
                        }
                        return (
                          <div key={sale._id} className="inventory-row">
                            <div className="customer-main" style={{ minWidth: 0 }}>
                              <span className="customer-name">
                                {variant?.colorName || "Load sale"}
                              </span>
                              <div className="inventory-row-meta">
                                <span>
                                  {sale.sqFtSold ?? 0} sq ft
                                  {sale.boxesSold ? ` (${sale.boxesSold} boxes)` : ""}
                                </span>
                                <span>{formatCurrency(sale.pricePerSqFt)}/sf</span>
                                <span>{buyerDetail}</span>
                                <span>{sale.paymentMethod}</span>
                                <span>{formatDate(sale.soldAt)}</span>
                              </div>
                            </div>
                            {canAddSales && (
                              <div className="inventory-row-actions">
                                <button
                                  type="button"
                                  className="action-btn action-btn--small"
                                  onClick={() => startEditSale(sale)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="action-btn action-btn--danger action-btn--small"
                                  onClick={() => handleDeleteSale(sale._id)}
                                >
                                  Delete
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="inventory-row" style={{ flexDirection: "column" }}>
                  <div
                    className="inventory-row-head"
                    style={{
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "0.75rem",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <strong>Products</strong>
                      <span className="muted">{variants.length} total</span>
                    </div>
                    {canManageLoads && (
                      <div style={{ marginLeft: "auto", display: "flex" }}>
                        <button
                          type="button"
                          className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                          onClick={() => setShowVariantForm(true)}
                        >
                          <span aria-hidden="true">+</span>
                          <span>Product</span>
                        </button>
                      </div>
                    )}
                  </div>
                  {!variants.length && (
                    <p className="muted">No variants added yet.</p>
                  )}
                  {!!variants.length && (
                    <div className="inventory-list">
                      {variants.map((variant) => (
                        <div key={variant._id} className="inventory-row">
                          <div className="customer-main" style={{ minWidth: 0 }}>
                            <span className="customer-name">{variant.colorName}</span>
                            <div className="inventory-row-meta">
                              {variant.sku && <span>SKU {variant.sku}</span>}
                              {variant.costPerSqFt !== null &&
                                variant.costPerSqFt !== undefined && (
                                  <span>
                                    Cost {formatCurrency(variant.costPerSqFt)}/sf
                                  </span>
                                )}
                              {variant.retailPricePerBox !== null &&
                                variant.retailPricePerBox !== undefined && (
                                  <span>
                                    Retail {formatCurrency(variant.retailPricePerBox)}/box
                                  </span>
                                )}
                              {variant.contractorPalletPrice !== null &&
                                variant.contractorPalletPrice !== undefined && (
                                  <span>
                                    Contractor{" "}
                                    {formatCurrency(variant.contractorPalletPrice)}/pallet
                                  </span>
                                )}
                              {variant.contractorPalletPrice !== null &&
                                variant.contractorPalletPrice !== undefined && (
                                  <span>
                                    Min pallets {variant.contractorMinPallets ?? 1}
                                  </span>
                                )}
                              {variant.remnantPricePerSqFt !== null &&
                                variant.remnantPricePerSqFt !== undefined && (
                                  <span>
                                    Remnant price{" "}
                                    {formatCurrency(variant.remnantPricePerSqFt)}/sf
                                  </span>
                                )}
                              {variant.isRemnant && <span>Remnant</span>}
                              <span>Received {variant.sqFtReceived ?? 0} sq ft</span>
                              <span>
                                Sold {soldByVariantId.get(variant._id) || 0} sq ft
                              </span>
                              <span>
                                Remaining{" "}
                                {Math.max(
                                  (variant.sqFtReceived ?? 0) -
                                    (soldByVariantId.get(variant._id) || 0),
                                  0
                                )}{" "}
                                sq ft
                              </span>
                              {variant.sqFtPerBox && (
                                <span>{variant.sqFtPerBox} sf/box</span>
                              )}
                              {variant.inventoryItemId ? (
                                (() => {
                                  const linked = inventoryMap.get(
                                    String(variant.inventoryItemId)
                                  );
                                  if (linked) {
                                    return (
                                      <span>
                                        Linked {linked.name || "Inventory item"}
                                        {linked.sku ? ` • SKU ${linked.sku}` : ""}
                                      </span>
                                    );
                                  }
                                  return <span>Linked inventory item</span>;
                                })()
                              ) : (
                                <span className="muted">Not linked</span>
                              )}
                            </div>
                          </div>
                          {canManageLoads && (
                            <div className="inventory-row-actions">
                              <button
                                type="button"
                                className="action-btn action-btn--small"
                                onClick={() => startEditVariant(variant)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="action-btn action-btn--small"
                                onClick={() => startLinkInventory(variant)}
                              >
                                Link Inventory
                              </button>
                              <button
                                type="button"
                                className="action-btn action-btn--danger action-btn--small"
                                onClick={() => handleDeleteVariant(variant._id)}
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>
        </div>
      </section>

              </div>
      </div>

{showReceiveForm && (
        <div className="admin-popup admin-popup--lg admin-popup--visible" style={{ opacity: 1 }}>
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <h4 style={{ margin: 0 }}>Receive to inventory</h4>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => {
                  setShowReceiveForm(false);
                  setReceiveForm({});
                }}
                aria-label="Close receive form"
                title="Close"
              >
                x
              </button>
            </div>
            <div className="admin-popup__body">
              <form id="load-receive-form" className="inventory-form admin-popup__form" onSubmit={handleReceiveSubmit}>
            <p className="muted" style={{ margin: 0 }}>
              Select inventory items and confirm packaging details for each variant.
            </p>
            <div className="inventory-list">
              {variants.map((variant) => {
                const values = receiveForm[variant._id] || {};
                const sqFtPerBoxValue = Number(values.sqFtPerBox);
                const boxesToAdd =
                  Number.isFinite(sqFtPerBoxValue) && sqFtPerBoxValue > 0
                    ? Math.floor((Number(variant.sqFtReceived) || 0) / sqFtPerBoxValue)
                    : null;
                const isReceived = Boolean(variant.receivedToInventoryAt);
                return (
                  <div
                    key={`receive-${variant._id}`}
                    className="inventory-row"
                    style={{ flexDirection: "column", alignItems: "stretch" }}
                  >
                    <div className="inventory-row-head">
                      <strong>{variant.colorName}</strong>
                      {isReceived ? (
                        <span className="muted">
                          Received {formatDate(variant.receivedToInventoryAt)}
                        </span>
                      ) : (
                        <span className="muted">{variant.sqFtReceived ?? 0} sq ft</span>
                      )}
                    </div>
                    {isReceived ? (
                      <span className="muted">Already received to inventory.</span>
                    ) : (
                      <div className="inventory-form-grid">
                        <label>
                          <span>Inventory item</span>
                          <select
                            className="list-select"
                            value={values.inventoryItemId || ""}
                            onChange={(e) =>
                              updateReceiveField(
                                variant._id,
                                "inventoryItemId",
                                e.target.value
                              )
                            }
                            disabled={receiving}
                          >
                            <option value="">
                              {inventoryLoading ? "Loading items..." : "Select inventory item"}
                            </option>
                            {inventoryItems.map((item) => (
                              <option key={item._id} value={item._id}>
                                {item.name || "Inventory item"}
                                {item.sku ? ` • SKU ${item.sku}` : ""}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          <span>Sq ft per box</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={values.sqFtPerBox || ""}
                            onChange={(e) =>
                              updateReceiveField(variant._id, "sqFtPerBox", e.target.value)
                            }
                            disabled={receiving}
                          />
                        </label>
                        <label>
                          <span>Boxes per pallet</span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={values.boxesPerPallet || ""}
                            onChange={(e) =>
                              updateReceiveField(
                                variant._id,
                                "boxesPerPallet",
                                e.target.value
                              )
                            }
                            disabled={receiving}
                          />
                        </label>
                        <div className="muted" style={{ alignSelf: "center" }}>
                          Boxes to add: {boxesToAdd ?? "n/a"}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            
              </form>
            </div>
            <div className="admin-popup__footer">
              <button className="btn auth-submit admin-submit-btn" type="submit" form="load-receive-form" disabled={receiving}>
                {receiving ? "Receiving..." : "Receive to inventory"}
              </button>
            </div>
          </div>
        </div>
      )}

{showVariantForm && (
        <div className="admin-popup admin-popup--md admin-popup--visible" style={{ opacity: 1 }}>
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <h4 style={{ margin: 0 }}>
                {editingVariantId ? "Edit variant" : "Add variant"}
              </h4>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => {
                  setShowVariantForm(false);
                  setEditingVariantId(null);
                  setVariantForm(EMPTY_VARIANT);
                }}
                aria-label="Close variant form"
                title="Close"
              >
                x
              </button>
            </div>
            <div className="admin-popup__body">
              <form id="load-variant-form" className="inventory-form admin-popup__form" onSubmit={handleVariantSubmit}>
<div className="inventory-form-grid">
              <label>
                <span>Color name</span>
                <input
                  type="text"
                  placeholder="Color name"
                  value={variantForm.colorName}
                  onChange={(e) =>
                    setVariantForm((prev) => ({ ...prev, colorName: e.target.value }))
                  }
                />
              </label>
              <label>
                <span>SKU</span>
                <input
                  type="text"
                  placeholder="SKU"
                  value={variantForm.sku}
                  onChange={(e) =>
                    setVariantForm((prev) => ({ ...prev, sku: e.target.value }))
                  }
                />
              </label>
              <label>
                <span>Cost per sq ft</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Cost per sq ft"
                  value={variantForm.costPerSqFt}
                  onChange={(e) =>
                    setVariantForm((prev) => ({ ...prev, costPerSqFt: e.target.value }))
                  }
                />
              </label>
              <label>
                <span>Retail price per box</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Retail price per box"
                  value={variantForm.retailPricePerBox}
                  onChange={(e) =>
                    setVariantForm((prev) => ({
                      ...prev,
                      retailPricePerBox: e.target.value,
                    }))
                  }
                />
              </label>
              <label>
                <span>Contractor pallet price</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Contractor pallet price"
                  value={variantForm.contractorPalletPrice}
                  onChange={(e) =>
                    setVariantForm((prev) => ({
                      ...prev,
                      contractorPalletPrice: e.target.value,
                    }))
                  }
                />
              </label>
              <label>
                <span>Contractor min pallets</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Contractor min pallets"
                  value={variantForm.contractorMinPallets}
                  onChange={(e) =>
                    setVariantForm((prev) => ({
                      ...prev,
                      contractorMinPallets: e.target.value,
                    }))
                  }
                />
              </label>
              <label>
                <span>Remnant price per sq ft</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Remnant price per sq ft"
                  value={variantForm.remnantPricePerSqFt}
                  onChange={(e) =>
                    setVariantForm((prev) => ({
                      ...prev,
                      remnantPricePerSqFt: e.target.value,
                    }))
                  }
                />
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                <input
                  type="checkbox"
                  checked={variantForm.isRemnant}
                  onChange={(e) =>
                    setVariantForm((prev) => ({ ...prev, isRemnant: e.target.checked }))
                  }
                />
                <span>Is remnant</span>
              </label>
              <label>
                <span>Sq ft received</span>
                <input
                  type="number"
                  min="0"
                  placeholder="Sq ft received"
                  value={variantForm.sqFtReceived}
                  onChange={(e) =>
                    setVariantForm((prev) => ({ ...prev, sqFtReceived: e.target.value }))
                  }
                />
              </label>
              <label>
                <span>Sq ft per box</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Sq ft per box"
                  value={variantForm.sqFtPerBox}
                  onChange={(e) =>
                    setVariantForm((prev) => ({ ...prev, sqFtPerBox: e.target.value }))
                  }
                />
              </label>
              </div>
              </form>
            </div>
            <div className="admin-popup__footer">
              <button className="btn auth-submit admin-submit-btn" type="submit" form="load-variant-form">
                {editingVariantId ? "Save changes" : "Add variant"}
              </button>
            </div>
          </div>
        </div>
      )}

{showSaleForm && (
        <div className="admin-popup admin-popup--lg admin-popup--visible" style={{ opacity: 1 }}>
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <h4 style={{ margin: 0 }}>
                {editingSaleId ? "Edit sale" : "Record sale"}
              </h4>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => {
                  setShowSaleForm(false);
                  setEditingSaleId(null);
                  setSaleForm(EMPTY_SALE);
                }}
                aria-label="Close sale form"
                title="Close"
              >
                x
              </button>
            </div>
            <div className="admin-popup__body">
              <form id="load-sale-form" className="inventory-form admin-popup__form" onSubmit={handleSaleSubmit}>
<div className="inventory-form-grid">
              <label>
                <span>Sale type</span>
                <select
                  className="list-select"
                  value={saleForm.saleType}
                  onChange={(e) => {
                    const nextSaleType = e.target.value;
                    const nextBuyerType =
                      nextSaleType === "contractor"
                        ? "contractor"
                        : nextSaleType === "remnant"
                          ? "other"
                          : "homeowner";
                    setSaleForm((prev) => {
                      if (prev.pricePerSqFt !== "") {
                        return {
                          ...prev,
                          saleType: nextSaleType,
                          buyerType: nextBuyerType,
                        };
                      }
                      const defaultPrice = getDefaultSalePricePerSqFt({
                        variant: selectedVariant,
                        buyerType: nextBuyerType,
                        saleType: nextSaleType,
                        sqFtPerBox: Number(selectedVariant?.sqFtPerBox),
                        boxesPerPallet: selectedBoxesPerPallet,
                        palletsAvailable: selectedPalletsAvailable,
                      });
                      return {
                        ...prev,
                        saleType: nextSaleType,
                        buyerType: nextBuyerType,
                        pricePerSqFt:
                          defaultPrice !== null ? defaultPrice.toFixed(2) : prev.pricePerSqFt,
                      };
                    });
                  }}
                >
                  <option value="homeowner">Homeowner (Box/Retail)</option>
                  <option value="contractor">Contractor (Pallet/Bulk)</option>
                  <option value="remnant">Remnant / Odd Lot</option>
                </select>
              </label>
              <label>
                <span>Variant (optional)</span>
                <select
                  className="list-select"
                  value={saleForm.variantId}
                  onChange={(e) =>
                    setSaleForm((prev) => ({ ...prev, variantId: e.target.value }))
                  }
                >
                  <option value="">{variants.length ? "Select color..." : "Whole load"}</option>
                  {variants.map((variant) => (
                    <option key={variant._id} value={variant._id}>
                      {variant.colorName}
                    </option>
                  ))}
                </select>
              </label>
              {selectedVariant && (
                <div>
                  <span className="muted" style={{ display: "block" }}>
                    Sq ft/box: {selectedVariant.sqFtPerBox ?? "n/a"}
                  </span>
                  <span className="muted" style={{ display: "block" }}>
                    Boxes/pallet: {selectedBoxesPerPallet ?? "n/a"}
                  </span>
                  <span className="muted" style={{ display: "block" }}>
                    Boxes needed: {saleBoxesNeeded?.boxes ?? "n/a"}
                  </span>
                  <span className="muted" style={{ display: "block" }}>
                    Pallets equivalent:{" "}
                    {selectedBoxesPerPallet && saleBoxesNeeded?.boxes
                      ? (saleBoxesNeeded.boxes / selectedBoxesPerPallet).toFixed(2)
                      : "n/a"}
                  </span>
                </div>
              )}
              {selectedVariant?.sqFtPerBox && saleBoxesNeeded && (
                <span className="muted" style={{ display: "block" }}>
                  Actual sqft (rounded): {saleBoxesNeeded.actualSqFt}
                </span>
              )}
              {saleForm.buyerType === "contractor" && selectedVariant && (
                <span className="muted" style={{ color: "#facc15" }}>
                  Min pallets:{" "}
                  {Number.isFinite(Number(selectedVariant.contractorMinPallets))
                    ? Number(selectedVariant.contractorMinPallets)
                    : 1}{" "}
                  (min boxes:{" "}
                  {selectedBoxesPerPallet
                    ? (Number.isFinite(Number(selectedVariant.contractorMinPallets))
                        ? Number(selectedVariant.contractorMinPallets)
                        : 1) * selectedBoxesPerPallet
                    : "n/a"}
                  )
                </span>
              )}
              {saleForm.saleType === "remnant" && (
                <span className="muted">
                  Odd lot / last chance. First come first serve. No holds.
                </span>
              )}
              {selectedVariant && !selectedVariant.sqFtPerBox && (
                <span className="muted" style={{ color: "#f87171" }}>
                  Sq ft per box is required for this variant.
                </span>
              )}
              <label style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                <input
                  type="checkbox"
                  checked={saleForm.chargeActualRounded}
                  onChange={(e) =>
                    setSaleForm((prev) => ({
                      ...prev,
                      chargeActualRounded: e.target.checked,
                    }))
                  }
                />
                <span>Charge customer actual rounded sqft</span>
              </label>
              <label>
                <span>Buyer type</span>
                <select
                  className="list-select"
                  value={saleForm.buyerType}
                  onChange={(e) =>
                    setSaleForm((prev) => ({ ...prev, buyerType: e.target.value }))
                  }
                >
                  <option value="contractor">Contractor</option>
                  <option value="homeowner">Homeowner</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label>
                <span>Sq ft sold</span>
                <input
                  type="number"
                  min="0"
                  placeholder="Sq ft sold"
                  value={saleForm.sqFtSold}
                  onChange={(e) =>
                    setSaleForm((prev) => ({ ...prev, sqFtSold: e.target.value }))
                  }
                />
              </label>
              <label>
                <span>Price per sq ft</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Price per sq ft"
                  value={saleForm.pricePerSqFt}
                  onChange={(e) =>
                    setSaleForm((prev) => ({ ...prev, pricePerSqFt: e.target.value }))
                  }
                />
              </label>
              <label>
                <span>Fees</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Fees"
                  value={saleForm.fees}
                  onChange={(e) =>
                    setSaleForm((prev) => ({ ...prev, fees: e.target.value }))
                  }
                />
              </label>
              <label>
                <span>Payment method</span>
                <select
                  className="list-select"
                  value={saleForm.paymentMethod}
                  onChange={(e) =>
                    setSaleForm((prev) => ({ ...prev, paymentMethod: e.target.value }))
                  }
                >
                  <option value="cash">Cash</option>
                  <option value="zelle">Zelle</option>
                  <option value="card">Card</option>
                  <option value="invoice">Invoice</option>
                </select>
              </label>
              <label>
                <span>Sold at</span>
                <input
                  type="date"
                  value={saleForm.soldAt}
                  onChange={(e) =>
                    setSaleForm((prev) => ({ ...prev, soldAt: e.target.value }))
                  }
                />
              </label>
            </div>
              </form>
            </div>
            <div className="admin-popup__footer">
              <button className="btn" type="button" onClick={() => setShowSaleForm(false)}>
                Cancel
              </button>
              <button className="btn auth-submit admin-submit-btn" type="submit" form="load-sale-form">
                {editingSaleId ? "Save changes" : "Record sale"}
              </button>
            </div>
          </div>
        </div>
      )}

{showLinkForm && (
        <div className="admin-popup admin-popup--md admin-popup--visible" style={{ opacity: 1 }}>
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <h4 style={{ margin: 0 }}>Link inventory</h4>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => {
                  setShowLinkForm(false);
                  setLinkVariantId(null);
                  setLinkInventoryId("");
                  setLinkSqFtPerBox("");
                }}
                aria-label="Close link inventory"
                title="Close"
              >
                x
              </button>
            </div>
            <div className="admin-popup__body">
              <form id="load-link-form" className="inventory-form admin-popup__form" onSubmit={handleLinkInventory}>
            <label>
              <span>Inventory item</span>
              <select
                className="list-select"
                value={linkInventoryId}
                onChange={(e) => setLinkInventoryId(e.target.value)}
              >
                <option value="">
                  {inventoryLoading ? "Loading items..." : "Select inventory item"}
                </option>
                {inventoryItems.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name || "Inventory item"}
                    {item.sku ? ` • SKU ${item.sku}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Sq ft per box</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={linkSqFtPerBox}
                onChange={(e) => setLinkSqFtPerBox(e.target.value)}
              />
            </label>
            {inventoryError && (
              <p className="muted" style={{ color: "#f87171" }}>
                {inventoryError}
              </p>
            )}
            
              </form>
            </div>
            <div className="admin-popup__footer">
              <button className="btn auth-submit admin-submit-btn" type="submit" form="load-link-form">
                Link inventory
              </button>
            </div>
          </div>
        </div>
      )}
</>
  );
}




