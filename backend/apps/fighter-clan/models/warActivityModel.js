const mongoose = require("mongoose");

const warActivitySchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    entityType: {
      type: String,
      enum: ["base", "event", "note", "recurring", "snapshot", "backup", "building"],
      required: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

warActivitySchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model("WarActivity", warActivitySchema);
