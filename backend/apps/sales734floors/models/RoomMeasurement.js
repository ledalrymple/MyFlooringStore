const mongoose = require('mongoose');

const roomMeasurementSchema = new mongoose.Schema(
  {
    quoteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quote', required: true, index: true },
    name: { type: String, default: '' },
    width: { type: Number, required: true },
    length: { type: Number, required: true },
    wastePercent: { type: Number, default: 10 },
    squareFeet: { type: Number, required: true },
    totalWithWaste: { type: Number, required: true },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

roomMeasurementSchema.pre('save', function (next) {
  const width = Number(this.width) || 0;
  const length = Number(this.length) || 0;
  const waste = Number(this.wastePercent) || 0;
  const squareFeet = Math.max(0, width * length);
  const totalWithWaste = Math.max(0, squareFeet * (1 + waste / 100));
  this.squareFeet = squareFeet;
  this.totalWithWaste = totalWithWaste;
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('RoomMeasurement', roomMeasurementSchema);
