const mongoose = require("mongoose");

const inventoryItemSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    image: {
      type: String,
      trim: true,
      default: "",
    },
    labelImage: {
      type: String,
      trim: true,
      default: "",
    },
    productImage: {
      type: String,
      trim: true,
      default: "",
    },
    boxImage: {
      type: String,
      trim: true,
      default: "",
    },
    category: {
      type: String,
      trim: true,
      default: "",
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
    categoryLabel: {
      type: String,
      trim: true,
      default: "",
    },
    categoryAbbr: {
      type: String,
      trim: true,
      default: "",
    },
    vendor: {
      type: String,
      trim: true,
      default: "",
    },
    unit: {
      type: String,
      trim: true,
      default: "each",
    },
    cost: {
      type: Number,
      default: 0,
      min: 0,
    },
    price: {
      type: Number,
      default: 0,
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
    quantityOnHand: {
      type: Number,
      default: 0,
      min: 0,
    },
    palletsOnHand: {
      type: Number,
      default: 0,
      min: 0,
    },
    sqFtPerBox: {
      type: Number,
      default: null,
      min: 0,
    },
    boxesPerPallet: {
      type: Number,
      default: null,
      min: 1,
    },
    reorderLevel: {
      type: Number,
      default: 0,
      min: 0,
    },
    previousCost: {
      type: Number,
      default: null,
      min: 0,
    },
    location: {
      type: String,
      trim: true,
      default: "",
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    archived: {
      type: Boolean,
      default: false,
    },
    isRemnant: {
      type: Boolean,
      default: false,
    },
    marketplaceEnabled: {
      type: Boolean,
      default: false,
    },
    createdFromPO: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("InventoryItem", inventoryItemSchema);
