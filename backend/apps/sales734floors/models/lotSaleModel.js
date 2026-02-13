const mongoose = require("mongoose");

const lotSaleSchema = new mongoose.Schema(
  {
    loadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LotLoad",
      required: true,
      index: true,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LotVariant",
      index: true,
    },
    buyerType: {
      type: String,
      enum: ["contractor", "homeowner", "other"],
      default: "other",
    },
    sqFtSold: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value) => value > 0,
        message: "sqFtSold must be greater than 0",
      },
    },
    pricePerSqFt: {
      type: Number,
      required: true,
      min: 0,
    },
    boxesSold: {
      type: Number,
      min: 0,
    },
    fees: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: ["cash", "zelle", "card", "invoice"],
      required: true,
    },
    soldAt: {
      type: Date,
      default: Date.now,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("LotSale", lotSaleSchema);
