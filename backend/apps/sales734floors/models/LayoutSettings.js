const mongoose = require('mongoose');

const layoutSettingsSchema = new mongoose.Schema({
  scope: { type: String, enum: ['global', 'role'], required: true },
  role: { type: String, default: null },
  pageId: { type: String, required: true },
  // Keep config flexible so both legacy widget layouts and editor JSON can be stored.
  config: { type: mongoose.Schema.Types.Mixed, default: {} }
});

layoutSettingsSchema.index({ scope: 1, role: 1, pageId: 1 }, { unique: true });

module.exports = mongoose.model('LayoutSettings', layoutSettingsSchema);
