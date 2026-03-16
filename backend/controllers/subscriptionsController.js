/**
 * Subscriptions Controller
 * Handles subscription payment completion and status checks
 */

const subscriptionPaymentService = require('../services/subscriptionPaymentService');
const { ValidationError, ForbiddenError } = require('../utils/errors');

const serializePendingSubscription = (subscription) => {
  if (!subscription) {
    return null;
  }

  return {
    id: subscription.id,
    storeId: subscription.store_id,
    planType: subscription.plan_type,
    billingCycle: subscription.billing_cycle,
    amount: subscription.amount,
    paymentStatus: subscription.payment_status,
    approvalStatus: subscription.approval_status,
    transactionId: subscription.transaction_id,
    createdAt: subscription.created_at
  };
};

/**
 * Complete a subscription payment
 * Called after user completes payment via payment gateway (UPI, etc.)
 * 
 * @route POST /api/subscriptions/payment/complete
 * @param {UUID} storeId - Store ID (from auth token)
 * @param {string} planType - 'medium' or 'pro'
 * @param {string} billingCycle - 'monthly' or 'yearly'
 * @param {number} amount - Amount paid
 * @param {string} transactionId - Payment gateway transaction ID
 * @param {string} paymentStatus - 'success', 'failed', or 'pending'
 * @param {Object} gatewayResponse - Full response from payment gateway
 * @returns {Object} - Subscription with approval status
 */
const completePayment = async (req, res) => {
  const {
    planType,
    billingCycle,
    amount,
    transactionId,
    paymentStatus,
    gatewayResponse
  } = req.body;

  // Get store ID from auth token
  const storeId = req.user?.storeId;
  if (!storeId) {
    throw new ValidationError('Store ID is required');
  }

  // Validate required fields
  const requiredFields = {
    planType,
    billingCycle,
    amount,
    transactionId,
    paymentStatus
  };

  for (const [field, value] of Object.entries(requiredFields)) {
    if (!value) {
      throw new ValidationError(`${field} is required`);
    }
  }

  // Validate payment status
  if (!['success', 'failed', 'pending'].includes(paymentStatus)) {
    throw new ValidationError('Invalid payment status');
  }

  // Validate plan type
  if (!['medium', 'pro'].includes(planType)) {
    throw new ValidationError('Invalid plan type. Must be "medium" or "pro"');
  }

  // Validate billing cycle
  if (!['monthly', 'yearly'].includes(billingCycle)) {
    throw new ValidationError('Invalid billing cycle. Must be "monthly" or "yearly"');
  }

  // Validate amount
  if (amount <= 0) {
    throw new ValidationError('Amount must be greater than 0');
  }

  // Process based on payment status
  let result;
  if (paymentStatus === 'success') {
    result = await subscriptionPaymentService.processSuccessfulPayment({
      storeId,
      planType,
      billingCycle,
      amount,
      transactionId,
      gatewayResponse: gatewayResponse || {}
    });
  } else if (paymentStatus === 'failed') {
    result = await subscriptionPaymentService.processFailedPayment({
      storeId,
      planType,
      billingCycle,
      amount,
      transactionId,
      failureReason: req.body.failureReason || 'Unknown error'
    });
  } else {
    result = await subscriptionPaymentService.getPaymentStatus(storeId);
  }

  res.status(paymentStatus === 'success' ? 201 : paymentStatus === 'failed' ? 400 : 200).json(result);
};

/**
 * Get subscription payment status
 * 
 * @route GET /api/subscriptions/payment/status
 * @param {UUID} storeId - Store ID (from auth token)
 */
const getPaymentStatus = async (req, res) => {
  const storeId = req.user?.storeId;
  if (!storeId) {
    throw new ValidationError('Store ID is required');
  }

  const status = await subscriptionPaymentService.getPaymentStatus(storeId);
  res.json(status);
};

/**
 * Get pending subscription request for a store
 * 
 * @route GET /api/subscriptions/:storeId/pending-request
 * @param {UUID} storeId - Store ID from URL parameter
 * @returns {Object} - Pending subscription if exists, null if not found
 */
const getPendingRequest = async (req, res) => {
  const { storeId } = req.params;

  if (!storeId) {
    throw new ValidationError('Store ID is required');
  }

  // Verify user has access to this store
  if (req.user?.storeId !== storeId && req.user?.role !== 'admin') {
    throw new ForbiddenError('You do not have permission to access this store\'s subscription data');
  }

  try {
    const { supabase } = require('../config/supabase');
    
    // Find pending subscription for this store
    const { data: subscription, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('store_id', storeId)
      .eq('approval_status', 'pending')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows found
      console.error('Error fetching pending subscription:', error);
      throw new ValidationError('Failed to fetch pending subscription request');
    }

    // Return success with null when no pending request exists.
    if (!subscription) {
      return res.json({ 
        success: true,
        subscription: null,
        message: 'No pending subscription request found'
      });
    }

    res.json({
      success: true,
      subscription: serializePendingSubscription(subscription)
    });
  } catch (error) {
    console.error('getPendingRequest error:', error);
    throw error;
  }
};

module.exports = {
  completePayment,
  getPaymentStatus,
  getPendingRequest
};
