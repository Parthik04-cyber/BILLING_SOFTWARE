const { verifyApprovalToken } = require('../utils/approvalToken');
const { AuthError, ValidationError } = require('../utils/errors');

/**
 * Middleware to verify approval token from query parameter
 * Adds decoded token to req.approvalToken
 */
const verifyApprovalTokenMiddleware = (req, res, next) => {
  try {
    const token = req.query.token;

    if (!token) {
      return next(new ValidationError('Approval token is required'));
    }

    const decoded = verifyApprovalToken(token);
    req.approvalToken = decoded;
    
    return next();
  } catch (error) {
    return next(new AuthError(error.message || 'Invalid approval token'));
  }
};

module.exports = verifyApprovalTokenMiddleware;
