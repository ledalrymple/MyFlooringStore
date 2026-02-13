function parseOptionalNonNegativeNumber(value, fieldName) {
  if (value === undefined || value === null || value === '') {
    return { value: undefined };
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return { error: `${fieldName} must be a valid number` };
  }
  if (num < 0) {
    return { error: `${fieldName} cannot be negative` };
  }
  return { value: num };
}

module.exports = {
  parseOptionalNonNegativeNumber,
};
