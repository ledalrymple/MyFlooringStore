const mongoose = require("mongoose");
const { createClientKey } = require("../utils/clientKey");

const warEventSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    clientKey: {
      type: String,
      trim: true,
      default: () => createClientKey("event"),
    },
    base: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WarBase",
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ["build", "research", "upgrade", "attack", "defense", "resource", "other"],
      default: "other",
    },
    startsAt: {
      type: Date,
      required: true,
    },
    endsAt: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ["scheduled", "active", "completed", "canceled"],
      default: "scheduled",
    },
    reminderMinutes: {
      type: Number,
      default: 30,
    },
    priority: {
      type: String,
      enum: ["low", "normal", "high"],
      default: "normal",
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
    },
    recurring: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WarRecurringEvent",
    },
    recurringKey: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

warEventSchema.index({ owner: 1, clientKey: 1 }, { unique: true, sparse: true });
warEventSchema.index({ owner: 1, endsAt: 1 });
warEventSchema.index({ owner: 1, status: 1 });
warEventSchema.index({ owner: 1, recurring: 1, startsAt: 1 });

module.exports = mongoose.model("WarEvent", warEventSchema);
