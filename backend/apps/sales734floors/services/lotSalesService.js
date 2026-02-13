const InventoryItem = require("../models/inventoryItemModel");
const LotSale = require("../models/lotSaleModel");
const LotVariant = require("../models/lotVariantModel");

const COMMITTED_STATUSES = new Set(["completed"]);

function normalizeStatus(status) {
  if (!status && status !== 0) return "";
  return String(status).trim().toLowerCase();
}

function isCommittedStatus(status) {
  if (!status && status !== 0) return false;
  return COMMITTED_STATUSES.has(normalizeStatus(status));
}

function toNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function getItemQuantity(item) {
  const qty = item?.quantity ?? item?.qty ?? item?.count ?? 0;
  const numeric = Number(qty);
  if (!Number.isFinite(numeric)) return 0;
  return numeric;
}

async function buildOrderSales(order) {
  if (!order) return [];
  const items = Array.isArray(order.items) ? order.items : [];
  if (!items.length) return [];

  const variantCache = new Map();
  const inventoryCache = new Map();
  const sales = [];

  for (const item of items) {
    const inventoryItemId = item?.inventoryItemId
      ? String(item.inventoryItemId)
      : null;
    if (!inventoryItemId) continue;

    const quantity = getItemQuantity(item);
    if (!quantity) continue;

    let variant = variantCache.get(inventoryItemId);
    if (variant === undefined) {
      variant = await LotVariant.findOne({ inventoryItemId })
        .sort({ updatedAt: -1 })
        .lean();
      variantCache.set(inventoryItemId, variant || null);
    }
    if (!variant) {
      console.warn(
        "lotSalesService: no lot variant linked to inventory item",
        inventoryItemId
      );
      continue;
    }

    let inventoryItem = inventoryCache.get(inventoryItemId);
    if (inventoryItem === undefined) {
      inventoryItem = await InventoryItem.findById(inventoryItemId).lean();
      inventoryCache.set(inventoryItemId, inventoryItem || null);
    }

    const sqFtPerBox =
      toNumber(inventoryItem?.sqFtPerBox) && toNumber(inventoryItem?.sqFtPerBox) > 0
        ? Number(inventoryItem.sqFtPerBox)
        : toNumber(variant?.sqFtPerBox);
    if (!sqFtPerBox || sqFtPerBox <= 0) {
      console.warn(
        "lotSalesService: missing sqFtPerBox for inventory item",
        inventoryItemId
      );
      continue;
    }

    const sqFtSold = quantity * sqFtPerBox;
    if (!Number.isFinite(sqFtSold) || sqFtSold <= 0) continue;

    const pricePerBox = toNumber(item?.price) ?? 0;
    const pricePerSqFt = pricePerBox / sqFtPerBox;

    sales.push({
      loadId: variant.loadId,
      variantId: variant._id,
      buyerType: "other",
      sqFtSold,
      pricePerSqFt: Number.isFinite(pricePerSqFt) ? pricePerSqFt : 0,
      boxesSold: quantity,
      fees: 0,
      paymentMethod: "invoice",
      soldAt: order.updatedAt || order.createdAt || new Date(),
      orderId: order._id,
    });
  }

  return sales;
}

async function clearOrderSales(orderId) {
  if (!orderId) return;
  await LotSale.deleteMany({ orderId });
}

async function adjustLotSalesForOrder(prevOrder, nextOrder) {
  const prevCommitted = isCommittedStatus(prevOrder?.status);
  const nextCommitted = isCommittedStatus(nextOrder?.status);
  if (!prevCommitted && !nextCommitted) return [];

  const orderId = nextOrder?._id || prevOrder?._id;
  if (!orderId) return [];

  if (prevCommitted && !nextCommitted) {
    await clearOrderSales(orderId);
    return [];
  }

  await clearOrderSales(orderId);
  const sales = await buildOrderSales(nextOrder);
  if (!sales.length) return [];
  return LotSale.insertMany(sales);
}

module.exports = {
  adjustLotSalesForOrder,
};
