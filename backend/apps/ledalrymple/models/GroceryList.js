const mongoose = require('mongoose');
const { getLedalrympleConnection } = require('../utils/db');

const groceryListSchema = new mongoose.Schema(
  {
    householdId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalHousehold', required: true },
    name: { type: String, required: true, trim: true },
    isArchived: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    reminders: [{ type: String }],
  },
  { timestamps: true }
);

let GroceryListModel;
function getGroceryListModel() {
  if (!GroceryListModel) {
    GroceryListModel = getLedalrympleConnection().model('LedalGroceryList', groceryListSchema);
  }
  return GroceryListModel;
}

module.exports = { getGroceryListModel };
