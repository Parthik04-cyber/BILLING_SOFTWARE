const subscriptionService = require('../services/subscriptionService');
const { PaymentRequiredError } = require('../utils/errors');

const checkSubscription = async (req, res, next) => {
  try {
    if (req.user?.role === 'admin') {
      return next();
    }

    const storeId = req.user?.storeId || req.params?.storeId || req.body?.storeId || req.query?.storeId;

    if (!storeId) {
      return next();
    }

    const status = await subscriptionService.getSubscriptionStatus(storeId);

    if (!status.canAccess) {
      return next(new PaymentRequiredError(status.reason));
    }

    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = checkSubscription;
