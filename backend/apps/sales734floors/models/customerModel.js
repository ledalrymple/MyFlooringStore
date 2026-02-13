const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, index: true, sparse: true, lowercase: true, trim: true },
    phone: { type: String, index: true, sparse: true, trim: true },
    address: { type: String, default: "", trim: true },
    zip: { type: String, default: "", trim: true, maxlength: 16 },
    city: { type: String, default: "", trim: true, maxlength: 64 },
    state: { type: String, default: "", trim: true, maxlength: 32 },
    notes: { type: String, default: "" },
    image: { type: String, default: "" },
    purposes: { type: [String], default: [] }, // ["sample","measurement"]
    password: { type: String, required: true, select: false },
    passwordChangedAt: { type: Date },
  },
  { timestamps: true }
);

// Hash password if modified
customerSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  this.passwordChangedAt = new Date();
  next();
});

customerSchema.methods.matchPassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model('Customer', customerSchema);
