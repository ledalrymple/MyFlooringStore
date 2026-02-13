const Order = require('../models/Order');
const Customer = require('../models/customerModel');
const Quote = require('../models/Quote');
const inventoryUsageService = require('../services/inventoryUsageService');
const lotSalesService = require('../services/lotSalesService');
const { getNormalizedSetting } = require('../services/settingsService');
const { buildQuoteNumber } = require('../services/quoteNumberService');
const { normalizeLineItems } = require('../utils/lineItemUtils');
const { parseOptionalNonNegativeNumber } = require('../utils/numberUtils');
const { isValidObjectId } = require('../utils/validationUtils');

const ORDER_STATUSES = new Set(['pending', 'processing', 'completed', 'cancelled']);

const sanitizeStatus = (status, fallback = 'pending') => {
  if (!status) return fallback;
  const normalized = status.toString().trim().toLowerCase();
  if (ORDER_STATUSES.has(normalized)) return normalized;
  return null;
};

async function createOrder(req, res) {
  try {
    const { customerId, status, items = [], notes = '', subtotal, tax, total, number } = req.body || {};
    if (!customerId) return res.status(400).json({ message: 'customerId is required' });
    const customer = await Customer.findById(customerId);
    if (!customer) return res.status(404).json({ message: 'Customer not found' });

    let nextNumber = number?.trim();
    if (!nextNumber) {
      const count = await Order.countDocuments();
      nextNumber = `O-${String(count + 1).padStart(5, '0')}`;
    }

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

    const sanitizedStatus = sanitizeStatus(status);
    if (status && sanitizedStatus === null) {
      return res.status(400).json({ message: 'Invalid order status' });
    }

    const order = await Order.create({
      customer: customerId,
      number: nextNumber,
      status: sanitizedStatus,
      items: normalizedItems,
      subtotal: finalSubtotal,
      tax: finalTax,
      total: finalTotal,
      notes,
      createdBy: req.user?._id,
    });

    try {
      await inventoryUsageService.adjustInventoryForOrder(null, order);
    } catch (inventoryErr) {
      console.error('inventory adjustment error on createOrder:', inventoryErr);
    }
    try {
      await lotSalesService.adjustLotSalesForOrder(null, order);
    } catch (salesErr) {
      console.error('lot sales sync error on createOrder:', salesErr);
    }

    res.status(201).json(order);
  } catch (err) {
    console.error('createOrder error:', err);
    res.status(500).json({ message: err?.message || 'Failed to create order' });
  }
}

async function listOrders(req, res) {
  try {
    const { customerId } = req.query || {};
    const query = customerId ? { customer: customerId } : {};
    const orders = await Order.find(query)
      .populate('customer', 'name email phone address zip city state')
      .sort({ createdAt: -1 })
      .lean();
    res.json(orders);
  } catch (err) {
    console.error('listOrders error:', err);
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
}

async function getOrder(req, res) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order ID' });
    }
    const order = await Order.findById(req.params.id).populate('customer', 'name email phone address zip city state');
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json(order);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch order' });
  }
}

async function updateOrder(req, res) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order ID' });
    }
    const body = req.body || {};
    const existingOrder = await Order.findById(req.params.id).lean();
    if (!existingOrder) return res.status(404).json({ message: "Order not found" });
    const allowedFields = [
      "status",
      "items",
      "notes",
      "subtotal",
      "tax",
      "total",
      "number",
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

    if (update.status !== undefined) {
      const sanitized = sanitizeStatus(update.status);
      if (sanitized === null) {
        return res.status(400).json({ message: 'Invalid order status' });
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

    const taxValueResult = parseNumberField('tax');
    if (taxValueResult.error) return res.status(400).json({ message: taxValueResult.error });
    const taxValue = taxValueResult.value ?? existingOrder.tax ?? 0;

    if (computedSubtotal !== undefined) {
      update.subtotal = subtotalValue.value ?? computedSubtotal;
    }

    if (!Object.prototype.hasOwnProperty.call(update, 'tax') && computedSubtotal !== undefined) {
      update.tax = existingOrder.tax ?? 0;
    }

    if (Object.prototype.hasOwnProperty.call(update, 'total')) {
      const totalResult = parseOptionalNonNegativeNumber(update.total, 'total');
      if (totalResult.error) return res.status(400).json({ message: totalResult.error });
      update.total = totalResult.value;
    } else if (computedSubtotal !== undefined) {
      update.total = (update.subtotal ?? computedSubtotal) + (update.tax ?? taxValue);
    }

    if (update.customerId) {
      update.customer = update.customerId;
      delete update.customerId;
    }

    const order = await Order.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    }).populate("customer", "name email phone address zip city state");
    if (!order) return res.status(404).json({ message: "Order not found" });
    try {
      await inventoryUsageService.adjustInventoryForOrder(existingOrder, order);
    } catch (inventoryErr) {
      console.error("inventory adjustment error on updateOrder:", inventoryErr);
    }
    try {
      await lotSalesService.adjustLotSalesForOrder(existingOrder, order);
    } catch (salesErr) {
      console.error("lot sales sync error on updateOrder:", salesErr);
    }
    res.json(order);
  } catch (err) {
    console.error("updateOrder error:", err);
    res.status(500).json({ message: "Failed to update order" });
  }
}

