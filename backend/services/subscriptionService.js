/**
 * Subscription Service
 * Handles all subscription-related database operations with Supabase
 */

const { supabase, executeQuery } = require('../config/supabase');
const { ValidationError, NotFoundError } = require('../utils/errors');

// Pricing configuration
const PRICING = {
  medium: { monthly: 1, yearly: 12 },
  pro: { monthly: 3, yearly: 36 }
};

const TRIAL_DURATION_MINUTES = 10;

/**
 * Create a free trial subscription for a store
 * @param {UUID} storeId - Store ID
 * @returns {Promise<Object>} - Subscription record
 */
const createFreeTrialSubscription = async (storeId) => {
  const now = new Date();
  const trialEndTime = new Date(now.getTime() + TRIAL_DURATION_MINUTES * 60 * 1000);

  const data = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .insert({
        store_id: storeId,
        plan_type: 'free',
        billing_cycle: null,
        trial_start_time: now.toISOString(),
        trial_end_time: trialEndTime.toISOString(),
        payment_status: 'paid', // Free plan is auto-paid
        approval_status: 'approved', // Free plan is auto-approved
        is_active: true
      })
      .select()
      .single()
  );

  return data;
};

/**
 * Create a paid subscription request
 * @param {UUID} storeId - Store ID
 * @param {string} planType - 'medium' or 'pro'
 * @param {string} billingCycle - 'monthly' or 'yearly'
 * @returns {Promise<Object>} - Subscription record
 */
const createPaidSubscriptionRequest = async (storeId, planType, billingCycle) => {
  if (!['medium', 'pro'].includes(planType)) {
    throw new ValidationError('Invalid plan type');
  }
  if (!['monthly', 'yearly'].includes(billingCycle)) {
    throw new ValidationError('Invalid billing cycle');
  }

  const data = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .insert({
        store_id: storeId,
        plan_type: planType,
        billing_cycle: billingCycle,
        payment_status: 'pending',
        approval_status: 'pending',
        is_active: false
      })
      .select()
      .single()
  );

  return data;
};

/**
 * Get subscription for a store
 * @param {UUID} storeId - Store ID
 * @returns {Promise<Object>} - Subscription record
 */
const getSubscriptionByStoreId = async (storeId) => {
  const data = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .select('*')
      .eq('store_id', storeId)
      .maybeSingle()
  );

  return data || null;
};

/**
 * Update subscription after successful payment
 * @param {UUID} subscriptionId - Subscription ID
 * @param {string} paymentId - Payment ID
 * @returns {Promise<Object>} - Updated subscription
 */
const updateSubscriptionAfterPayment = async (subscriptionId, paymentId) => {
  const data = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .update({
        payment_status: 'paid',
        approval_status: 'pending', // Awaiting admin approval
        is_active: false,
        latest_payment_id: paymentId
      })
      .eq('id', subscriptionId)
      .select()
      .single()
  );

  return data;
};

/**
 * Approve a subscription by admin
 * @param {UUID} subscriptionId - Subscription ID
 * @returns {Promise<Object>} - Updated subscription
 */
const approveSubscription = async (subscriptionId) => {
  const subscription = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .select('*')
      .eq('id', subscriptionId)
      .single()
  );

  if (!subscription) {
    throw new NotFoundError('Subscription not found');
  }

  // Calculate end date based on plan type
  let subscriptionStartDate = new Date();
  let subscriptionEndDate = new Date();

  if (subscription.plan_type === 'medium' || subscription.plan_type === 'pro') {
    if (subscription.billing_cycle === 'monthly') {
      subscriptionEndDate.setMonth(subscriptionEndDate.getMonth() + 1);
    } else if (subscription.billing_cycle === 'yearly') {
      subscriptionEndDate.setFullYear(subscriptionEndDate.getFullYear() + 1);
    }
  }

  const data = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .update({
        payment_status: 'paid',
        approval_status: 'approved',
        is_active: true,
        subscription_start_date: subscriptionStartDate.toISOString(),
        subscription_end_date: subscriptionEndDate.toISOString()
      })
      .eq('id', subscriptionId)
      .select()
      .single()
  );

  // Also update store status
  await executeQuery(() =>
    supabase
      .from('stores')
      .update({
        approval_status: 'approved',
        is_active: true
      })
      .eq('id', subscription.store_id)
  );

  return data;
};

/**
 * Reject a subscription by admin
 * @param {UUID} subscriptionId - Subscription ID
 * @param {string} rejectionReason - Reason for rejection
 * @returns {Promise<Object>} - Updated subscription
 */
