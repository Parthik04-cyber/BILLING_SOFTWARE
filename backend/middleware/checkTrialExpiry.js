const Subscription = require('../models/Subscription');
const User = require('../models/User');
const { PaymentRequiredError } = require('../utils/errors');

const TRIAL_DURATION_MS = 10 * 60 * 1000; // 10 minutes

const checkTrialExpiry = async (req, res, next) => {
  try {
    // Skip check for admin users
    if (req.user?.role === 'admin') {
      return next();
    }

    // Skip if no user (unauthenticated routes)
    if (!req.user?.id) {
      return next();
    }

    // Get user subscription
    const subscription = await Subscription.findOne({ userId: req.user.id });

    // CRITICAL: Only apply trial expiry logic to FREE plan users
    // Medium and Pro users should NEVER be blocked by this middleware
    if (!subscription) {
      return next(); // No subscription - let checkSubscription handle it
    }

    // If user is on PAID plan (medium or pro), skip ALL trial checks
    if (subscription.planType === 'medium' || subscription.planType === 'pro') {
      return next(); // PAID USER - SKIP TRIAL CHECK
    }

    // Below logic ONLY applies to FREE plan users
    if (subscription.planType !== 'free') {
      return next(); // Safety check - skip if not free
    }

    // Check if free trial subscription is active
    if (subscription.status !== 'active') {
      return next(new PaymentRequiredError('Your free trial has ended. Please upgrade to continue.'));
    }

    // Get user to check trial start time
    const user = await User.findById(req.user.id);
    if (!user) {
      return next(new PaymentRequiredError('User not found.'));
    }

    // If user has trialStartTime, check if 10 minutes have passed
    if (user.trialStartTime) {
      const now = Date.now();
      const trialStart = new Date(user.trialStartTime).getTime();
      const elapsed = now - trialStart;

      if (elapsed >= TRIAL_DURATION_MS) {
        // Trial has expired - update subscription status
        subscription.status = 'expired';
        subscription.endDate = new Date(trialStart + TRIAL_DURATION_MS);
        await subscription.save();

        return next(new PaymentRequiredError('Your free trial has expired. Please upgrade to continue.'));
      }

      // Update subscription endDate to match trialStartTime + 10 minutes
      const calculatedEndDate = new Date(trialStart + TRIAL_DURATION_MS);
      if (subscription.endDate.getTime() !== calculatedEndDate.getTime()) {
        subscription.endDate = calculatedEndDate;
        await subscription.save();
      }
    }

    // Trial is still active
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = checkTrialExpiry;
