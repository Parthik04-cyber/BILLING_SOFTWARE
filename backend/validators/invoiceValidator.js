const { ensureString, ensureNumber, ensureEnum, ensureEmail } = require('./common');
const { ValidationError } = require('../utils/errors');

const validateItems = (items = []) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ValidationError('At least one item is required');
  }
  return items.map((item) => {
    if (!item.product) {
      throw new ValidationError('Item product is required');
    }
    const quantity = ensureNumber(item.quantity, 'Item quantity', { required: true, min: 1 });
    const price = ensureNumber(item.price, 'Item price', { required: true, min: 0 });
    const gstRate = ensureNumber(item.gstRate, 'Item GST rate', { required: true, min: 0, max: 100 });
    return { ...item, quantity, price, gstRate };
  });
};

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

const validateInvoiceCreate = (payload = {}) => {
  const status = ensureEnum(payload.status, 'Status', ['draft', 'sent', 'pending', 'overdue', 'paid', 'cancelled']) || 'draft';
  const items = validateItems(payload.items);

  return {
    customerName: ensureString(payload.customerName, 'Customer name', { required: true }),
    customerEmail: ensureEmail(payload.customerEmail, 'Customer email'),
    customerPhone: ensureString(payload.customerPhone, 'Customer phone'),
    customerType: ensureEnum(payload.customerType, 'Customer type', ['regular', 'credit', 'wholesale']) || 'regular',
    items,
    notes: ensureString(payload.notes, 'Notes'),
    dueDate: ensureDate(payload.dueDate, 'Due date'),
    makingCharge: ensureNumber(payload.makingCharge, 'Making charge', { min: 0 }) || 0,
    status,
    paymentMethod: ensureEnum(payload.paymentMethod, 'Payment method', ['cash', 'upi', 'card']),
    paidAmount: ensureNumber(payload.paidAmount, 'Paid amount', { min: 0 }),
    paymentDate: ensureDate(payload.paymentDate, 'Payment date'),
    upiTransactionId: ensureString(payload.upiTransactionId, 'UPI transaction ID'),
    cardType: ensureEnum(payload.cardType, 'Card type', ['visa', 'rupay'])
  };
};

const validateInvoiceUpdate = (payload = {}) => {
  return {
    customerName: ensureString(payload.customerName, 'Customer name'),
    customerEmail: ensureEmail(payload.customerEmail, 'Customer email'),
    customerPhone: ensureString(payload.customerPhone, 'Customer phone'),
    customerType: ensureEnum(payload.customerType, 'Customer type', ['regular', 'credit', 'wholesale']),
    items: payload.items ? validateItems(payload.items) : undefined,
    notes: ensureString(payload.notes, 'Notes'),
    dueDate: ensureDate(payload.dueDate, 'Due date'),
    makingCharge: ensureNumber(payload.makingCharge, 'Making charge', { min: 0 }),
    status: ensureEnum(payload.status, 'Status', ['draft', 'sent', 'pending', 'overdue', 'paid', 'cancelled']),
    paymentMethod: ensureEnum(payload.paymentMethod, 'Payment method', ['cash', 'upi', 'card']),
    paidAmount: ensureNumber(payload.paidAmount, 'Paid amount', { min: 0 }),
    paymentDate: ensureDate(payload.paymentDate, 'Payment date'),
    upiTransactionId: ensureString(payload.upiTransactionId, 'UPI transaction ID'),
    cardType: ensureEnum(payload.cardType, 'Card type', ['visa', 'rupay'])
  };
};

module.exports = {
  validateInvoiceCreate,
  validateInvoiceUpdate
};
