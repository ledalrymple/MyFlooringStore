const mongoose = require('mongoose');
const InventoryItem = require('../models/inventoryItemModel');
const Category = require('../models/categoryModel');
const PurchaseOrder = require('../models/PurchaseOrder');
const Vendor = require('../models/Vendor');

const VALID_STATUSES = new Set(['draft', 'ordered', 'received', 'cancelled']);

function isValidObjectId(id) {
  if (!id) return false;
  return mongoose.Types.ObjectId.isValid(String(id));
}

function resolveInventoryItemRef(value) {
  if (!value) return null;
  if (typeof value === 'object' && value._id) {
    value = value._id;
  }
  const str = String(value);
  return isValidObjectId(str) ? str : null;
}

function resolveCategoryRef(value) {
  if (!value) return null;
  if (typeof value === 'object' && value._id) {
    value = value._id;
  }
  const str = String(value);
  return isValidObjectId(str) ? str : null;
}

function resolvePreferredCost(primaryValue, fallbackValue) {
  const primary = Number(primaryValue);
  const fallback = Number(fallbackValue);
  const hasPrimary = Number.isFinite(primary) && primary >= 0;
  const hasFallback = Number.isFinite(fallback) && fallback >= 0;

  if (hasPrimary) {
    if (primary === 0 && hasFallback && fallback > 0) {
      return fallback;
    }
    return primary;
  }
  if (hasFallback) {
    return fallback;
  }
  return 0;
}

const cloneLineItems = (items = []) =>
  items.map((line) => {
    if (!line) return {};
    if (typeof line.toObject === 'function') {
      return line.toObject();
    }
    return { ...line };
  });

