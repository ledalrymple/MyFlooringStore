const mongoose = require('mongoose');
const { getLedalrympleConnection } = require('../utils/db');

const themeSchema = new mongoose.Schema(
  {
    householdId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalHousehold' },
    name: { type: String, required: true, trim: true },
    tokens: { type: Map, of: String, default: {} },
    isDefault: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
  },
  { timestamps: true }
);

let ThemeModel;
function getThemeModel() {
  if (!ThemeModel) {
    ThemeModel = getLedalrympleConnection().model('LedalTheme', themeSchema);
  }
  return ThemeModel;
}

module.exports = { getThemeModel };
