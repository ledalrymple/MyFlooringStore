const mongoose = require('mongoose');

const poItemSchema = new mongoose.Schema(
  {
    inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem' },
    snapshotSku: { type: String, trim: true, default: '' },
    snapshotName: { type: String, trim: true, default: '' },
    snapshotVendor: { type: String, trim: true, default: '' },
    snapshotUnit: { type: String, trim: true, default: 'each' },
    snapshotCategoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    snapshotCategoryLabel: { type: String, trim: true, default: '' },
    snapshotCategoryAbbr: { type: String, trim: true, default: '' },
    snapshotCost: { type: Number, default: 0 },
    snapshotPrice: { type: Number, default: null },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    category: { type: String, trim: true, default: '' },
    quantity: { type: Number, required: true },
    palletQuantity: { type: Number, default: 0, min: 0 },
    cost: { type: Number, default: 0 },
  },
  { _id: false }
);

const purchaseOrderSchema = new mongoose.Schema(
  {
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
    items: { type: [poItemSchema], default: [] },
    status: {
      type: String,
      enum: ['draft', 'ordered', 'received', 'cancelled'],
      default: 'draft',
      index: true,
    },
    notes: { type: String, default: '' },
    reference: { type: String, trim: true, default: '' },
    receivedAt: { type: Date },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

purchaseOrderSchema.pre('save', function () {
  this.updatedAt = new Date();
});

module.exports = mongoose.model('PurchaseOrder', purchaseOrderSchema);
