const mongoose = require('mongoose');

const businessSettingsSchema = new mongoose.Schema(
  {
    companyName: { type: String, default: '' },
    companyEmail: { type: String, default: '' },
    companyPhone: { type: String, default: '' },
    companyAddress: { type: String, default: '' },
    defaultTaxRate: { type: Number, default: 0 },
    defaultWastePercent: { type: Number, default: 10 },
    enableMeasurementModule: { type: Boolean, default: true },
    enablePurchasingModule: { type: Boolean, default: true },
    enableCustomerPortal: { type: Boolean, default: true },
    enableActionToolbars: { type: Boolean, default: true },
    enableSortToolbars: { type: Boolean, default: true },
    enableSearchToolbars: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

businessSettingsSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('BusinessSettings', businessSettingsSchema);
