const { ensureString, ensureEnum } = require('./common');

const validateStoreCreate = (payload = {}) => {
  return {
    name: ensureString(payload.name, 'Store name', { required: true }),
    status: ensureEnum(payload.status, 'Status', ['active', 'suspended'])
  };
};

const validateStoreUpdate = (payload = {}) => {
  return {
    name: ensureString(payload.name, 'Store name'),
    status: ensureEnum(payload.status, 'Status', ['active', 'suspended'])
  };
};

module.exports = {
  validateStoreCreate,
  validateStoreUpdate
};