const rejectSubscription = async (subscriptionId, rejectionReason = null) => {
  const subscription = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .select('*')
      .eq('id', subscriptionId)
      .single()
  );

  if (!subscription) {
    throw new NotFoundError('Subscription not found');
  }

  const data = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .update({
        approval_status: 'rejected',
        is_active: false,
        rejection_reason: rejectionReason
      })
      .eq('id', subscriptionId)
      .select()
      .single()
  );

  // Also update store status
  await executeQuery(() =>
    supabase
      .from('stores')
      .update({
        approval_status: 'rejected',
        is_active: false
      })
      .eq('id', subscription.store_id)
  );

  return data;
};

/**
 * Get all pending subscriptions awaiting approval
 * @returns {Promise<Array>} - Array of pending subscriptions with store and user details
 */
const getPendingSubscriptions = async () => {
  const data = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .select(`
        *,
        store:stores(id, name, owner_id),
        payment:payments(id, amount, created_at)
      `)
      .eq('payment_status', 'paid')
      .eq('approval_status', 'pending')
      .order('created_at', { ascending: false })
  );

  return data || [];
};

/**
 * Check if subscription is expired
 * @param {UUID} subscriptionId - Subscription ID
 * @returns {Promise<boolean>} - True if expired
 */
const isSubscriptionExpired = async (subscriptionId) => {
  const subscription = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .select('*')
      .eq('id', subscriptionId)
      .single()
  );

  if (!subscription) {
    return true; // Non-existent subscriptions are expired
  }

  const now = new Date();

  if (subscription.plan_type === 'free') {
    // Check trial expiry
    const trialEndTime = new Date(subscription.trial_end_time);
    return trialEndTime <= now;
  } else {
    // Check paid plan expiry
    const subscriptionEndDate = new Date(subscription.subscription_end_date);
    return subscriptionEndDate <= now;
  }
};

/**
 * Get subscription status and reason
 * @param {UUID} storeId - Store ID
 * @returns {Promise<Object>} - Status object with status, reason, canAccess, isExpired
 */
const getSubscriptionStatus = async (storeId) => {
  try {
    // Get subscription
    const subscription = await executeQuery(() =>
      supabase
        .from('subscriptions')
        .select('*')
        .eq('store_id', storeId)
        .single()
    );

    if (!subscription) {
      return {
        status: 'no_subscription',
        reason: 'No subscription found for this store',
        canAccess: false,
        isExpired: false
      };
    }

    // Check if expired
    const isExpired = await isSubscriptionExpired(subscription.id);
    if (isExpired) {
      return {
        status: 'expired',
        reason: subscription.plan_type === 'free' 
          ? 'Trial period has expired' 
          : `${subscription.plan_type} plan subscription has expired`,
        canAccess: false,
        isExpired: true
      };
    }

    // Check payment status
    if (subscription.payment_status === 'pending') {
      return {
        status: 'payment_pending',
        reason: 'Payment is still pending',
        canAccess: false,
        isExpired: false
      };
    }

    if (subscription.payment_status === 'failed') {
      return {
        status: 'payment_failed',
        reason: 'Payment has failed',
        canAccess: false,
        isExpired: false
      };
    }

    // Check approval status
    if (subscription.approval_status === 'pending') {
      return {
        status: 'awaiting_approval',
        reason: 'Your subscription is awaiting admin approval',
        canAccess: false,
        isExpired: false
      };
    }

    if (subscription.approval_status === 'rejected') {
      return {
        status: 'rejected',
        reason: `Your subscription request was rejected${subscription.rejection_reason ? ': ' + subscription.rejection_reason : ''}`,
        canAccess: false,
        isExpired: false
      };
    }

    // Check if active
    if (!subscription.is_active) {
      return {
        status: 'inactive',
        reason: 'Subscription is inactive',
        canAccess: false,
        isExpired: false
      };
    }

    // All checks passed
    return {
      status: 'active',
      reason: `${subscription.plan_type} plan is active and accessible`,
      canAccess: true,
      isExpired: false
    };
  } catch (error) {
    console.error('Error getting subscription status:', error);
    return {
      status: 'error',
      reason: 'Unable to verify subscription status',
      canAccess: false,
      isExpired: false
    };
  }
};

/**
 * Get pricing information
 * @returns {Object} - Pricing object
 */
const getPricing = () => {
  return PRICING;
};

module.exports = {
  createFreeTrialSubscription,
  createPaidSubscriptionRequest,
  getSubscriptionByStoreId,
  updateSubscriptionAfterPayment,
  approveSubscription,
  rejectSubscription,
  getPendingSubscriptions,
  isSubscriptionExpired,
  getSubscriptionStatus,
  getPricing,
  PRICING
};
