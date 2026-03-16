const { ForbiddenError, AuthError } = require('../utils/errors');

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    return next(new AuthError('Authentication required'));
  }
  if (!roles.includes(req.user.role)) {
    return next(new ForbiddenError('Insufficient permissions'));
  }
  return next();
};

module.exports = requireRole;
