const mongoose = require('mongoose');

const RoleSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true }, // e.g. 'owner'
  description: { type: String, default: '' },
  permissions: [{ type: String, index: true }], // store permission keys for speed
}, { timestamps: true });

module.exports = mongoose.model('Role', RoleSchema);
