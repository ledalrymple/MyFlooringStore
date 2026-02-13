const mongoose = require("mongoose");

const warUnitTemplateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
    archived: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "WarUser" },
    scopeKey: { type: String, default: "academy", trim: true },
  },
  { timestamps: true }
);

warUnitTemplateSchema.index({ createdBy: 1, scopeKey: 1, archived: 1, order: 1 });

module.exports = mongoose.model("WarUnitTemplate", warUnitTemplateSchema);
