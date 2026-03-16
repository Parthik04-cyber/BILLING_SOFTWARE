const { ensureString, ensureEmail, ensureNumber, ensureEnum } = require('./common');

const validateCustomerCreate = (payload = {}) => {
  return {
    name: ensureString(payload.name, 'Customer name', { required: true }),
    email: ensureEmail(payload.email, 'Email'),
    phone: ensureString(payload.phone, 'Phone', { required: true }),
    address: payload.address || undefined,
    customerType: ensureEnum(payload.customerType, 'Customer type', ['regular', 'credit', 'wholesale']),
    creditLimit: ensureNumber(payload.creditLimit, 'Credit limit', { min: 0 }),
    gstType: ensureEnum(payload.gstType, 'GST type', ['registered', 'unregistered']),
    gstNumber: ensureString(payload.gstNumber, 'GST number')
  };
};

const validateCustomerUpdate = (payload = {}) => {
  return {
    name: ensureString(payload.name, 'Customer name'),
    email: ensureEmail(payload.email, 'Email'),
    phone: ensureString(payload.phone, 'Phone'),
    address: payload.address || undefined,
    customerType: ensureEnum(payload.customerType, 'Customer type', ['regular', 'credit', 'wholesale']),
    creditLimit: ensureNumber(payload.creditLimit, 'Credit limit', { min: 0 }),
    gstType: ensureEnum(payload.gstType, 'GST type', ['registered', 'unregistered']),
    gstNumber: ensureString(payload.gstNumber, 'GST number')
  };
};

module.exports = {
  validateCustomerCreate,
  validateCustomerUpdate
};
