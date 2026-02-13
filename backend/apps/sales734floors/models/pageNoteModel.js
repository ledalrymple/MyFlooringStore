const mongoose = require('mongoose');

const pageNoteSchema = new mongoose.Schema(
  {
    moduleKey: { type: String, required: true, trim: true, index: true },
    pageId: { type: String, required: true, trim: true, index: true },
    text: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'done'],
      default: 'open',
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'med', 'high'],
      default: 'med',
    },
    tags: { type: [String], default: [] },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

pageNoteSchema.index({ moduleKey: 1, pageId: 1, status: 1, updatedAt: -1 });
pageNoteSchema.index({ text: 'text' });

module.exports = mongoose.model('PageNote', pageNoteSchema);
