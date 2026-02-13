const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const WarUserSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['owner', 'admin', 'member'], default: 'owner' },
  isActive: { type: Boolean, default: true },
  mainBase: { type: mongoose.Schema.Types.ObjectId, ref: 'WarBase', default: null },
}, { timestamps: true });

WarUserSchema.index({ email: 1 }, { unique: true });

WarUserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

WarUserSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('WarUser', WarUserSchema);
