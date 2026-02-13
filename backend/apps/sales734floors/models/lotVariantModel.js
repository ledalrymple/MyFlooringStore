const mongoose = require("mongoose");

const lotVariantSchema = new mongoose.Schema(
  {
    loadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LotLoad",
      required: true,
      index: true,
    },
    colorName: {
      type: String,
      required: true,
      trim: true,
    },
    sku: {
      type: String,
      trim: true,
      default: "",
    },
    sqFtReceived: {
      type: Number,
      required: true,
      min: 0,
    },
    costPerSqFt: {
      type: Number,
      default: null,
      min: 0,
    },
    inventoryItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InventoryItem",
      default: null,
    },
    boxesReceived: {
      type: Number,
      default: 0,
      min: 0,
    },
    receivedToInventoryAt: {
      type: Date,
      default: null,
    },
    sqFtPerBox: {
      type: Number,
      default: null,
      min: 0,
    },
    retailPricePerBox: {
      type: Number,
      default: null,
      min: 0,
    },
    contractorPalletPrice: {
      type: Number,
      default: null,
      min: 0,
    },
    contractorMinPallets: {
      type: Number,
      default: 1,
      min: 1,
    },
    remnantPricePerSqFt: {
      type: Number,
      default: null,
      min: 0,
    },
    isRemnant: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("LotVariant", lotVariantSchema);
