const jwt = require('jsonwebtoken');

/**
 * Generate a secure approval token for subscription/store approval
 * @param {string} subscriptionId - The subscription ID to approve
 * @param {string} action - 'approve' or 'reject'
 * @param {number} expiresIn - Token expiration time in seconds (default: 72 hours)
 * @returns {string} - Signed JWT token
 */
const generateApprovalToken = (
  resourceId,
  action = 'approve',
  expiresIn = 72 * 60 * 60,
  resourceType = 'subscription'
) => {
  if (!resourceId || !['approve', 'reject'].includes(action)) {
    throw new Error('Invalid resource ID or action');
  }

  if (!['subscription', 'store', 'payment'].includes(resourceType)) {
    throw new Error('Invalid approval resource type');
  }

  const payload = {
    resourceId,
    resourceType,
    action,
    type: 'admin-approval',
    timestamp: Date.now()
  };

  // Backward compatibility with existing subscription approval flow.
  if (resourceType === 'subscription') {
    payload.subscriptionId = resourceId;
  }

  if (resourceType === 'store') {
    payload.storeId = resourceId;
  }

  if (resourceType === 'payment') {
    payload.transactionId = resourceId;
  }

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn,
    algorithm: 'HS256'
  });
};

/**
 * Verify an approval token
 * @param {string} token - The JWT token to verify
 * @returns {Object} - Decoded token payload
 * @throws {Error} - If token is invalid or expired
 */
const verifyApprovalToken = (token) => {
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256']
    });

    if (decoded.type !== 'admin-approval') {
      throw new Error('Invalid token type');
    }

    return decoded;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Approval link has expired. Please request a new one.');
    }
    throw new Error('Invalid or malformed approval token');
  }
};

/**
 * Generate encrypted approval link for email
 * @param {string} subscriptionId - The subscription ID
 * @param {string} action - 'approve' or 'reject'
 * @param {string} baseUrl - Base URL of the application (e.g., API endpoint)
 * @returns {string} - Complete approval URL
 */
const generateApprovalLink = (subscriptionId, action = 'approve', baseUrl = process.env.PUBLIC_API_BASE_URL) => {
  if (!baseUrl) {
    throw new Error('PUBLIC_API_BASE_URL not configured');
  }

  const token = generateApprovalToken(subscriptionId, action, 72 * 60 * 60, 'subscription');
  const endpoint = action === 'approve' ? 'approve' : 'reject';
  return `${baseUrl}/api/admin/approval/subscriptions/${subscriptionId}/${endpoint}?token=${token}`;
};

/**
 * Generate encrypted approval link for store registration approval by admin.
 * Links target the direct endpoints requested for one-click approval from email.
 */
const generateStoreApprovalLink = (storeId, action = 'approve', baseUrl = process.env.PUBLIC_API_BASE_URL) => {
  if (!baseUrl) {
    throw new Error('PUBLIC_API_BASE_URL not configured');
  }

  const token = generateApprovalToken(storeId, action, 72 * 60 * 60, 'store');
  const endpoint = action === 'approve' ? 'approve-store' : 'reject-store';
  return `${baseUrl}/api/admin/${endpoint}?token=${token}`;
};

/**
 * Generate encrypted approval link for payment verification by admin.
 */
const generatePaymentApprovalLink = (transactionId, action = 'approve', baseUrl = process.env.PUBLIC_API_BASE_URL) => {
  if (!baseUrl) {
    throw new Error('PUBLIC_API_BASE_URL not configured');
  }

  const token = generateApprovalToken(transactionId, action, 72 * 60 * 60, 'payment');
  const endpoint = action === 'approve' ? 'approve-payment' : 'reject-payment';
  return `${baseUrl}/api/admin/${endpoint}?token=${token}`;
};

module.exports = {
  generateApprovalToken,
  verifyApprovalToken,
  generateApprovalLink,
  generateStoreApprovalLink,
  generatePaymentApprovalLink
};
