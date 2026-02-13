const mongoose = require('mongoose');
const { getLedalrympleConnection } = require('../utils/db');

const userSchema = new mongoose.Schema(
  {
    householdId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalHousehold' },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ['owner', 'family', 'kid'], default: 'family' },
    isLiveIn: { type: Boolean, default: true },
    themeId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalTheme' },
    notificationPrefs: {
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
      push: { type: Boolean, default: false },
    },
    reminders: [{ type: String }],
    lastLoginAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
  },
  { timestamps: true }
);

let UserModel;
function getUserModel() {
  if (!UserModel) {
    UserModel = getLedalrympleConnection().model('LedalUser', userSchema);
  }
  return UserModel;
}

module.exports = { getUserModel };
