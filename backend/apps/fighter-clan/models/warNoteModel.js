const mongoose = require("mongoose");
const { createClientKey } = require("../utils/clientKey");

const warNoteSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    clientKey: {
      type: String,
      trim: true,
      default: () => createClientKey("note"),
    },
    scope: {
      type: String,
      enum: ["global", "base", "event"],
      default: "global",
    },
    base: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WarBase",
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WarEvent",
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
    pinned: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

warNoteSchema.index({ owner: 1, clientKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("WarNote", warNoteSchema);
