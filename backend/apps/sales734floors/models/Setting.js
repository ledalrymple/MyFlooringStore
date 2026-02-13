const mongoose = require('mongoose');

const SettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    data: {
      type: mongoose.Schema.Types.Mixed, // store flexible objects per setting
      default: {},
    },
    updatedBy: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    minimize: false, // keep empty objects if present
  }
);

module.exports = mongoose.model('Setting', SettingSchema);
