const Quote = require('../models/Quote');
const Customer = require('../models/customerModel');
const { getNormalizedSetting } = require('../services/settingsService');
const { buildQuoteNumber } = require('../services/quoteNumberService');
const { normalizeLineItems } = require('../utils/lineItemUtils');
const { parseOptionalNonNegativeNumber } = require('../utils/numberUtils');
const { isValidObjectId } = require('../utils/validationUtils');

function convertRoomToLineItem(room, productId, pricePerUnit) {
  const quantity = Math.max(0, Math.ceil(Number(room?.totalWithWaste) || 0));
  return {
    name: `Room: ${room?.name || 'Measured space'}`,
    inventoryItemId: productId,
    quantity,
    price: Number(pricePerUnit) || 0,
    note: `Dimensions: ${room?.width || 0} x ${room?.length || 0}`,
  };
}

const QUOTE_STATUSES = new Set(['draft', 'sent', 'accepted', 'rejected', 'expired']);

const sanitizeQuoteStatus = (status, fallback = 'draft') => {
  if (!status) return fallback;
  const normalized = status.toString().trim().toLowerCase();
  if (QUOTE_STATUSES.has(normalized)) return normalized;
  return null;
};

async function createQuote(req, res) {
  try {
    const { data: ordersQuotesConfig } = await getNormalizedSetting('ordersQuotes');
    const defaultStatus = sanitizeQuoteStatus(ordersQuotesConfig.defaultQuoteStatus, 'draft');
    const {
      customerId,
      title = '',
      number,
      items = [],
      subtotal,
      tax,
      total,
      status,
      notes = '',
      validUntil,
    } = req.body || {};

    if (!customerId) return res.status(400).json({ message: 'customerId is required' });
    const customer = await Customer.findById(customerId);
    if (!customer) return res.status(404).json({ message: 'Customer not found' });

    const requestedStatus = typeof status === 'string' ? status.toString().trim() : '';
    let finalStatus;
    if (requestedStatus) {
      finalStatus = sanitizeQuoteStatus(requestedStatus);
      if (!finalStatus) {
        return res.status(400).json({ message: 'Invalid quote status' });
      }
    } else {
      finalStatus = defaultStatus;
    }

    const nextNumber = await buildQuoteNumber(number, ordersQuotesConfig);

    const normalizedItemsResult = normalizeLineItems(items);
    if (normalizedItemsResult.error) {
      return res.status(400).json({ message: normalizedItemsResult.error });
    }
    const normalizedItems = normalizedItemsResult.items;
    const computedSubtotal = normalizedItemsResult.computedSubtotal;

    const subtotalResult = parseOptionalNonNegativeNumber(subtotal, 'subtotal');
    if (subtotalResult.error) return res.status(400).json({ message: subtotalResult.error });
    const finalSubtotal = subtotalResult.value ?? computedSubtotal;

    const taxResult = parseOptionalNonNegativeNumber(tax, 'tax');
    if (taxResult.error) return res.status(400).json({ message: taxResult.error });
    const finalTax = taxResult.value ?? 0;

    const totalResult = parseOptionalNonNegativeNumber(total, 'total');
    if (totalResult.error) return res.status(400).json({ message: totalResult.error });
    const finalTotal = totalResult.value ?? finalSubtotal + finalTax;

    const quote = await Quote.create({
      customer: customerId,
      title: title?.trim() || '',
      number: nextNumber,
      items: normalizedItems,
      subtotal: finalSubtotal,
      tax: finalTax,
      total: finalTotal,
      status: finalStatus,
      notes,
      validUntil: validUntil ? new Date(validUntil) : undefined,
      createdBy: req.user?._id,
    });

    res.status(201).json(quote);
  } catch (err) {
    console.error('createQuote error:', err);
    res.status(500).json({ message: err?.message || 'Failed to create quote' });
  }
}

