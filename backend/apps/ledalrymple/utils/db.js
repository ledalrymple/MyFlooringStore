const mongoose = require('mongoose');

let ledalConnection = null;
let connectionInit = false;

function getLedalrympleConnection() {
  if (ledalConnection) return ledalConnection;
  const uri = process.env.LEDAL_MONGODB_URI || 'mongodb://127.0.0.1:27017/ledalrymplehub';
  ledalConnection = mongoose.createConnection(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
  });
  if (!connectionInit) {
    connectionInit = true;
    ledalConnection.on('connected', () => {
      console.log(`LedalrympleHub Mongo connected: ${ledalConnection.host}/${ledalConnection.name}`);
    });
    ledalConnection.on('error', err => {
      console.error('LedalrympleHub Mongo connection error', err);
    });
  }
  return ledalConnection;
}

module.exports = { getLedalrympleConnection };