async function ensureInventoryItemForLine(line, context = {}) {
  if (!line) return null;
  const snapshotVendor = (line.snapshotVendor || context.vendorName || '').trim();
  const snapshotUnit = (line.snapshotUnit || 'each').trim() || 'each';
  const snapshotLocation = (
    line.snapshotLocation ||
    line.location ||
    context.defaultLocation ||
    'warehouse'
  )
    .trim()
    .toLowerCase();
  const snapshotNotes = (line.snapshotNotes || line.notes || context.poNotes || '').trim();
  let snapshotCategoryLabel = (
    line.snapshotCategoryLabel ||
    line.categoryLabel ||
    line.category ||
    ''
  ).trim();
  let snapshotCategoryAbbr = (line.snapshotCategoryAbbr || line.categoryAbbr || '').trim();
  const snapshotCategoryId = resolveCategoryRef(line.snapshotCategoryId || line.categoryId);
  if (snapshotCategoryId && (!snapshotCategoryLabel || !snapshotCategoryAbbr)) {
    try {
      const categoryDoc = await Category.findById(snapshotCategoryId).lean();
      if (categoryDoc) {
        if (!snapshotCategoryLabel) {
          snapshotCategoryLabel = String(categoryDoc.name || '').trim();
        }
        if (!snapshotCategoryAbbr) {
          snapshotCategoryAbbr = String(categoryDoc.abbr || '').trim();
        }
      }
    } catch (error) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('Unable to resolve category details for PO line', {
          categoryId: snapshotCategoryId,
          error: error?.message || error,
        });
      }
    }
  }
  const snapshotCost = resolvePreferredCost(line.snapshotCost, line.cost);
  const snapshotPrice =
    Number.isFinite(Number(line.snapshotPrice)) && Number(line.snapshotPrice) >= 0
      ? Number(line.snapshotPrice)
      : undefined;
  const existingId = resolveInventoryItemRef(line.inventoryItem);
  if (existingId) {
    const existingItem = await InventoryItem.findById(existingId).lean();
    if (existingItem) {
      const currentCategoryLabel = String(existingItem.categoryLabel || existingItem.category || '').trim();
      const currentCategoryAbbr = String(existingItem.categoryAbbr || '').trim();
      const currentCategoryId = resolveCategoryRef(existingItem.categoryId);
      const currentVendor = String(existingItem.vendor || '').trim();
      const currentLocation = String(existingItem.location || '').trim();
      const currentNotes = String(existingItem.notes || '').trim();
      const existingUpdates = {};

      if (!currentCategoryLabel && snapshotCategoryLabel) {
        existingUpdates.category = snapshotCategoryLabel;
        existingUpdates.categoryLabel = snapshotCategoryLabel;
      }
      if (!currentCategoryAbbr && snapshotCategoryAbbr) {
        existingUpdates.categoryAbbr = snapshotCategoryAbbr;
      }
      if (!currentCategoryId && snapshotCategoryId) {
        existingUpdates.categoryId = snapshotCategoryId;
      }
      if (!currentVendor && snapshotVendor) {
        existingUpdates.vendor = snapshotVendor;
      }
      if (!currentLocation) {
        existingUpdates.location = snapshotLocation || 'warehouse';
      }
      if (!currentNotes && snapshotNotes) {
        existingUpdates.notes = snapshotNotes;
      }

      if (Object.keys(existingUpdates).length) {
        await InventoryItem.findByIdAndUpdate(existingId, { $set: existingUpdates });
      }
    }
    line.inventoryItem = existingId;
    return existingId;
  }

  const snapshotSku = (line.snapshotSku || '').trim();
  const snapshotName = (line.snapshotName || snapshotSku).trim();
  if (!snapshotSku || !snapshotName) {
    throw new Error('Missing snapshot SKU/name for inventory creation');
  }

    const query = { sku: snapshotSku };
  if (snapshotVendor) {
    query.vendor = snapshotVendor;
  }
  let item = await InventoryItem.findOne(query).lean();
  if (!item) {
    const createPayload = {
      sku: snapshotSku,
      name: snapshotName,
      vendor: snapshotVendor || undefined,
      unit: snapshotUnit,
      location: snapshotLocation || 'warehouse',
      notes: snapshotNotes || '',
      categoryId: snapshotCategoryId || undefined,
      category: snapshotCategoryLabel || '',
      categoryLabel: snapshotCategoryLabel || '',
      categoryAbbr: snapshotCategoryAbbr || '',
      cost: snapshotCost,
      price: snapshotPrice,
      marketplaceEnabled: false,
      reorderLevel: 0,
      createdFromPO: true,
    };
    if (process.env.NODE_ENV !== 'production') {
      console.log("PO->Inventory create", {
        poId: context.poId || null,
        prevStatus: context.prevStatus || null,
        nextStatus: context.nextStatus || null,
        lineSku: snapshotSku,
        snapshot: {
          snapshotSku,
          snapshotName,
          snapshotVendor,
          snapshotUnit,
          snapshotCategoryId,
          snapshotCategoryLabel,
          snapshotCategoryAbbr,
          snapshotCost,
          snapshotPrice,
        },
        createPayload,
      });
    }
    item = await InventoryItem.create(createPayload);
  } else {
    const currentCategoryLabel = String(item.categoryLabel || item.category || '').trim();
    const currentCategoryAbbr = String(item.categoryAbbr || '').trim();
    const currentCategoryId = resolveCategoryRef(item.categoryId);
    const categoryUpdates = {};
    if (!currentCategoryLabel && snapshotCategoryLabel) {
      categoryUpdates.category = snapshotCategoryLabel;
      categoryUpdates.categoryLabel = snapshotCategoryLabel;
    }
    if (!currentCategoryAbbr && snapshotCategoryAbbr) {
      categoryUpdates.categoryAbbr = snapshotCategoryAbbr;
    }
    if (!currentCategoryId && snapshotCategoryId) {
      categoryUpdates.categoryId = snapshotCategoryId;
    }
    const currentVendor = String(item.vendor || '').trim();
    if (!currentVendor && snapshotVendor) {
      categoryUpdates.vendor = snapshotVendor;
    }
    const currentLocation = String(item.location || '').trim();
    if (!currentLocation) {
      categoryUpdates.location = snapshotLocation || 'warehouse';
    }
    const currentNotes = String(item.notes || '').trim();
    if (!currentNotes && snapshotNotes) {
      categoryUpdates.notes = snapshotNotes;
    }
    if (Object.keys(categoryUpdates).length) {
      await InventoryItem.findByIdAndUpdate(item._id, { $set: categoryUpdates });
      item = { ...item, ...categoryUpdates };
    }
  }
  line.inventoryItem = String(item._id);
  return line.inventoryItem;
}

async function ensureInventoryItemsForLines(lines = [], context = {}) {
  await Promise.all(lines.map((line) => ensureInventoryItemForLine(line, context)));
}

async function resolveVendorName(vendorId) {
  const safeVendorId = String(vendorId || '').trim();
  if (!safeVendorId || !isValidObjectId(safeVendorId)) {
    return '';
  }
  try {
    const vendor = await Vendor.findById(safeVendorId).lean();
    return String(vendor?.name || '').trim();
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('Unable to resolve vendor for PO receive', {
        vendorId: safeVendorId,
        error: error?.message || error,
      });
    }
    return '';
  }
}

