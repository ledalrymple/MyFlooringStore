const mongoose = require('mongoose');
const { getLedalrympleConnection } = require('../utils/db');

const groupSchema = new mongoose.Schema(
  {
    householdId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalHousehold', required: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['everyone', 'custom'], default: 'custom' },
    description: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
  },
  { timestamps: true }
);

let GroupModel;
function getGroupModel() {
  if (!GroupModel) {
    GroupModel = getLedalrympleConnection().model('LedalGroup', groupSchema);
  }
  return GroupModel;
}

module.exports = { getGroupModel };
