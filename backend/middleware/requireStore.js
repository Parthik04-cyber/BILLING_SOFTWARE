const { ValidationError } = require('../utils/errors');

const requireStore = (req, res, next) => {
  if (req.user?.role !== 'admin' && !req.user?.storeId) {
    return next(new ValidationError('Store context is required'));
  }
  return next();
};

module.exports = requireStore;
