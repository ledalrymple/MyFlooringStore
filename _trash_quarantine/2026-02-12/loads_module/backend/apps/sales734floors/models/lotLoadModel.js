const mongoose = require("mongoose");

const lotLoadSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    supplier: {
      type: String,
      trim: true,
      default: "",
    },
    purchaseDate: {
      type: Date,
    },
    receivedDate: {
      type: Date,
    },
    totalSqFt: {
      type: Number,
      required: true,
      min: 0,
    },
    costPerSqFt: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ["active", "sold_out", "archived"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("LotLoad", lotLoadSchema);
