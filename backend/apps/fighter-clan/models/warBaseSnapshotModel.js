const mongoose = require("mongoose");
const { createClientKey } = require("../utils/clientKey");

const snapshotSchema = new mongoose.Schema(
  {
    clientKey: {
      type: String,
      trim: true,
      default: () => createClientKey("snapshot"),
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    base: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WarBase",
      required: true,
      index: true,
    },
    label: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    capturedAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    baseState: {
      name: String,
      server: String,
      faction: String,
      level: Number,
      coords: {
        x: Number,
        y: Number,
      },
      tags: [String],
      notes: String,
      isArchived: Boolean,
    },
    extra: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  {
    timestamps: true,
  }
);

snapshotSchema.index({ owner: 1, clientKey: 1 }, { unique: true, sparse: true });
snapshotSchema.index({ owner: 1, base: 1, capturedAt: -1 });

module.exports = mongoose.model("WarBaseSnapshot", snapshotSchema);
