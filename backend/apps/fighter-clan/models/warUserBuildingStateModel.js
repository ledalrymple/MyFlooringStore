const mongoose = require("mongoose");

const warUserBuildingStateSchema = new mongoose.Schema(
  {
    warUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WarUser",
      required: true,
      index: true,
    },
    base: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WarBase",
      required: true,
      index: true,
    },
    building: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WarBuilding",
      required: true,
      index: true,
    },
    level: {
      type: Number,
      min: 1,
    },
    upgradeLabel: {
      type: String,
      default: "",
    },
    upgradeEndsAt: {
      type: Date,
      default: null,
    },
    upgradeStartedAt: {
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
    reminderEnabled: {
      type: Boolean,
      default: false,
    },
    reminderClaimedAt: {
      type: Date,
      default: null,
    },
    reminderSentAt: {
      type: Date,
      default: null,
    },
    reminderAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    reminderLastError: {
      type: String,
      default: null,
      maxlength: 500,
    },
  },
  { timestamps: true }
);

warUserBuildingStateSchema.index({ warUser: 1, base: 1, building: 1 }, { unique: true });
warUserBuildingStateSchema.index(
  { reminderEnabled: 1, upgradeEndsAt: 1, reminderSentAt: 1, reminderClaimedAt: 1 }
);

module.exports = mongoose.model("WarUserBuildingState", warUserBuildingStateSchema);
