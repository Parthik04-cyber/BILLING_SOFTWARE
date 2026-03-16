const { ensureNumber, ensureString } = require('./common');
const { ValidationError } = require('../utils/errors');

const ensureDate = (value, field) => {
  if (!value) {
    return undefined;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError(`${field} must be a valid date`);
  }
  return date;
};

const validateSalesCreate = (payload = {}) => {
  return {
    invoice: ensureString(payload.invoice, 'Invoice ID'),
    amount: ensureNumber(payload.amount, 'Amount', { required: true, min: 0 }),
    saleDate: ensureDate(payload.saleDate, 'Sale date'),
    channel: ensureString(payload.channel, 'Channel'),
    notes: ensureString(payload.notes, 'Notes')
  };
};

const validateSalesUpdate = (payload = {}) => {
  return {
    amount: ensureNumber(payload.amount, 'Amount', { min: 0 }),
    saleDate: ensureDate(payload.saleDate, 'Sale date'),
    channel: ensureString(payload.channel, 'Channel'),
    notes: ensureString(payload.notes, 'Notes')
  };
};

module.exports = {
  validateSalesCreate,
  validateSalesUpdate
};
