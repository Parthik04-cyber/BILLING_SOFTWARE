const { ensureString, ensureEmail } = require('./common');

const validateRegister = (payload = {}) => {
  const validated = {
    username: ensureString(payload.username, 'Username', { required: true }),
    email: ensureEmail(payload.email, 'Email', { required: true }),
    password: ensureString(payload.password, 'Password', { required: true }),
    storeName: ensureString(payload.storeName, 'Store name', { required: true })
  };
  
  // Optional plan selection
  if (payload.plan) {
    validated.plan = ensureString(payload.plan, 'Plan');
    validated.billingCycle = ensureString(payload.billingCycle, 'Billing cycle');
  }
  
  return validated;
};

const validateLogin = (payload = {}) => {
  return {
    email: ensureEmail(payload.email, 'Email', { required: true }),
    password: ensureString(payload.password, 'Password', { required: true }),
    storeId: ensureString(payload.storeId, 'Store ID')
  };
};

const validateSwitchStore = (payload = {}) => {
  return {
    storeId: ensureString(payload.storeId, 'Store ID', { required: true })
  };
};

module.exports = {
  validateRegister,
  validateLogin,
  validateSwitchStore
};
