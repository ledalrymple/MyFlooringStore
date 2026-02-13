const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, default: '' },
  username: { type: String, default: '', lowercase: true, trim: true },
  status: { type: String, enum: ['active', 'suspended'], default: 'active' },
  phone: { type: String, default: '' },
  bio: { type: String, default: '' },
  company: { type: String, default: '' },
  title: { type: String, default: '' },
  address: { type: String, default: '' },
  avatarUrl: { type: String, default: '' },
  roles: [{ type: String, index: true }], // e.g., ['owner', 'admin', 'sales', 'warehouse']
  password: { type: String, required: true, select: false },
  passwordChangedAt: { type: Date },
}, { timestamps: true });

UserSchema.index({ email: 1 }, { unique: true });

// Hash password on change
UserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  this.passwordChangedAt = new Date();
  next();
});

UserSchema.methods.matchPassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model('User', UserSchema);
