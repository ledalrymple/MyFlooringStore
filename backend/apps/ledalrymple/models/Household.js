const mongoose = require('mongoose');
const { getLedalrympleConnection } = require('../utils/db');

const householdSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    everyoneGroupId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalGroup' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    reminders: [{ type: String }],
    notificationPrefs: {
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
      push: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

let HouseholdModel;
function getHouseholdModel() {
  if (!HouseholdModel) {
    HouseholdModel = getLedalrympleConnection().model('LedalHousehold', householdSchema);
  }
  return HouseholdModel;
}

module.exports = { getHouseholdModel };
