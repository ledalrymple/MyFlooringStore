const mongoose = require('mongoose');

const themeSettingsSchema = new mongoose.Schema(
  {
    scope: { type: String, enum: ['global'], default: 'global', unique: true },
    defaultMode: { type: String, enum: ['system', 'light', 'dark'], default: 'dark' },
    defaultTheme: { type: String, enum: ['slate', 'teal', 'orange', 'purple'], default: 'slate' },
    allowUserOverride: { type: Boolean, default: true },
  },
  { timestamps: true }
);

themeSettingsSchema.index({ scope: 1 }, { unique: true });

module.exports = mongoose.model('ThemeSettings', themeSettingsSchema);
