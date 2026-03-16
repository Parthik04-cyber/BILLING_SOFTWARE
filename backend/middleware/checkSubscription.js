const Subscription = require('../models/Subscription');
const SubscriptionRequest = require('../models/SubscriptionRequest');
const { PaymentRequiredError } = require('../utils/errors');

const checkSubscription = async (req, res, next) => {
  try {
    if (req.user?.role === 'admin') {
      return next();
    }

    const [subscription, latestRequest] = await Promise.all([
      Subscription.findOne({ userId: req.user.id }),
      SubscriptionRequest.findOne({ userId: req.user.id }).sort({ createdAt: -1 })
    ]);

    const now = new Date();

    // CRITICAL: Check if user has active PAID subscription (medium/pro)
    // If YES, allow full access regardless of any pending requests or other checks
    if (subscription && (subscription.planType === 'medium' || subscription.planType === 'pro')) {
      // For paid plans, only check if subscription is active
      // Don't apply time-based expiry checks for paid users
      if (subscription.status === 'active') {
        return next(); // PAID USER - FULL ACCESS
      }
      
      // Only block if subscription is explicitly expired or canceled
      if (subscription.status === 'expired' || subscription.status === 'canceled') {
        return next(new PaymentRequiredError('Your subscription has expired. Please renew to continue.'));
      }
    }

    // Below checks only apply to FREE users or users without subscription

    if (latestRequest) {
      if (latestRequest.approvalStatus === 'pending' || latestRequest.paymentStatus === 'pending') {
        return next(new PaymentRequiredError('Your subscription is under review. Please wait for payment confirmation.'));
      }
      if (latestRequest.approvalStatus === 'rejected') {
        return next(new PaymentRequiredError('Your subscription request was rejected. Please choose another plan.'));
      }
    }

    if (!subscription) {
      return next(new PaymentRequiredError('No active subscription found. Please upgrade to continue.'));
    }

    // Free trial expiry is now handled by checkTrialExpiry middleware
    // This is a fallback check
    if (subscription.planType === 'free') {
      if (subscription.status !== 'active') {
        return next(new PaymentRequiredError('Your free trial has ended. Please upgrade to continue.'));
      }
    }

    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = checkSubscription;
