const Payment = require('../models/Payment');
const SubscriptionRequest = require('../models/SubscriptionRequest');
const { NotFoundError } = require('../utils/errors');
const { sendSubscriptionPaymentNotification } = require('../utils/mailer');

const listPayments = async (filter) => {
  return Payment.find(filter).sort({ createdAt: -1 });
};

const getPayment = async (filter, id) => {
  const payment = await Payment.findOne({ ...filter, _id: id });
  if (!payment) {
    throw new NotFoundError('Payment not found');
  }
  return payment;
};

const createPayment = async (data) => {
  const payment = new Payment(data);
  return payment.save();
};

const updatePayment = async (filter, id, update) => {
  const payment = await Payment.findOneAndUpdate({ ...filter, _id: id }, update, {
    new: true,
    runValidators: true
  });
  if (!payment) {
    throw new NotFoundError('Payment not found');
  }
  return payment;
};

const deletePayment = async (filter, id) => {
  const payment = await Payment.findOneAndDelete({ ...filter, _id: id });
  if (!payment) {
    throw new NotFoundError('Payment not found');
  }
  return payment;
};

const upsertPaymentForInvoice = async ({ storeId, invoiceId, amount, method, paymentDate }) => {
  return Payment.findOneAndUpdate(
    { store: storeId, invoice: invoiceId },
    {
      $set: {
        amount,
        method,
        status: 'paid',
        paymentDate: paymentDate || new Date()
      }
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
};

/**
 * Handle subscription payment completion
 * @param {Object} data - Payment completion data
 * @param {string} data.userId - User ID making the payment
 * @param {string} data.transactionId - Transaction ID from payment gateway
 * @param {string} data.paymentStatus - Status from gateway: 'success', 'failed', 'pending'
 * @param {number} data.amount - Paid amount
 * @param {string} data.planType - Plan type: 'medium', 'pro'
 * @param {string} data.billingCycle - Billing cycle: 'monthly', 'yearly'
 * @param {Object} data.gatewayResponse - Full response from payment gateway
 */
const handleSubscriptionPaymentCompletion = async ({
  userId,
  transactionId,
  paymentStatus,
  amount,
  planType,
  billingCycle,
  gatewayResponse
}) => {
  // Find or create subscription request
  let subscriptionRequest = await SubscriptionRequest.findOne({
    userId,
    approvalStatus: 'pending',
    paymentStatus: 'pending'
  });

  if (!subscriptionRequest) {
    // Create new subscription request
    subscriptionRequest = await SubscriptionRequest.create({
      userId,
      planType,
      billingCycle,
      amount,
      paymentStatus: paymentStatus === 'success' ? 'paid' : 'pending',
      approvalStatus: paymentStatus === 'success' ? 'pending' : 'pending'
    });
  } else {
    // Update existing request
    if (paymentStatus === 'success') {
      subscriptionRequest.paymentStatus = 'paid';
      subscriptionRequest.paymentConfirmedAt = new Date();
    }
    await subscriptionRequest.save();
  }

  // Create payment record
  const payment = await Payment.create({
    user: userId,
    subscriptionRequest: subscriptionRequest._id,
    amount,
    method: 'upi',
    status: paymentStatus === 'success' ? 'paid' : paymentStatus === 'failed' ? 'failed' : 'pending',
    paymentType: 'subscription',
    transactionId,
    gatewayResponse: gatewayResponse || {},
    paymentDate: paymentStatus === 'success' ? new Date() : null
  });

  // Send notification to admin
  await sendSubscriptionPaymentNotification(
    subscriptionRequest,
    paymentStatus,
    transactionId
  );

  return {
    payment,
    subscriptionRequest,
    message: getPaymentCompletionMessage(paymentStatus)
  };
};

const getPaymentCompletionMessage = (paymentStatus) => {
  switch (paymentStatus) {
    case 'success':
      return 'Payment successful! Your subscription request is under admin review for approval.';
    case 'failed':
      return 'Payment failed. Please try again with valid payment details.';
    case 'pending':
      return 'Payment is pending. We will verify and notify you once it is confirmed.';
    default:
      return 'Payment processed. Your request is under review.';
  }
};

module.exports = {
  listPayments,
  getPayment,
  createPayment,
  updatePayment,
  deletePayment,
  upsertPaymentForInvoice,
  handleSubscriptionPaymentCompletion,
  getPaymentCompletionMessage
};
