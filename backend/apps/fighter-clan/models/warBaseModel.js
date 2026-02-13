const mongoose = require("mongoose");
const { createClientKey } = require("../utils/clientKey");

const warBaseSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    clientKey: {
      type: String,
      trim: true,
      default: () => createClientKey("base"),
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    server: {
      type: String,
      trim: true,
    },
    faction: {
      type: String,
      enum: ["Iron Guard", "Spartan", "Unknown"],
      default: "Unknown",
    },
    level: {
      type: Number,
      default: 1,
    },
    homeSector: {
      type: Number,
      min: 1,
      max: 200,
    },
    coords: {
      x: { type: Number },
      y: { type: Number },
    },
    tags: {
      type: [String],
      default: [],
    },
    notes: {
      type: String,
      trim: true,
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
  {
    timestamps: true,
  }
);

warBaseSchema.index({ owner: 1, clientKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("WarBase", warBaseSchema);