function normalizePOItems(items = []) {
  if (!Array.isArray(items) || !items.length) {
    return { error: 'At least one line item is required' };
  }
  const normalized = [];
  for (const item of items) {
    const inventoryItem = resolveInventoryItemRef(item.inventoryItem || item.inventoryItemId);
    const quantity = Number(item.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { error: 'Each line item quantity must be a number greater than 0' };
    }
    const palletQuantity = Number(item.palletQuantity ?? item.palletQty ?? 0);
    if (!Number.isFinite(palletQuantity) || palletQuantity < 0) {
      return { error: 'Each line item pallet quantity must be a non-negative number' };
    }
    const cost = Number(item.cost ?? 0);
    const categoryLabel = typeof item.category === 'string' ? item.category.trim() : '';
    const fallbackLabel = typeof item.categoryLabel === 'string' ? item.categoryLabel.trim() : '';
    const resolvedCategoryLabel = categoryLabel || fallbackLabel;
    const explicitCategoryId = resolveCategoryRef(item.categoryId);

    const snapshotSku = typeof item.snapshotSku === 'string' ? item.snapshotSku.trim() : '';
    const snapshotName = typeof item.snapshotName === 'string' ? item.snapshotName.trim() : '';
    const snapshotVendor = typeof item.snapshotVendor === 'string' ? item.snapshotVendor.trim() : '';
    const snapshotUnit = typeof item.snapshotUnit === 'string' ? item.snapshotUnit.trim() : '';
    const snapshotCategoryLabelRaw =
      typeof item.snapshotCategoryLabel === 'string' ? item.snapshotCategoryLabel.trim() : '';
    const snapshotCategoryLabel = snapshotCategoryLabelRaw || resolvedCategoryLabel;
    const snapshotCategoryAbbrRaw =
      typeof item.snapshotCategoryAbbr === 'string' ? item.snapshotCategoryAbbr.trim() : '';
    const fallbackCategoryAbbr =
      typeof item.categoryAbbr === 'string' ? item.categoryAbbr.trim() : '';
    const snapshotCategoryAbbr = snapshotCategoryAbbrRaw || fallbackCategoryAbbr;
    const snapshotCategoryId = resolveCategoryRef(item.snapshotCategoryId || explicitCategoryId);
    const snapshotCost = resolvePreferredCost(item.snapshotCost, item.cost);
    const snapshotPriceValue =
      item.snapshotPrice !== undefined && item.snapshotPrice !== null
        ? Number(item.snapshotPrice)
        : item.price !== undefined && item.price !== null
        ? Number(item.price)
        : undefined;
    const snapshotPrice = Number.isFinite(snapshotPriceValue) ? snapshotPriceValue : undefined;

    const hasSnapshot =
      snapshotSku &&
      snapshotName &&
      snapshotCategoryLabel &&
      Number.isFinite(snapshotCost) &&
      snapshotCost >= 0;

    if (!inventoryItem && !hasSnapshot) {
      return {
        error:
          'Each line item needs a valid inventoryItem id or snapshot (sku, name, category, cost) when receiving',
      };
    }

    normalized.push({
      inventoryItem,
      snapshotSku,
      snapshotName,
      snapshotVendor,
      snapshotUnit: snapshotUnit || 'each',
      snapshotCategoryId,
      snapshotCategoryLabel,
      snapshotCategoryAbbr,
      quantity,
      palletQuantity,
      cost: Number.isFinite(cost) ? cost : 0,
      snapshotCost: hasSnapshot ? snapshotCost : Number.isFinite(cost) ? cost : 0,
      snapshotPrice,
      categoryId: explicitCategoryId || undefined,
      category: resolvedCategoryLabel,
    });
  }
  return { normalized };
}

