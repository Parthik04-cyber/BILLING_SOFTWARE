const { ValidationError } = require('../utils/errors');

const ensureString = (value, field, { required = false } = {}) => {
  if (value === undefined || value === null) {
    if (required) {
      throw new ValidationError(`${field} is required`);
    }
    return undefined;
  }
  const normalized = String(value).trim();
  if (required && !normalized) {
    throw new ValidationError(`${field} is required`);
  }
  return normalized;
};

const ensureNumber = (value, field, { required = false, min, max } = {}) => {
  if (value === undefined || value === null || value === '') {
    if (required) {
      throw new ValidationError(`${field} is required`);
    }
    return undefined;
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new ValidationError(`${field} must be a valid number`);
  }
  if (min !== undefined && num < min) {
    throw new ValidationError(`${field} must be at least ${min}`);
  }
  if (max !== undefined && num > max) {
    throw new ValidationError(`${field} must be at most ${max}`);
  }
  return num;
};

const ensureEmail = (value, field, { required = false } = {}) => {
  const normalized = ensureString(value, field, { required });
  if (!normalized) {
    return normalized;
  }
  const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/;
  if (!emailRegex.test(normalized)) {
    throw new ValidationError(`Invalid ${field}`);
  }
  return normalized.toLowerCase();
};

const ensureEnum = (value, field, options, { required = false } = {}) => {
  if (value === undefined || value === null || value === '') {
    if (required) {
      throw new ValidationError(`${field} is required`);
    }
    return undefined;
  }
  if (!options.includes(value)) {
    throw new ValidationError(`${field} must be one of: ${options.join(', ')}`);
  }
  return value;
};

module.exports = {
  ensureString,
  ensureNumber,
  ensureEmail,
  ensureEnum
};