async function deleteOrder(req, res) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order ID' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    try {
      await inventoryUsageService.adjustInventoryForOrder(order, null);
    } catch (inventoryErr) {
      console.error('inventory adjustment error on deleteOrder:', inventoryErr);
    }
    try {
      await lotSalesService.adjustLotSalesForOrder(order, null);
    } catch (salesErr) {
      console.error('lot sales sync error on deleteOrder:', salesErr);
    }
    await order.deleteOne();
    res.json({ message: 'Order deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete order' });
  }
}

async function createOrderFromQuote(req, res) {
  try {
    const quoteId = req.params.id;
    if (!isValidObjectId(quoteId)) {
      return res.status(400).json({ message: 'Invalid quote ID' });
    }
    const quote = await Quote.findById(quoteId).populate('customer');
    if (!quote) return res.status(404).json({ message: 'Quote not found' });
    const payload = {
      customerId: quote.customer?._id || quote.customer,
      status: 'processing',
      items: quote.items || [],
      subtotal: quote.subtotal,
      tax: quote.tax,
      total: quote.total,
      notes: quote.notes || '',
      number: null,
    };
    req.body = payload;
    await createOrder(req, res);
    await Quote.findByIdAndDelete(quoteId);
  } catch (err) {
    console.error('createOrderFromQuote error:', err);
    res.status(500).json({ message: err?.message || 'Failed to create order from quote' });
  }
}

async function revertOrderToQuote(req, res) {
  try {
    const orderId = req.params.id;
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({ message: 'Invalid order ID' });
    }
    const order = await Order.findById(orderId).populate('customer');
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const { data: ordersQuotesConfig } = await getNormalizedSetting('ordersQuotes');
    const nextNumber = await buildQuoteNumber(null, ordersQuotesConfig);
    const defaultStatus = ordersQuotesConfig.defaultQuoteStatus || 'draft';

    const quote = await Quote.create({
      customer: order.customer?._id || order.customer,
      title: order.notes || '',
      number: nextNumber,
      items: order.items || [],
      subtotal: order.subtotal || 0,
      tax: order.tax || 0,
      total: order.total || 0,
      status: defaultStatus,
      notes: order.notes || '',
      createdBy: req.user?._id,
    });

    try {
      await inventoryUsageService.adjustInventoryForOrder(order, null);
    } catch (inventoryErr) {
      console.error('inventory adjustment error on revertOrderToQuote:', inventoryErr);
    }
    try {
      await lotSalesService.adjustLotSalesForOrder(order, null);
    } catch (salesErr) {
      console.error('lot sales sync error on revertOrderToQuote:', salesErr);
    }

    await Order.findByIdAndDelete(orderId);

    res.status(201).json({ message: 'Order reverted to quote', quote });
  } catch (err) {
    console.error('revertOrderToQuote error:', err);
    res.status(500).json({ message: err?.message || 'Failed to revert order to quote' });
  }
}

module.exports = {
  createOrder,
  listOrders,
  getOrder,
  updateOrder,
  deleteOrder,
  createOrderFromQuote,
  revertOrderToQuote,
};
