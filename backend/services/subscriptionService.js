/**
 * Subscription Service
 * Handles all subscription-related database operations with Supabase
 */

const { supabase, executeQuery } = require('../config/supabase');
const { ValidationError, NotFoundError } = require('../utils/errors');
const { sendSubscriptionDecisionEmail } = require('../utils/mailer');

// Pricing configuration
const PRICING = {
  medium: { monthly: 1, yearly: 12 },
  pro: { monthly: 3, yearly: 36 }
};

const TRIAL_DURATION_MINUTES = 10;
let subscriptionsSchemaCache = null;
let storesSchemaCache = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const hasSmtpConfig = () => Boolean(
  process.env.SMTP_HOST &&
  process.env.SMTP_PORT &&
  process.env.SMTP_USER &&
  process.env.SMTP_PASS
);

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
};

const getSubscriptionsSchemaSupport = async () => {
  if (subscriptionsSchemaCache) {
    return subscriptionsSchemaCache;
  }

  subscriptionsSchemaCache = {
    activatedAt: await canSelectColumn('subscriptions', 'activated_at'),
    paymentStatus: await canSelectColumn('subscriptions', 'payment_status'),
    approvalStatus: await canSelectColumn('subscriptions', 'approval_status'),
    isActive: await canSelectColumn('subscriptions', 'is_active'),
    startDate: await canSelectColumn('subscriptions', 'subscription_start_date'),
    endDate: await canSelectColumn('subscriptions', 'subscription_end_date')
  };

  return subscriptionsSchemaCache;
};

const getStoresSchemaSupport = async () => {
  if (storesSchemaCache) {
    return storesSchemaCache;
  }

  storesSchemaCache = {
    name: await canSelectColumn('stores', 'name'),
    storeName: await canSelectColumn('stores', 'store_name'),
    ownerId: await canSelectColumn('stores', 'owner_id'),
    ownerEmail: await canSelectColumn('stores', 'owner_email'),
    approvalStatus: await canSelectColumn('stores', 'approval_status'),
    isActive: await canSelectColumn('stores', 'is_active')
  };

  return storesSchemaCache;
};

const sendDecisionEmailWithRetry = async ({
  toEmail,
  userName,
  planType,
  transactionId,
  status,
  reason
}) => {
  if (!toEmail) {
    return { delivered: false, skipped: true, reason: 'missing-recipient' };
  }

  if (!hasSmtpConfig()) {
    return { delivered: false, skipped: true, reason: 'smtp-not-configured' };
  }

  const maxAttempts = 3;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await sendSubscriptionDecisionEmail({
        toEmail,
        userName,
        planType,
        transactionId,
        status,
        reason
      });

      return { delivered: true, attempts: attempt };
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts) {
        await sleep(400 * attempt);
      }
    }
  }

  return {
    delivered: false,
    attempts: maxAttempts,
    error: lastError ? lastError.message : 'unknown-email-error'
  };
};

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
      .maybeSingle()
  );

  if (!subscription) {
    throw new NotFoundError('Subscription not found');
  }

  if (subscription.approval_status === 'approved' && subscription.is_active) {
    return {
      ...subscription,
      email_delivery: {
        delivered: true,
        skipped: true,
        reason: 'already-approved'
      }
    };
  }

  if (subscription.payment_status && subscription.payment_status !== 'paid') {
    throw new ValidationError('Cannot approve subscription without successful payment');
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

  const activationTime = new Date().toISOString();
  const schema = await getSubscriptionsSchemaSupport();
  const updatePayload = {};

  if (schema.paymentStatus) {
    updatePayload.payment_status = 'paid';
  }
  if (schema.approvalStatus) {
    updatePayload.approval_status = 'approved';
  }
  if (schema.isActive) {
    updatePayload.is_active = true;
  }
  if (schema.startDate) {
    updatePayload.subscription_start_date = subscriptionStartDate.toISOString();
  }
  if (schema.endDate) {
    updatePayload.subscription_end_date = subscriptionEndDate.toISOString();
  }

  if (schema.activatedAt) {
    updatePayload.activated_at = activationTime;
  }

  if (Object.keys(updatePayload).length === 0) {
    throw new ValidationError('Subscriptions table is missing approval workflow columns');
  }

  const data = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .update(updatePayload)
      .eq('id', subscriptionId)
      .select()
      .single()
  );

  if (schema.paymentStatus && data.payment_status !== 'paid') {
    throw new ValidationError('Cannot approve subscription without successful payment');
  }

  // Also update store status
  const storeSchema = await getStoresSchemaSupport();
  const storeUpdatePayload = {};
  if (storeSchema.approvalStatus) {
    storeUpdatePayload.approval_status = 'approved';
  }
  if (storeSchema.isActive) {
    storeUpdatePayload.is_active = true;
  }

  if (Object.keys(storeUpdatePayload).length > 0) {
  await executeQuery(() =>
    supabase
      .from('stores')
      .update(storeUpdatePayload)
      .eq('id', subscription.store_id)
  );
  }

  const storeSelectCols = ['id'];
  if (storeSchema.name) storeSelectCols.push('name');
  if (storeSchema.storeName) storeSelectCols.push('store_name');
  if (storeSchema.ownerId) storeSelectCols.push('owner_id');
  if (storeSchema.ownerEmail) storeSelectCols.push('owner_email');

  const store = await executeQuery(() =>
    supabase
      .from('stores')
      .select(storeSelectCols.join(', '))
      .eq('id', subscription.store_id)
      .maybeSingle()
  );

  let ownerAuthEmail = '';
  if (store?.owner_id) {
    try {
      const authResult = await supabase.auth.admin.getUserById(store.owner_id);
      ownerAuthEmail = authResult?.data?.user?.email || '';
    } catch (error) {
      ownerAuthEmail = '';
    }
  }

  const emailDelivery = await sendDecisionEmailWithRetry({
    toEmail: store?.owner_email || ownerAuthEmail || '',
    userName: store?.owner_email || ownerAuthEmail || 'User',
    planType: data.plan_type,
    transactionId: data.transaction_id,
    status: 'approved'
  });

  return {
    ...data,
    email_delivery: emailDelivery
  };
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
