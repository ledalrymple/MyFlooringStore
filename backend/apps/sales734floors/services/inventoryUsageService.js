const InventoryItem = require('../models/inventoryItemModel');

const COMMITTED_STATUSES = new Set(['sold', 'completed']);
const ID_FIELDS = ['inventoryItemId', 'inventoryId', 'itemId', 'inventoryItem'];

function normalizeStatus(status) {
  if (!status && status !== 0) return '';
  return String(status).trim().toLowerCase();
}

function isCommittedStatus(status) {
  if (!status && status !== 0) return false;
  return COMMITTED_STATUSES.has(normalizeStatus(status));
}

function toStringValue(value) {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

function getItemQuantity(item) {
  if (!item) return 0;
  const qty = item.quantity ?? item.qty ?? item.count ?? 0;
  const numeric = Number(qty);
  if (!Number.isFinite(numeric)) return 0;
  return numeric;
}

function getItemIdentifier(item) {
  if (!item) return null;
  for (const field of ID_FIELDS) {
    const candidate = item[field];
    if (candidate !== undefined && candidate !== null && toStringValue(candidate)) {
      return { type: 'id', value: toStringValue(candidate) };
    }
  }
  const sku = toStringValue(item.sku);
  if (sku) {
    return { type: 'sku', value: sku };
  }
  const name = toStringValue(item.name);
  if (name) {
    return { type: 'name', value: name };
  }
  return null;
}

function buildItemAdjustments(items, direction = -1) {
  if (!Array.isArray(items)) return [];
  const adjustments = [];
  for (const item of items) {
    const identifier = getItemIdentifier(item);
    if (!identifier) continue;
    const quantity = getItemQuantity(item);
    if (!quantity) continue;
    adjustments.push({
      identifier,
      delta: quantity * direction,
      source: item,
    });
  }
  return adjustments;
}

function collectInventoryAdjustments(prevOrder, nextOrder) {
  const adjustments = [];
  if (isCommittedStatus(prevOrder?.status)) {
    adjustments.push(...buildItemAdjustments(prevOrder?.items, 1));
  }
  if (isCommittedStatus(nextOrder?.status)) {
    adjustments.push(...buildItemAdjustments(nextOrder?.items, -1));
  }
  return adjustments;
}

function identifierKey(identifier) {
  return `${identifier.type}:${identifier.value}`;
}

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function findInventoryItem(identifier) {
  if (!identifier || !identifier.value) return null;
  const value = identifier.value;
  if (identifier.type === 'id') {
    return InventoryItem.findById(value).exec();
  }
  const regex = new RegExp(`^${escapeRegex(value)}$`, 'i');
  if (identifier.type === 'sku') {
    return InventoryItem.findOne({ sku: { $regex: regex } }).exec();
  }
  if (identifier.type === 'name') {
    return InventoryItem.findOne({ name: { $regex: regex } }).exec();
  }
  return null;
}

async function applyInventoryAdjustments(adjustments = []) {
  if (!adjustments.length) return [];
  const aggregated = new Map();
  const identifiers = new Map();
  for (const adjustment of adjustments) {
    const { identifier, delta } = adjustment;
    if (!identifier || !identifier.value) continue;
    const numericDelta = Number(delta);
    if (!Number.isFinite(numericDelta) || numericDelta === 0) continue;
    const key = identifierKey(identifier);
    identifiers.set(key, identifier);
    aggregated.set(key, (aggregated.get(key) || 0) + numericDelta);
  }

  const results = [];
  for (const [key, delta] of aggregated) {
    if (!delta) continue;
    const identifier = identifiers.get(key);
    try {
      const inventoryItem = await findInventoryItem(identifier);
      if (!inventoryItem) {
        console.warn('inventoryUsageService: unable to find inventory item for', identifier);
        continue;
      }
      const current = Number.isFinite(inventoryItem.quantityOnHand)
        ? inventoryItem.quantityOnHand
        : 0;
      inventoryItem.quantityOnHand = Math.max(0, current + delta);
      await inventoryItem.save();
      results.push({ inventoryItemId: inventoryItem._id, delta, identifier });
    } catch (err) {
      console.error('inventoryUsageService: failed to update inventory item', identifier, err);
    }
  }
  return results;
}

async function adjustInventoryForOrder(prevOrder, nextOrder) {
  const adjustments = collectInventoryAdjustments(prevOrder, nextOrder);
  if (!adjustments.length) return [];
  return applyInventoryAdjustments(adjustments);
}

function buildQuoteInventoryReservation(/* quote */) {
  // Placeholder for future quote reservation logic.
  return [];
}

module.exports = {
  isCommittedStatus,
  adjustInventoryForOrder,
  buildQuoteInventoryReservation,
};
