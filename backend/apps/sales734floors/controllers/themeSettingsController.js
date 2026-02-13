const ThemeSettings = require('../models/ThemeSettings');

const DEFAULT_SETTINGS = {
  defaultMode: 'dark',
  defaultTheme: 'slate',
  allowUserOverride: true,
};

const MODE_VALUES = new Set(['system', 'light', 'dark']);
const THEME_VALUES = new Set(['slate', 'teal', 'orange', 'purple']);

const normalizeValue = (value) =>
  typeof value === 'string' ? value.toLowerCase().trim() : '';

async function getThemeSettingsDocument() {
  let settings = await ThemeSettings.findOne({ scope: 'global' });
  if (!settings) {
    settings = await ThemeSettings.create({ scope: 'global', ...DEFAULT_SETTINGS });
  }
  return settings;
}

function serializeThemeSettings(settings, includeMeta = false) {
  const payload = {
    defaultMode: settings.defaultMode,
    defaultTheme: settings.defaultTheme,
    allowUserOverride: settings.allowUserOverride,
  };
  if (includeMeta) {
    payload.updatedAt = settings.updatedAt;
  }
  return payload;
}

async function getThemeSettings(req, res) {
  try {
    const settings = await getThemeSettingsDocument();
    res.json(serializeThemeSettings(settings, false));
  } catch (err) {
    console.error('getThemeSettings error:', err);
    res.status(500).json({ message: 'Failed to load theme settings' });
  }
}

async function getAdminThemeSettings(req, res) {
  try {
    const settings = await getThemeSettingsDocument();
    res.json(serializeThemeSettings(settings, true));
  } catch (err) {
    console.error('getAdminThemeSettings error:', err);
    res.status(500).json({ message: 'Failed to load theme settings' });
  }
}

async function updateAdminThemeSettings(req, res) {
  try {
    const settings = await getThemeSettingsDocument();

    if (Object.prototype.hasOwnProperty.call(req.body, 'defaultMode')) {
      const nextMode = normalizeValue(req.body.defaultMode);
      if (!MODE_VALUES.has(nextMode)) {
        return res.status(400).json({ message: 'Invalid default mode' });
      }
      settings.defaultMode = nextMode;
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'defaultTheme')) {
      const nextTheme = normalizeValue(req.body.defaultTheme);
      if (!THEME_VALUES.has(nextTheme)) {
        return res.status(400).json({ message: 'Invalid default theme' });
      }
      settings.defaultTheme = nextTheme;
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'allowUserOverride')) {
      settings.allowUserOverride = Boolean(req.body.allowUserOverride);
    }

    await settings.save();
    res.json(serializeThemeSettings(settings, true));
  } catch (err) {
    console.error('updateAdminThemeSettings error:', err);
    res.status(500).json({ message: 'Failed to update theme settings' });
  }
}

module.exports = {
  getThemeSettings,
  getAdminThemeSettings,
  updateAdminThemeSettings,
};
