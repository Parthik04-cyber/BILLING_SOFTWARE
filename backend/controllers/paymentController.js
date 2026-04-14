const { validatePaymentCreate, validatePaymentUpdate } = require('../validators/paymentValidator');
const paymentService = require('../services/paymentService');
const subscriptionPaymentService = require('../services/subscriptionPaymentService');
const { getStoreFilter, requireStoreId } = require('../utils/storeScope');
const { ValidationError } = require('../utils/errors');
const { stripUndefined } = require('../utils/sanitize');

const list = async (req, res) => {
  const payments = await paymentService.listPayments(getStoreFilter(req));
  res.json(payments);
};

const getById = async (req, res) => {
  const payment = await paymentService.getPayment(getStoreFilter(req), req.params.id);
  res.json(payment);
};

const create = async (req, res) => {
  const payload = validatePaymentCreate(req.body);
  const storeId = requireStoreId(req);

  const payment = await paymentService.createPayment({
    ...payload,
    store: storeId
  });

  res.status(201).json(payment);
};

const update = async (req, res) => {
  const payload = stripUndefined(validatePaymentUpdate(req.body));
  const payment = await paymentService.updatePayment(getStoreFilter(req), req.params.id, payload);
  res.json(payment);
};

const remove = async (req, res) => {
  await paymentService.deletePayment(getStoreFilter(req), req.params.id);
  res.json({ message: 'Payment deleted successfully' });
};

/**
 * Handle subscription payment completion
 * Called after user completes UPI payment and enters transaction ID
 * 
 * Body:
 * {
 *   transactionId: string (required) - Transaction ID from payment gateway
 *   paymentStatus: string (required) - 'success', 'failed', or 'pending'
 *   planType: string (required) - 'medium' or 'pro'
 *   billingCycle: string (required) - 'monthly' or 'yearly'
 *   amount: number (required) - Payment amount
 * }
 */
const completeSubscriptionPayment = async (req, res) => {
  const {
    transactionId,
    paymentStatus,
    planType,
    billingCycle,
    amount
  } = req.body;

  // Validate required fields
  if (!transactionId || !transactionId.trim()) {
    throw new ValidationError('Transaction ID is required');
  }
  if (!paymentStatus || !['success', 'failed', 'pending'].includes(paymentStatus)) {
    throw new ValidationError('Invalid payment status');
  }
  if (!planType || !['medium', 'pro'].includes(planType)) {
    throw new ValidationError('Invalid plan type');
  }
  if (!billingCycle || !['monthly', 'yearly'].includes(billingCycle)) {
    throw new ValidationError('Invalid billing cycle');
  }
  if (!amount || amount <= 0) {
    throw new ValidationError('Invalid amount');
  }

  const storeId = req.user?.storeId;
  if (!storeId) {
    throw new ValidationError('Store ID is required');
  }

  let result;

  if (paymentStatus === 'success') {
    result = await subscriptionPaymentService.processSuccessfulPayment({
      storeId,
      planType,
      billingCycle,
      amount,
      transactionId: transactionId.trim(),
      gatewayResponse: {
        timestamp: new Date().toISOString(),
        method: 'upi'
      },
      request: req
    });
  } else if (paymentStatus === 'failed') {
    result = await subscriptionPaymentService.processFailedPayment({
      storeId,
      planType,
      billingCycle,
      amount,
      transactionId: transactionId.trim(),
      failureReason: 'Payment marked as failed by user'
    });
  } else {
    result = await subscriptionPaymentService.getPaymentStatus(storeId);
  }

  const statusCode = paymentStatus === 'success' ? 201 : paymentStatus === 'failed' ? 400 : 200;
  res.status(statusCode).json(result);
};

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
  completeSubscriptionPayment
};
