const Setting = require('../models/Setting');
const { VALID_KEYS, normalizeByKey, getNormalizedSetting } = require('../services/settingsService');

exports.getSetting = async (req, res, next) => {
  try {
    const { key } = req.params;
    if (!VALID_KEYS.has(key)) {
      return res.status(400).json({ error: 'invalid setting key' });
    }
    const { data, updatedAt, updatedBy, isDefault } = await getNormalizedSetting(key);
    const response = { key, data };
    if (isDefault) {
      response.isDefault = true;
    } else {
      response.updatedAt = updatedAt;
      response.updatedBy = updatedBy || null;
    }
    res.json(response);
  } catch (e) {
    next(e);
  }
};

exports.upsertSetting = async (req, res, next) => {
  try {
    const { key } = req.params;
    if (!VALID_KEYS.has(key)) {
      return res.status(400).json({ error: 'invalid setting key' });
    }
    const payload = req.body?.data;
    if (payload === undefined || payload === null || typeof payload !== 'object') {
      return res.status(400).json({ error: 'data object is required' });
    }
    const normalized = normalizeByKey(key, payload);
    const updated = await Setting.findOneAndUpdate(
      { key },
      {
        $set: {
          data: normalized,
          updatedBy: req.user?.email || null,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();
    res.json({
      key,
      data: updated.data,
      updatedAt: updated.updatedAt,
      updatedBy: updated.updatedBy || null,
    });
  } catch (e) {
    next(e);
  }
};
