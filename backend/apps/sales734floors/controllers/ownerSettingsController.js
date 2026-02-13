const BusinessSettings = require('../models/BusinessSettings');

const ALLOWED_FIELDS = [
  'companyName',
  'companyEmail',
  'companyPhone',
  'companyAddress',
  'defaultTaxRate',
  'defaultWastePercent',
  'enableMeasurementModule',
  'enablePurchasingModule',
  'enableCustomerPortal',
  'enableActionToolbars',
  'enableSortToolbars',
  'enableSearchToolbars',
];

function sanitizeNumber(value) {
  if (value === undefined || value === null) return null;
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return null;
  return Math.max(0, numberValue);
}

async function getSettingsDocument() {
  let settings = await BusinessSettings.findOne();
  if (!settings) {
    settings = await BusinessSettings.create({});
  }
  return settings;
}

async function getOwnerSettings(req, res) {
  try {
    const settings = await getSettingsDocument();
    res.json(settings);
  } catch (err) {
    console.error('getOwnerSettings error:', err);
    res.status(500).json({ message: 'Failed to load owner settings' });
  }
}

async function updateOwnerSettings(req, res) {
  try {
    const payload = {};
    for (const field of ALLOWED_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        const value = req.body[field];
        if (field === 'defaultTaxRate' || field === 'defaultWastePercent') {
          const numeric = sanitizeNumber(value);
          if (numeric === null) {
            return res.status(400).json({ message: `${field} must be a number >= 0` });
          }
          payload[field] = numeric;
        } else if (
          field === 'enableMeasurementModule' ||
          field === 'enablePurchasingModule' ||
          field === 'enableCustomerPortal' ||
          field === 'enableActionToolbars' ||
          field === 'enableSortToolbars' ||
          field === 'enableSearchToolbars'
        ) {
          payload[field] = Boolean(value);
        } else {
          payload[field] = typeof value === 'string' ? value.trim() : value;
        }
      }
    }

    const settings = await getSettingsDocument();
    Object.assign(settings, payload);
    await settings.save();
    res.json(settings);
  } catch (err) {
    console.error('updateOwnerSettings error:', err);
    res.status(500).json({ message: 'Failed to update owner settings' });
  }
}

module.exports = {
  getOwnerSettings,
  updateOwnerSettings,
};
