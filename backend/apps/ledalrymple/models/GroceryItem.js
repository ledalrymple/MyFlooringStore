const mongoose = require('mongoose');
const { getLedalrympleConnection } = require('../utils/db');

const groceryItemSchema = new mongoose.Schema(
  {
    householdId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalHousehold', required: true },
    listId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalGroceryList', required: true },
    name: { type: String, required: true, trim: true },
    quantity: { type: String, trim: true },
    unit: { type: String, trim: true },
    purchased: { type: Boolean, default: false },
    purchasedAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    reminders: [{ type: String }],
  },
  { timestamps: true }
);

let GroceryItemModel;
function getGroceryItemModel() {
  if (!GroceryItemModel) {
    GroceryItemModel = getLedalrympleConnection().model('LedalGroceryItem', groceryItemSchema);
  }
  return GroceryItemModel;
}

module.exports = { getGroceryItemModel };
