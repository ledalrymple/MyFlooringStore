const mongoose = require('mongoose');

const LINE_ITEM_NAME_FALLBACK = 'Item';

const resolveInventoryItemId = (item) => {
  if (!item) return undefined;
  if (item.inventoryItem && typeof item.inventoryItem === 'object') {
    return item.inventoryItem._id || item.inventoryItem;
  }
  const candidate = item.inventoryItemId || item.inventoryId || item.itemId;
  if (!candidate) return undefined;
  if (mongoose.Types.ObjectId.isValid(candidate)) return candidate;
  return undefined;
};

function normalizeLineItems(items = []) {
  const list = Array.isArray(items) ? items : [];
  const normalized = [];
  let computedSubtotal = 0;

  for (let i = 0; i < list.length; i += 1) {
    const raw = list[i] || {};
    const quantity = Number(raw.quantity ?? 0);
    if (!Number.isFinite(quantity) || quantity < 0) {
      return { error: `Line item ${i + 1} quantity must be a number >= 0` };
    }
    const price = Number(raw.price ?? 0);
    if (!Number.isFinite(price) || price < 0) {
      return { error: `Line item ${i + 1} price must be a number >= 0` };
    }
    const name = (raw.name || '').toString().trim() || `${LINE_ITEM_NAME_FALLBACK} ${i + 1}`;
    const note = (raw.note || '').toString().trim();
    computedSubtotal += quantity * price;

    normalized.push({
      name,
      quantity,
      price,
      note,
      inventoryItemId: resolveInventoryItemId(raw),
    });
  }

  return { items: normalized, computedSubtotal };
}

module.exports = {
  normalizeLineItems,
};
