/**
 * Admin Subscription Approval Routes
 * Handles secure approval/rejection of subscriptions via email links
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const verifyApprovalToken = require('../middleware/verifyApprovalToken');
const asyncHandler = require('../middleware/asyncHandler');
const adminApprovalController = require('../controllers/adminApprovalController');

/**
 * PUBLIC ROUTES - Protected by secure tokens only
 * Used in email links - no authentication required, token verification only
 */

/**
 * Approve subscription via secure email link
 * @route POST /api/admin/approval/subscriptions/:subscriptionId/approve?token=TOKEN
 * @access Token-based (email link)
 */
router.post(
  '/subscriptions/:subscriptionId/approve',
  verifyApprovalToken,
  asyncHandler(adminApprovalController.approveSubscription)
);
router.get(
  '/subscriptions/:subscriptionId/approve',
  verifyApprovalToken,
  asyncHandler(adminApprovalController.approveSubscription)
);

/**
 * Reject subscription via secure email link
 * @route POST /api/admin/approval/subscriptions/:subscriptionId/reject?token=TOKEN
 * @param {string} reason - (Optional) Rejection reason
 * @access Token-based (email link)
 */
router.post(
  '/subscriptions/:subscriptionId/reject',
  verifyApprovalToken,
  asyncHandler(adminApprovalController.rejectSubscription)
);
router.get(
  '/subscriptions/:subscriptionId/reject',
  verifyApprovalToken,
  asyncHandler(adminApprovalController.rejectSubscription)
);

/**
 * ADMIN-ONLY ROUTES - Requires authentication and admin role
 */

router.use(authMiddleware, requireRole('admin'));

/**
 * Get all pending subscriptions
 * @route GET /api/admin/approval/subscriptions/pending
 * @access Admin
 */
router.get(
  '/subscriptions/pending',
  asyncHandler(adminApprovalController.getPendingSubscriptions)
);

/**
 * Get approval status for specific subscription
 * @route GET /api/admin/approval/subscriptions/:subscriptionId/status
 * @access Admin
 */
router.get(
  '/subscriptions/:subscriptionId/status',
  asyncHandler(adminApprovalController.getApprovalStatus)
);

module.exports = router;
