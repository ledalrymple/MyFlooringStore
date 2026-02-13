const mongoose = require('mongoose');
const { getLedalrympleConnection } = require('../utils/db');

const rsvpSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser', required: true },
    status: { type: String, enum: ['yes', 'no', 'maybe'], default: 'maybe' },
    respondedAt: { type: Date },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    householdId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalHousehold', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    location: { type: String, trim: true },
    start: { type: Date, required: true },
    end: { type: Date },
    visibility: { type: String, enum: ['everyone', 'livein', 'private'], default: 'everyone' },
    attendees: [rsvpSchema],
    reminders: [{ type: String }],
    notificationPrefs: {
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
      push: { type: Boolean, default: false },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
  },
  { timestamps: true }
);

let EventModel;
function getEventModel() {
  if (!EventModel) {
    EventModel = getLedalrympleConnection().model('LedalEvent', eventSchema);
  }
  return EventModel;
}

module.exports = { getEventModel };
