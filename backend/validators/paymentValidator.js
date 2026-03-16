const { ensureNumber, ensureEnum, ensureString } = require('./common');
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

const validatePaymentCreate = (payload = {}) => {
  return {
    invoice: ensureString(payload.invoice, 'Invoice ID'),
    amount: ensureNumber(payload.amount, 'Amount', { required: true, min: 0 }),
    method: ensureEnum(payload.method, 'Method', ['cash', 'upi', 'card']),
    status: ensureEnum(payload.status, 'Status', ['pending', 'paid', 'failed']),
    paymentDate: ensureDate(payload.paymentDate, 'Payment date'),
    notes: ensureString(payload.notes, 'Notes')
  };
};

const validatePaymentUpdate = (payload = {}) => {
  return {
    amount: ensureNumber(payload.amount, 'Amount', { min: 0 }),
    method: ensureEnum(payload.method, 'Method', ['cash', 'upi', 'card']),
    status: ensureEnum(payload.status, 'Status', ['pending', 'paid', 'failed']),
    paymentDate: ensureDate(payload.paymentDate, 'Payment date'),
    notes: ensureString(payload.notes, 'Notes')
  };
};

module.exports = {
  validatePaymentCreate,
  validatePaymentUpdate
};
