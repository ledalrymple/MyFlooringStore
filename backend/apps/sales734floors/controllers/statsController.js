const User = require('../models/User');
const Customer = require('../models/customerModel');
const Quote = require('../models/Quote');
const Order = require('../models/Order');
const InventoryItem = require('../models/inventoryItemModel');

const COMMITTED_STATUSES = new Set(['sold', 'completed']);

function isCommittedStatus(status) {
  if (!status && status !== 0) return false;
  return COMMITTED_STATUSES.has(String(status).trim().toLowerCase());
}

// Build a lookup for aggregated rows keyed by status for reuse across endpoints.
function buildStatusMap(rows = []) {
  return rows.reduce((acc, row) => {
    const key = row._id || 'unknown';
    acc[key] = {
      count: row.count || 0,
      total: row.total || 0,
    };
    return acc;
  }, {});
}

// Sum counts and totals from a status map while guarding against missing values.
function summarizeStatusTotals(map = {}) {
  return Object.values(map).reduce(
    (acc, entry) => {
      acc.count += entry.count || 0;
      acc.total += entry.total || 0;
      return acc;
    },
    { count: 0, total: 0 }
  );
}

// Returns basic counts and totals for dashboard stats
exports.getAdminStats = async (req, res, next) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [users, customers, newCustomers, quotesAgg, ordersAgg, customersTimeline] = await Promise.all([
      User.countDocuments(),
      Customer.countDocuments(),
      Customer.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      Quote.aggregate([
        {
          $addFields: {
            computedTotal: {
              $ifNull: [
                '$total',
                {
                  $add: [
                    { $ifNull: ['$subtotal', 0] },
                    { $ifNull: ['$tax', 0] },
                  ],
                },
              ],
            },
          },
        },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            total: { $sum: '$computedTotal' },
          },
        },
      ]),
      Order.aggregate([
        {
          $addFields: {
            computedTotal: {
              $ifNull: [
                '$total',
                {
                  $add: [
                    { $ifNull: ['$subtotal', 0] },
                    { $ifNull: ['$tax', 0] },
                  ],
                },
              ],
            },
          },
        },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            total: { $sum: '$computedTotal' },
          },
        },
      ]),
      Customer.aggregate([
        {
          $match: { createdAt: { $gte: thirtyDaysAgo } },
        },
        {
          $group: {
            _id: {
              y: { $year: '$createdAt' },
              m: { $month: '$createdAt' },
              d: { $dayOfMonth: '$createdAt' },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.y': 1, '_id.m': 1, '_id.d': 1 } },
      ]),
    ]);

    const quoteByStatus = buildStatusMap(quotesAgg);
    const orderByStatus = buildStatusMap(ordersAgg);
    const quotesTotal = summarizeStatusTotals(quoteByStatus);
    const ordersTotal = summarizeStatusTotals(orderByStatus);

    res.json({
      users,
      customers,
      quotes: {
        totalCount: quotesTotal.count,
        totalAmount: quotesTotal.total,
        byStatus: quoteByStatus,
      },
      orders: {
        totalCount: ordersTotal.count,
        totalAmount: ordersTotal.total,
        byStatus: orderByStatus,
      },
      newCustomersLast30: newCustomers,
      customersTimeline: buildDateSeries(customersTimeline),
      fetchedAt: new Date().toISOString(),
    });
  } catch (e) {
    next(e);
  }
};

// Convert bucketed date rows into a continuous time series for the requested window.
function buildDateSeries(rows = [], days = 30) {
  const map = new Map(
    rows.map((row) => {
      const key = `${row._id.y}-${String(row._id.m).padStart(2, '0')}-${String(row._id.d).padStart(2, '0')}`;
      return [key, row.count || 0];
    })
  );
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    series.push({ date: key, count: map.get(key) || 0 });
  }
  return series;
}

function computedTotalField() {
  return {
    $ifNull: [
      '$total',
      {
        $add: [
          { $ifNull: ['$subtotal', 0] },
          { $ifNull: ['$tax', 0] },
        ],
      },
    ],
  };
}

async function getOrderAggregation() {
  const statusAgg = await Order.aggregate([
    { $addFields: { computedTotal: computedTotalField() } },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        total: { $sum: '$computedTotal' },
      },
    },
  ]);

  const recentAgg = await Order.aggregate([
    {
      $match: {
        createdAt: { $gte: (() => {
          const d = new Date();
          d.setDate(d.getDate() - 30);
          return d;
        })() },
      },
    },
    { $group: {
      _id: {
        y: { $year: '$createdAt' },
        m: { $month: '$createdAt' },
        d: { $dayOfMonth: '$createdAt' },
      },
      count: { $sum: 1 },
    }},
    { $sort: { '_id.y': 1, '_id.m': 1, '_id.d': 1 } },
  ]);

  const committedAgg = await Order.aggregate([
    { $match: { status: { $in: Array.from(COMMITTED_STATUSES) } } },
    { $addFields: { computedTotal: computedTotalField() } },
    { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$computedTotal' } } },
  ]);

  return { statusAgg, recentAgg, committedAgg };
}

exports.getOrderAnalytics = async (req, res, next) => {
  try {
    const { statusAgg, recentAgg, committedAgg } = await getOrderAggregation();
    const committedRow = committedAgg[0] || { count: 0, total: 0 };
    res.json({
      byStatus: buildStatusMap(statusAgg),
      committed: {
        count: committedRow.count || 0,
        total: committedRow.total || 0,
      },
      timeline: buildDateSeries(recentAgg),
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
};

async function getQuoteAggregation() {
  const statusAgg = await Quote.aggregate([
    { $addFields: { computedTotal: computedTotalField() } },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        total: { $sum: '$computedTotal' },
      },
    },
  ]);

  const recentAgg = await Quote.aggregate([
    {
      $match: {
        createdAt: { $gte: (() => {
          const d = new Date();
          d.setDate(d.getDate() - 30);
          return d;
        })() },
      },
    },
    { $group: {
      _id: {
        y: { $year: '$createdAt' },
        m: { $month: '$createdAt' },
        d: { $dayOfMonth: '$createdAt' },
      },
      count: { $sum: 1 },
    }},
    { $sort: { '_id.y': 1, '_id.m': 1, '_id.d': 1 } },
  ]);

  return { statusAgg, recentAgg };
}

exports.getQuoteAnalytics = async (req, res, next) => {
  try {
    const { statusAgg, recentAgg } = await getQuoteAggregation();
    res.json({
      byStatus: buildStatusMap(statusAgg),
      timeline: buildDateSeries(recentAgg),
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
};

exports.getInventoryAnalytics = async (req, res) => {
  if (!InventoryItem) {
    return res.status(500).json({ error: 'Inventory model is unavailable' });
  }

  if (typeof InventoryItem.aggregate !== 'function') {
    return res.status(500).json({ error: 'Inventory aggregation is unavailable' });
  }

  try {
    const aggregated = await InventoryItem.aggregate([
      {
        $group: {
          _id: '$productId',
          totalQuantity: { $sum: { $ifNull: ['$quantityOnHand', 0] } },
          itemCount: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          productId: '$_id',
          totalQuantity: 1,
          itemCount: 1,
        },
      },
      { $sort: { totalQuantity: -1 } },
    ]);

    return res.status(200).json({
      data: aggregated || [],
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Unable to load inventory stats' });
  }
};
