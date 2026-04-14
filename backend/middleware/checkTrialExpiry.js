const subscriptionService = require('../services/subscriptionService');
const { PaymentRequiredError } = require('../utils/errors');

const checkTrialExpiry = async (req, res, next) => {
  try {
    // Skip check for admin users
    if (req.user?.role === 'admin') {
      return next();
    }

    const storeId = req.user?.storeId || req.params?.storeId || req.body?.storeId || req.query?.storeId;

    // Skip if we cannot determine the store context
    if (!storeId) {
      return next();
    }

    const subscription = await subscriptionService.getSubscriptionByStoreId(storeId);

    if (!subscription) {
      return next();
    }

    if (subscription.plan_type !== 'free') {
      return next();
    }

    const isExpired = await subscriptionService.isSubscriptionExpired(subscription.id);
    if (isExpired) {
      return next(new PaymentRequiredError('Your free trial has expired. Please upgrade to continue.'));
    }

    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = checkTrialExpiry;
