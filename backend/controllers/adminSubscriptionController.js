/**
 * Admin Subscription Controller
 * Handles subscription approval/rejection by admins
 */

const subscriptionService = require('../services/subscriptionService');
const { ValidationError, NotFoundError, AuthError } = require('../utils/errors');

/**
 * GET /admin/subscriptions/pending
 * Get all subscriptions awaiting approval
 */
const getPendingSubscriptions = async (req, res) => {
  try {
    const subscriptions = await subscriptionService.getPendingSubscriptions();

    res.json({
      success: true,
      data: subscriptions,
      count: subscriptions.length
    });
  } catch (error) {
    console.error('Error fetching pending subscriptions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch pending subscriptions',
      error: error.message
    });
  }
};

/**
 * POST /admin/subscriptions/:subscriptionId/approve
 * Approve a subscription request
 */
const approveSubscription = async (req, res) => {
  const { subscriptionId } = req.params;

  if (!subscriptionId) {
    return res.status(400).json({
      success: false,
      message: 'Subscription ID is required'
    });
  }

  try {
    const subscription = await subscriptionService.approveSubscription(subscriptionId);

    res.json({
      success: true,
      message: 'Subscription approved successfully',
      data: subscription
    });
  } catch (error) {
    if (error instanceof NotFoundError) {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }

    console.error('Error approving subscription:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to approve subscription',
      error: error.message
    });
  }
};

/**
 * POST /admin/subscriptions/:subscriptionId/reject
 * Reject a subscription request
 */
const rejectSubscription = async (req, res) => {
  const { subscriptionId } = req.params;
  const { reason } = req.body;

  if (!subscriptionId) {
    return res.status(400).json({
      success: false,
      message: 'Subscription ID is required'
    });
  }

  try {
    const subscription = await subscriptionService.rejectSubscription(
      subscriptionId,
      reason || null
    );

    res.json({
      success: true,
      message: 'Subscription rejected successfully',
      data: subscription
    });
  } catch (error) {
    if (error instanceof NotFoundError) {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }

    console.error('Error rejecting subscription:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reject subscription',
      error: error.message
    });
  }
};

module.exports = {
  getPendingSubscriptions,
  approveSubscription,
  rejectSubscription
};
