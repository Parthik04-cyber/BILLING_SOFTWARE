/**
 * Subscription Payment Routes
 * Handles subscription payment completion and status tracking
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const subscriptionsController = require('../controllers/subscriptionsController');

// All routes require authentication
router.use(authMiddleware);

/**
 * Complete a subscription payment
 * Called after payment gateway confirmation
 * 
 * @route POST /api/subscriptions/payment/complete
 * @body {
 *   planType: string - 'medium' or 'pro'
 *   billingCycle: string - 'monthly' or 'yearly'
 *   amount: number - Amount paid
 *   transactionId: string - Payment gateway transaction ID
 *   paymentStatus: string - 'success', 'failed', or 'pending'
 *   gatewayResponse: Object - Full response from payment gateway (optional)
 * }
 * @returns Subscription with approval status
 */
router.post(
  '/payment/complete',
  asyncHandler(subscriptionsController.completePayment)
);

/**
 * Get subscription payment status
 * 
 * @route GET /api/subscriptions/payment/status
 * @returns Current subscription payment and approval status
 */
router.get(
  '/payment/status',
  asyncHandler(subscriptionsController.getPaymentStatus)
);

/**
 * Get store subscription access status for approval/expired/rejected pages.
 *
 * @route GET /api/subscriptions/:storeId/status
 */
router.get(
  '/:storeId/status',
  asyncHandler(subscriptionsController.getStoreStatus)
);

/**
 * Get pending subscription request for a store
 * 
 * @route GET /api/subscriptions/:storeId/pending-request
 * @returns Pending subscription request if exists
 */
router.get(
  '/:storeId/pending-request',
  asyncHandler(subscriptionsController.getPendingRequest)
);

module.exports = router;
