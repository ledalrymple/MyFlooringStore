const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    abbr: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 6,
    },
    measurementAbbr: { type: String, trim: true, default: '' },
    active: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Category', categorySchema);
