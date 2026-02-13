const mongoose = require("mongoose");

const warMonthlyEventSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    day: {
      type: Number,
      required: true,
      min: 1,
      max: 31,
    },
    time: {
      type: String,
      required: true,
      trim: true,
    },
    endMonth: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    endDay: {
      type: Number,
      required: true,
      min: 1,
      max: 31,
    },
    endTime: {
      type: String,
      required: true,
      trim: true,
    },
    timeZone: {
      type: String,
      required: true,
      trim: true,
      default: "America/New_York",
    },
  },
  {
    timestamps: true,
  }
);

warMonthlyEventSchema.index({ name: 1 });

module.exports = mongoose.model("WarMonthlyEvent", warMonthlyEventSchema);
