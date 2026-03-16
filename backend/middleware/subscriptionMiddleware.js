/**
 * Subscription Middleware
 * Checks subscription validity and access permissions
 */

const subscriptionService = require('../services/subscriptionService');
const { AuthError } = require('../utils/errors');

/**
 * Middleware: Check store subscription validity
 * Verifies that the user's subscription for a store is valid and not expired
 * 
 * If subscription is invalid/expired, sets res.locals.subscriptionStatus
 * and calls next() to allow the route to handle the response
 */
const checkSubscriptionValidity = async (req, res, next) => {
  try {
    const storeId = req.params.storeId || req.body.storeId;

    if (!storeId) {
      return res.status(400).json({
        success: false,
        message: 'Store ID is required'
      });
    }

    const subscriptionStatus = await subscriptionService.getSubscriptionStatus(storeId);

    // Store the status in res.locals for the route handler to use
    res.locals.subscriptionStatus = subscriptionStatus;

    // If subscription is not active, return error
    if (!subscriptionStatus.canAccess) {
      return res.status(403).json({
        success: false,
        message: subscriptionStatus.reason,
        status: subscriptionStatus.status,
        isExpired: subscriptionStatus.isExpired
      });
    }

    next();
  } catch (error) {
    console.error('Subscription validation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to validate subscription',
      error: error.message
    });
  }
};

/**
 * Middleware: Get subscription status without blocking
 * Fetches subscription status and stores in res.locals for informational purposes
 */
const getSubscriptionStatusMiddleware = async (req, res, next) => {
  try {
    const storeId = req.params.storeId || req.body.storeId || req.query.storeId;

    if (storeId) {
      const subscriptionStatus = await subscriptionService.getSubscriptionStatus(storeId);
      res.locals.subscriptionStatus = subscriptionStatus;
    }

    next();
  } catch (error) {
    console.error('Error getting subscription status:', error);
    // Don't block the request, just log the error
    next();
  }
};

/**
 * Middleware: Check trial expiry on each request
 * For free plan trial users, checks if trial period has expired
 */
const checkTrialExpiry = async (req, res, next) => {
  try {
    const storeId = req.params.storeId || req.body.storeId;

    if (!storeId) {
      return next();
    }

    const subscription = await subscriptionService.getSubscriptionByStoreId(storeId);

    if (!subscription) {
      return next();
    }

    // If it's a free trial, check expiry
    if (subscription.plan_type === 'free') {
      const isExpired = await subscriptionService.isSubscriptionExpired(subscription.id);

      if (isExpired) {
        return res.status(400).json({
          success: false,
          message: 'Trial period has expired. Please upgrade to a paid plan.',
          status: 'trial_expired',
          isExpired: true
        });
      }
    }

    next();
  } catch (error) {
    console.error('Trial expiry check error:', error);
    // Don't block the request on error
    next();
  }
};

/**
 * Middleware: Check paid plan expiry
 * For paid plan users, checks if subscription has expired
 */
const checkPaidPlanExpiry = async (req, res, next) => {
  try {
    const storeId = req.params.storeId || req.body.storeId;

    if (!storeId) {
      return next();
    }

    const subscription = await subscriptionService.getSubscriptionByStoreId(storeId);

    if (!subscription) {
      return next();
    }

    // If it's a paid plan, check expiry
    if (subscription.plan_type !== 'free') {
      const isExpired = await subscriptionService.isSubscriptionExpired(subscription.id);

      if (isExpired) {
        const planName = subscription.plan_type === 'medium' ? 'Medium' : 'Pro';
        return res.status(400).json({
          success: false,
          message: `Your ${planName} plan subscription has expired. Please renew your subscription.`,
          status: 'plan_expired',
          isExpired: true,
          planType: subscription.plan_type,
          plan: {
            type: subscription.plan_type,
            billingCycle: subscription.billing_cycle,
            expiryDate: subscription.subscription_end_date
          }
        });
      }
    }

    next();
  } catch (error) {
    console.error('Paid plan expiry check error:', error);
    // Don't block the request on error
    next();
  }
};

module.exports = {
  checkSubscriptionValidity,
  getSubscriptionStatusMiddleware,
  checkTrialExpiry,
  checkPaidPlanExpiry
};
