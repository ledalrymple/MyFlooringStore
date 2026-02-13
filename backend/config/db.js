// config/db.js
const mongoose = require('mongoose');

async function connectDB(uri) {
  const conn = await mongoose.connect(uri, {
    // these are sane defaults; Mongoose 6+ ignores old options
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
  });
  console.log(`Mongo connected: ${conn.connection.host}/${conn.connection.name}`);
}

module.exports = { connectDB };
