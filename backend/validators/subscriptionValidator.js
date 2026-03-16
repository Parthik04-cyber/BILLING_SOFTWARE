const { ensureEnum } = require('./common');

const validateSubscriptionActivation = (payload) => {
  return {
    planType: ensureEnum(payload.planType, 'Plan type', ['medium', 'pro'], { required: true }),
    billingCycle: ensureEnum(payload.billingCycle, 'Billing cycle', ['monthly', 'yearly'], { required: true })
  };
};

module.exports = {
  validateSubscriptionActivation
};
