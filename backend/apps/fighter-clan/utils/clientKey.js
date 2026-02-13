const mongoose = require("mongoose");

function createClientKey(prefix = "war") {
  const id = new mongoose.Types.ObjectId().toString();
  return `${prefix}-${id}`;
}

module.exports = { createClientKey };
