const mongoose = require("mongoose");

const warUnitStateSchema = new mongoose.Schema(
  {
    base: { type: mongoose.Schema.Types.ObjectId, ref: "WarBase", required: true },
    unitTemplate: { type: mongoose.Schema.Types.ObjectId, ref: "WarUnitTemplate", required: true },
    level: { type: Number, default: 0 },
    upgradeLabel: { type: String, default: "" },
    upgradeEndTime: { type: Date, default: null },
    reminder: { type: Boolean, default: false },
  },
  { timestamps: true }
);

warUnitStateSchema.index({ base: 1, unitTemplate: 1 }, { unique: true });

module.exports = mongoose.model("WarUnitState", warUnitStateSchema);