async function listQuotes(req, res) {
  try {
    const { customerId } = req.query || {};
    const query = customerId ? { customer: customerId } : {};
    const quotes = await Quote.find(query)
      .populate('customer', 'name email phone address zip city state')
      .sort({ createdAt: -1 })
      .lean();
    res.json(quotes);
  } catch (err) {
    console.error('listQuotes error:', err);
    res.status(500).json({ message: 'Failed to fetch quotes' });
  }
}

async function getQuote(req, res) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid quote ID' });
    }
    const quote = await Quote.findById(req.params.id).populate('customer', 'name email phone address zip city state');
    if (!quote) return res.status(404).json({ message: 'Quote not found' });
    res.json(quote);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch quote' });
  }
}

async function updateQuote(req, res) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid quote ID' });
    }
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body || {};
    const allowedFields = [
      "status",
      "items",
      "notes",
      "subtotal",
      "tax",
      "total",
      "number",
      "title",
      "validUntil",
      "customerId",
    ];

    const update = {};
    for (const key of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(body, key) && body[key] !== undefined) {
        update[key] = body[key];
      }
    }

    let computedSubtotal;
    if (update.items) {
      const normalizedResult = normalizeLineItems(update.items);
      if (normalizedResult.error) {
        return res.status(400).json({ message: normalizedResult.error });
      }
      update.items = normalizedResult.items;
      computedSubtotal = normalizedResult.computedSubtotal;
    }

    if (update.number) update.number = update.number.trim();
    if (update.title) update.title = update.title.trim();
    if (update.validUntil) update.validUntil = new Date(update.validUntil);

    if (update.status !== undefined) {
      const sanitized = sanitizeQuoteStatus(update.status);
      if (!sanitized) {
        return res.status(400).json({ message: 'Invalid quote status' });
      }
      update.status = sanitized;
    }

    const parseNumberField = (field) => {
      if (!Object.prototype.hasOwnProperty.call(update, field)) {
        return { value: undefined };
      }
      const result = parseOptionalNonNegativeNumber(update[field], field);
      if (result.error) return { error: result.error };
      update[field] = result.value;
      return { value: result.value };
    };

    const subtotalValue = parseNumberField('subtotal');
    if (subtotalValue.error) return res.status(400).json({ message: subtotalValue.error });

    if (computedSubtotal !== undefined) {
      update.subtotal = subtotalValue.value ?? computedSubtotal;
    }

    const taxValueResult = parseNumberField('tax');
    if (taxValueResult.error) return res.status(400).json({ message: taxValueResult.error });
    const taxForTotal = taxValueResult.value ?? 0;

    if (Object.prototype.hasOwnProperty.call(update, 'total')) {
      const totalResult = parseOptionalNonNegativeNumber(update.total, 'total');
      if (totalResult.error) return res.status(400).json({ message: totalResult.error });
      update.total = totalResult.value;
    } else if (computedSubtotal !== undefined) {
      update.total = (update.subtotal ?? computedSubtotal) + taxForTotal;
    }

    if (update.customerId) {
      update.customer = update.customerId;
      delete update.customerId;
    }

    const quote = await Quote.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    }).populate("customer", "name email phone address zip city state");
    if (!quote) return res.status(404).json({ message: "Quote not found" });
    res.json(quote);
  } catch (err) {
    console.error("updateQuote error:", err);
    res.status(500).json({ message: "Failed to update quote" });
  }
}

async function deleteQuote(req, res) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid quote ID' });
    }
    const deleted = await Quote.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Quote not found' });
    res.json({ message: 'Quote deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete quote' });
  }
}

async function listMyQuotes(req, res) {
  try {
    const quotes = await Quote.find({ customer: req.customer._id }).sort({ createdAt: -1 }).lean();
    res.json(quotes);
  } catch (err) {
    console.error('listMyQuotes error:', err);
    res.status(500).json({ message: 'Failed to fetch quotes' });
  }
}

module.exports = {
  createQuote,
  listQuotes,
  getQuote,
  updateQuote,
  deleteQuote,
  listMyQuotes,
  convertRoomToLineItem,
};
