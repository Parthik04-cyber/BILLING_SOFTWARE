const { ValidationError } = require('./errors');

const getStoreId = (req) => {
  if (req.user?.role === 'admin') {
    return req.body.storeId || req.query.storeId || null;
  }
  return req.user?.storeId || null;
};

const requireStoreId = (req) => {
  const storeId = getStoreId(req);
  if (!storeId) {
    throw new ValidationError('Store ID is required');
  }
  return storeId;
};

const getStoreFilter = (req) => {
  const storeId = getStoreId(req);
  return storeId ? { store: storeId } : {};
};

module.exports = {
  getStoreId,
  requireStoreId,
  getStoreFilter
};