async function incrementInventory(items = []) {
  if (!items.length) return;
  await Promise.all(
    items.map(async (item) => {
      const quantity = Number(item.quantity);
      const palletQuantity = Number(item.palletQuantity ?? item.palletQty ?? 0);
      const incomingCostValue = resolvePreferredCost(item.snapshotCost, item.cost);
      const hasIncomingCost = Number.isFinite(incomingCostValue) && incomingCostValue >= 0;
      if (
        !item.inventoryItem ||
        !Number.isFinite(quantity) ||
        quantity <= 0
      ) {
        return;
      }
      const inventoryItem = await InventoryItem.findById(item.inventoryItem);
      if (!inventoryItem) return;

      inventoryItem.quantityOnHand = Math.max(0, Number(inventoryItem.quantityOnHand || 0) + quantity);
      if (Number.isFinite(palletQuantity) && palletQuantity > 0) {
        inventoryItem.palletsOnHand = Math.max(
          0,
          Number(inventoryItem.palletsOnHand || 0) + palletQuantity
        );
      }
      if (
        Number(inventoryItem.quantityOnHand || 0) > 0 ||
        Number(inventoryItem.palletsOnHand || 0) > 0
      ) {
        inventoryItem.archived = false;
        inventoryItem.isActive = true;
      }

      if (hasIncomingCost) {
        const currentCost = Number(inventoryItem.cost);
        if (!Number.isFinite(currentCost) || Math.abs(currentCost - incomingCostValue) > 0.0001) {
          inventoryItem.previousCost = Number.isFinite(currentCost) ? currentCost : null;
          inventoryItem.cost = incomingCostValue;
        }
      }

      await inventoryItem.save();
    })
  );
}

async function decrementInventory(items = []) {
  if (!items.length) return;
  await Promise.all(
    items.map(async (item) => {
      const quantity = Number(item.quantity);
      const palletQuantity = Number(item.palletQuantity ?? item.palletQty ?? 0);
      if (!item.inventoryItem || !Number.isFinite(quantity) || quantity <= 0) {
        return;
      }
      const inventoryItem = await InventoryItem.findById(item.inventoryItem);
      if (!inventoryItem) return;
      const previousQuantityOnHand = Number(inventoryItem.quantityOnHand || 0);
      const previousPalletsOnHand = Number(inventoryItem.palletsOnHand || 0);

      inventoryItem.quantityOnHand = Math.max(
        0,
        previousQuantityOnHand - quantity
      );
      if (Number.isFinite(palletQuantity) && palletQuantity > 0) {
        inventoryItem.palletsOnHand = Math.max(
          0,
          previousPalletsOnHand - palletQuantity
        );
      }
      const quantityReachedZero = Number(inventoryItem.quantityOnHand || 0) <= 0;
      const palletsReachedZero = Number(inventoryItem.palletsOnHand || 0) <= 0;
      const rollbackConsumedAllStock =
        previousQuantityOnHand <= quantity &&
        (!Number.isFinite(palletQuantity) ||
          palletQuantity <= 0 ||
          previousPalletsOnHand <= palletQuantity);

      if (
        quantityReachedZero &&
        palletsReachedZero &&
        (inventoryItem.createdFromPO || rollbackConsumedAllStock)
      ) {
        inventoryItem.archived = true;
        inventoryItem.isActive = false;
      }

      await inventoryItem.save();
    })
  );
}

function buildPOPayload(body = {}) {
  const payload = {};
  if (body.vendor !== undefined) payload.vendor = body.vendor;
  if (body.status !== undefined) {
    const status = String(body.status || '').trim().toLowerCase();
    if (VALID_STATUSES.has(status)) {
      payload.status = status;
    } else {
      payload.status = null;
    }
  }
  if (body.notes !== undefined) payload.notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  if (body.reference !== undefined)
    payload.reference = typeof body.reference === 'string' ? body.reference.trim() : '';
  return payload;
}

