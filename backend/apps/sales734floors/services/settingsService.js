const Setting = require('../models/Setting');

const DEFAULTS = {
  company: {
    name: '734 Floors',
    phone: '123-456-7890',
    email: 'info@734floors.com',
    address: '123 Main St',
    city: 'Ann Arbor',
    state: 'MI',
    zip: '48103',
    website: 'https://734floors.com',
  },
  ordersQuotes: {
    orderPrefix: 'O-',
    quotePrefix: 'Q-',
    defaultOrderStatus: 'pending',
    defaultQuoteStatus: 'draft',
    autoNumberOrders: true,
    autoNumberQuotes: true,
    allowPrint: true,
    allowEmail: true,
  },
  customers: {
    allowQuickSignup: true,
    requireEmailOnSignup: false,
    allowGuestNotes: true,
    defaultContactMethod: 'phone',
    notifyOnNewRequest: true,
    allowSmsUpdates: true,
    allowProfileEdits: true,
    showPhoneOnOrders: true,
  },
  staff: {
    allowStaffProfileEdits: true,
    allowStaffAvatarUploads: true,
    allowSchedulerAccess: true,
    allowTodosAccess: true,
    allowOrderEdits: true,
    allowQuoteEdits: true,
    allowInventoryEdits: true,
    requireOwnerApprovalForRoleChanges: true,
  },
};

const VALID_KEYS = new Set(Object.keys(DEFAULTS));

function normalizeCompany(payload = {}) {
  const merged = { ...DEFAULTS.company, ...(payload || {}) };
  return {
    name: (merged.name || '').trim(),
    phone: (merged.phone || '').trim(),
    email: (merged.email || '').trim(),
    address: (merged.address || '').trim(),
    city: (merged.city || '').trim(),
    state: (merged.state || '').trim(),
    zip: (merged.zip || '').trim(),
    website: (merged.website || '').trim(),
    address2: (merged.address2 || '').trim(),
  };
}

function normalizeOrdersQuotes(payload = {}) {
  const merged = { ...DEFAULTS.ordersQuotes, ...(payload || {}) };
  return {
    orderPrefix: (merged.orderPrefix || '').trim() || 'O-',
    quotePrefix: (merged.quotePrefix || '').trim() || 'Q-',
    defaultOrderStatus: merged.defaultOrderStatus || 'pending',
    defaultQuoteStatus: merged.defaultQuoteStatus || 'draft',
    autoNumberOrders: Boolean(merged.autoNumberOrders),
    autoNumberQuotes: Boolean(merged.autoNumberQuotes),
    allowPrint: Boolean(merged.allowPrint),
    allowEmail: Boolean(merged.allowEmail),
  };
}

function normalizeCustomers(payload = {}) {
  const merged = { ...DEFAULTS.customers, ...(payload || {}) };
  return {
    allowQuickSignup: Boolean(merged.allowQuickSignup),
    requireEmailOnSignup: Boolean(merged.requireEmailOnSignup),
    allowGuestNotes: Boolean(merged.allowGuestNotes),
    defaultContactMethod: merged.defaultContactMethod || 'phone',
    notifyOnNewRequest: Boolean(merged.notifyOnNewRequest),
    allowSmsUpdates: Boolean(merged.allowSmsUpdates),
    allowProfileEdits: Boolean(merged.allowProfileEdits),
    showPhoneOnOrders: Boolean(merged.showPhoneOnOrders),
  };
}

function normalizeStaff(payload = {}) {
  const merged = { ...DEFAULTS.staff, ...(payload || {}) };
  return {
    allowStaffProfileEdits: Boolean(merged.allowStaffProfileEdits),
    allowStaffAvatarUploads: Boolean(merged.allowStaffAvatarUploads),
    allowSchedulerAccess: Boolean(merged.allowSchedulerAccess),
    allowTodosAccess: Boolean(merged.allowTodosAccess),
    allowOrderEdits: Boolean(merged.allowOrderEdits),
    allowQuoteEdits: Boolean(merged.allowQuoteEdits),
    allowInventoryEdits: Boolean(merged.allowInventoryEdits),
    requireOwnerApprovalForRoleChanges: Boolean(merged.requireOwnerApprovalForRoleChanges),
  };
}

const NORMALIZERS = {
  company: normalizeCompany,
  ordersQuotes: normalizeOrdersQuotes,
  customers: normalizeCustomers,
  staff: normalizeStaff,
};

function normalizeByKey(key, payload = {}) {
  const normalizer = NORMALIZERS[key];
  if (!normalizer) {
    return payload || {};
  }
  return normalizer(payload);
}

async function getNormalizedSetting(key) {
  if (!VALID_KEYS.has(key)) {
    throw new Error('invalid setting key');
  }
  const doc = await Setting.findOne({ key }).lean();
  const data = normalizeByKey(key, (doc && doc.data) || DEFAULTS[key]);
  return {
    data,
    updatedAt: doc?.updatedAt || null,
    updatedBy: doc?.updatedBy || null,
    isDefault: !doc,
  };
}

module.exports = {
  DEFAULTS,
  VALID_KEYS,
  normalizeByKey,
  getNormalizedSetting,
};
