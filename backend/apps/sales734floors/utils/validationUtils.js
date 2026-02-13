const mongoose = require('mongoose');

function isValidObjectId(value) {
  if (!value) return false;
  try {
    return mongoose.Types.ObjectId.isValid(String(value));
  } catch {
    return false;
  }
}

function requireNonEmptyString(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function normalizeString(value) {
  if (typeof value !== 'string') return '';
  return value.trim();
}

function ensureNonNegativeNumber(value) {
  if (value === undefined || value === null || value === '') return value;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

module.exports = {
  isValidObjectId,
  requireNonEmptyString,
  normalizeString,
  ensureNonNegativeNumber,
};