async function createPO(req, res) {
  try {
    const { vendor, items, status, notes, reference } = req.body || {};
    if (!isValidObjectId(vendor)) {
      return res.status(400).json({ message: 'Valid vendor is required' });
    }
    const { error, normalized } = normalizePOItems(items || []);
    if (error) return res.status(400).json({ message: error });
    const newStatus = status ? String(status).trim().toLowerCase() : 'draft';
    if (!VALID_STATUSES.has(newStatus)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    if (process.env.NODE_ENV !== 'production') {
      console.log('createPO status', {
        reqStatus: status,
        derivedStatus: newStatus,
      });
    }
    const payload = {
      vendor,
      items: normalized,
      status: newStatus,
      notes: typeof notes === 'string' ? notes.trim() : '',
      reference: typeof reference === 'string' ? reference.trim() : '',
    };
    if (newStatus === 'received') {
      const vendorName = await resolveVendorName(vendor);
      await ensureInventoryItemsForLines(normalized, {
        poId: null,
        prevStatus: null,
        nextStatus: newStatus,
        vendorName,
        poNotes: payload.notes || '',
        defaultLocation: 'warehouse',
      });
      payload.receivedAt = new Date();
    }
    const po = await PurchaseOrder.create(payload);
    if (newStatus === 'received') {
      try {
        await incrementInventory(po.items);
      } catch (invErr) {
        console.error('inventory increment error on createPO:', invErr);
      }
    }
    res.status(201).json(po);
  } catch (err) {
    console.error('createPO error:', err);
    res.status(500).json({ message: 'Failed to create purchase order' });
  }
}

async function getPOs(req, res) {
  try {
    const pos = await PurchaseOrder.find().populate('vendor', 'name').sort({ createdAt: -1 }).lean();
    res.json(pos);
  } catch (err) {
    console.error('getPOs error:', err);
    res.status(500).json({ message: 'Failed to fetch purchase orders' });
  }
}

async function getPO(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ message: 'Invalid purchase order id' });
    const po = await PurchaseOrder.findById(id).populate('vendor', 'name');
    if (!po) return res.status(404).json({ message: 'Purchase order not found' });
    res.json(po);
  } catch (err) {
    console.error('getPO error:', err);
    res.status(500).json({ message: 'Failed to fetch purchase order' });
  }
}

async function updatePO(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ message: 'Invalid purchase order id' });
    const existing = await PurchaseOrder.findById(id);
    if (!existing) return res.status(404).json({ message: 'Purchase order not found' });

    const payload = buildPOPayload(req.body);
    if (req.body.items !== undefined) {
      const { error, normalized } = normalizePOItems(req.body.items);
      if (error) return res.status(400).json({ message: error });
      payload.items = normalized;
    }
    if (req.body.vendor !== undefined) {
      if (!isValidObjectId(req.body.vendor)) {
        return res.status(400).json({ message: 'Valid vendor is required' });
      }
      payload.vendor = req.body.vendor;
    }

    if ('status' in payload && payload.status === null) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    let effectiveItems = payload.items;
    const nextStatus = payload.status || existing.status;
    if (process.env.NODE_ENV !== 'production') {
      console.log('updatePO status', {
        poId: id,
        reqStatus: req.body?.status,
        prevStatus: existing.status,
        nextStatus,
      });
    }
    const wasReceived = existing.status === 'received';
    const willBeReceived = nextStatus === 'received' && !wasReceived;
    const willRollbackReceived = wasReceived && nextStatus !== 'received';
    if (willBeReceived) {
      if (!effectiveItems) {
        effectiveItems = cloneLineItems(existing.items);
      }
      const effectiveVendorId = payload.vendor || existing.vendor;
      const effectiveNotes =
        typeof payload.notes === 'string' ? payload.notes : existing.notes || '';
      const vendorName = await resolveVendorName(effectiveVendorId);
      await ensureInventoryItemsForLines(effectiveItems, {
        poId: id,
        prevStatus: existing.status,
        nextStatus,
        vendorName,
        poNotes: String(effectiveNotes || '').trim(),
        defaultLocation: 'warehouse',
      });
      payload.items = effectiveItems;
      payload.receivedAt = payload.receivedAt || new Date();
    } else if (payload.items) {
      payload.items = effectiveItems;
    }
    if (willRollbackReceived) {
      payload.receivedAt = null;
    }

    const po = await PurchaseOrder.findByIdAndUpdate(id, payload, { new: true, runValidators: true });
    if (!po) return res.status(404).json({ message: 'Purchase order not found' });

    if (willBeReceived) {
      try {
        await incrementInventory(po.items);
      } catch (invErr) {
        console.error('inventory increment error on updatePO:', invErr);
      }
    }
    if (willRollbackReceived) {
      try {
        await decrementInventory(existing.items);
      } catch (invErr) {
        console.error('inventory decrement error on updatePO rollback:', invErr);
      }
    }

    res.json(po);
  } catch (err) {
    console.error('updatePO error:', err);
    res.status(500).json({ message: 'Failed to update purchase order' });
  }
}

async function deletePO(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ message: 'Invalid purchase order id' });
    const deleted = await PurchaseOrder.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ message: 'Purchase order not found' });
    res.json({ message: 'Purchase order deleted' });
  } catch (err) {
    console.error('deletePO error:', err);
    res.status(500).json({ message: 'Failed to delete purchase order' });
  }
}

module.exports = {
  createPO,
  getPOs,
  getPO,
  updatePO,
  deletePO,
};
