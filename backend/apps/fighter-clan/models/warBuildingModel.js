const mongoose = require("mongoose");

const warBuildingSchema = new mongoose.Schema(
  {
    base: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WarBase",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    level: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },
    notes: {
      type: String,
      default: "",
    },
    upgradeLabel: {
      type: String,
      default: "",
    },
    upgradeStartedAt: {
      type: Date,
      default: null,
    },
    upgradeEndsAt: {
      type: Date,
      default: null,
    },
    upgradePriority: {
      type: String,
      enum: ["low", "normal", "high"],
      default: "normal",
    },
    upgradeNotes: {
      type: String,
      default: "",
      maxlength: 240,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    canonical: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("WarBuilding", warBuildingSchema);
