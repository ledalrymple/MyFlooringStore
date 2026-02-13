const mongoose = require("mongoose");
const { createClientKey } = require("../utils/clientKey");

const recurringSchema = new mongoose.Schema(
  {
    clientKey: {
      type: String,
      trim: true,
      default: () => createClientKey("recurring"),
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
    durationMinutes: {
      type: Number,
      required: true,
      min: 1,
      max: 10080,
    },
    timezone: {
      type: String,
      default: "America/Detroit",
    },
    schedule: {
      freq: {
        type: String,
        enum: ["daily", "weekly", "monthly"],
        required: true,
      },
      interval: {
        type: Number,
        default: 1,
        min: 1,
        max: 30,
      },
      byWeekday: {
        type: [Number],
        validate: {
          validator: (arr) =>
            !arr ||
            arr.every((day) => Number.isInteger(day) && day >= 0 && day <= 6),
          message: "Weekday values must be between 0 and 6",
        },
      },
      byMonthday: {
        type: [Number],
        validate: {
          validator: (arr) =>
            !arr ||
            arr.every((day) => Number.isInteger(day) && day >= 1 && day <= 31),
          message: "Monthday values must be between 1 and 31",
        },
      },
      hour: {
        type: Number,
        min: 0,
        max: 23,
        required: true,
      },
      minute: {
        type: Number,
        min: 0,
        max: 59,
        required: true,
      },
    },
    window: {
      startDate: {
        type: Date,
      },
      endDate: {
        type: Date,
      },
    },
    generation: {
      leadDays: {
        type: Number,
        default: 14,
        min: 1,
        max: 90,
      },
      lastGeneratedThrough: {
        type: Date,
      },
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
    isPaused: {
      type: Boolean,
      default: false,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  {
    timestamps: true,
  }
);

recurringSchema.index({ owner: 1, clientKey: 1 }, { unique: true, sparse: true });
recurringSchema.index({ owner: 1, isArchived: 1, isPaused: 1 });
recurringSchema.index({ owner: 1, "generation.lastGeneratedThrough": 1 });

module.exports = mongoose.model("WarRecurringEvent", recurringSchema);
