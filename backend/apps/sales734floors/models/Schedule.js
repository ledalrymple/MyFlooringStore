const mongoose = require('mongoose');

const ScheduleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    status: {
      type: String,
      enum: ['scheduled', 'pending', 'completed', 'cancelled'],
      default: 'scheduled',
    },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    location: { type: String, default: '' },
    notes: { type: String, default: '' },
    notifyEmail: { type: Boolean, default: false },
    notifySms: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ScheduleSchema.index({ start: 1, end: 1 });
ScheduleSchema.index({ customerId: 1 });
ScheduleSchema.index({ userId: 1 });

module.exports = mongoose.model('Schedule', ScheduleSchema);
