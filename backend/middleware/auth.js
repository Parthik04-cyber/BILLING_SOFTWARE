const jwt = require('jsonwebtoken');
const { AuthError } = require('../utils/errors');

const authMiddleware = (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return next(new AuthError('No authentication token provided'));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: decoded.userId,
      userId: decoded.userId,
      role: decoded.role,
      storeId: decoded.storeId || null
    };
    return next();
  } catch (error) {
    return next(new AuthError('Invalid or expired token'));
  }
};

module.exports = authMiddleware;
