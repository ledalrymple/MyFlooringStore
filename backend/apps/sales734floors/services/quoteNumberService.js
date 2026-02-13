const Quote = require('../models/Quote');

async function buildQuoteNumber(requestedNumber, config = {}) {
  const trimmed = typeof requestedNumber === 'string' ? requestedNumber.trim() : requestedNumber;
  if (trimmed) return trimmed;
  if (!config.autoNumberQuotes) return undefined;
  const prefix = (config.quotePrefix || '').trim() || 'Q-';
  const count = await Quote.countDocuments();
  return `${prefix}${String(count + 1).padStart(5, '0')}`;
}

module.exports = {
  buildQuoteNumber,
};
