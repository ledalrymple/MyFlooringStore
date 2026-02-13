// Thin wrapper to expose the canonical customerProtect middleware
// from ./customerProtect under the name { customerProtect } so that
// existing route imports continue to work.
const customerProtect = require('./customerProtect');

module.exports = { customerProtect };
