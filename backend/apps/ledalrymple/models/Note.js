const mongoose = require('mongoose');
const { getLedalrympleConnection } = require('../utils/db');

const checklistSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true },
    done: { type: Boolean, default: false },
    doneAt: { type: Date },
  },
  { _id: true }
);

const noteSchema = new mongoose.Schema(
  {
    householdId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalHousehold' },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser', required: true },
    type: { type: String, enum: ['personal', 'household'], default: 'personal' },
    title: { type: String, trim: true },
    body: { type: String, trim: true },
    checklist: [checklistSchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    reminders: [{ type: String }],
  },
  { timestamps: true }
);

let NoteModel;
function getNoteModel() {
  if (!NoteModel) {
    NoteModel = getLedalrympleConnection().model('LedalNote', noteSchema);
  }
  return NoteModel;
}

module.exports = { getNoteModel };
