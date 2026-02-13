const mongoose = require('mongoose');

const PermissionSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, trim: true }, // e.g. 'inventory:read'
  description: { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('Permission', PermissionSchema);
