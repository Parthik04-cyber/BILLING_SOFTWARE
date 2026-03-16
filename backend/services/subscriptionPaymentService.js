/**
 * Subscription Payment Processing Service
 * Handles payment completion and triggers admin approval workflow
 */

const { supabase, executeQuery } = require('../config/supabase');
const { sendStoreApprovalEmail, sendPaymentSuccessEmail } = require('../utils/mailer');
const { generateApprovalLink } = require('../utils/approvalToken');
const { ValidationError, NotFoundError } = require('../utils/errors');
const { resolvePublicApiBaseUrl } = require('../utils/publicApiBaseUrl');

let usersSchemaCache = null;
let subscriptionsSchemaCache = null;
let paymentsSchemaCache = null;

const normalizeText = (value) => String(value || '').trim();

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
};

const getUsersSchemaSupport = async () => {
  if (usersSchemaCache) {
    return usersSchemaCache;
  }

  usersSchemaCache = {
    username: await canSelectColumn('users', 'username'),
    email: await canSelectColumn('users', 'email')
  };

  return usersSchemaCache;
};

const getSubscriptionsSchemaSupport = async () => {
  if (subscriptionsSchemaCache) {
    return subscriptionsSchemaCache;
  }

  subscriptionsSchemaCache = {
    gatewayResponse: await canSelectColumn('subscriptions', 'gateway_response'),
    amount: await canSelectColumn('subscriptions', 'amount'),
    transactionId: await canSelectColumn('subscriptions', 'transaction_id'),
    paymentGateway: await canSelectColumn('subscriptions', 'payment_gateway'),
    activatedAt: await canSelectColumn('subscriptions', 'activated_at'),
    paymentStatus: await canSelectColumn('subscriptions', 'payment_status'),
    approvalStatus: await canSelectColumn('subscriptions', 'approval_status'),
    isActive: await canSelectColumn('subscriptions', 'is_active')
  };

  return subscriptionsSchemaCache;
};

const getAuthUserEmail = async (userId) => {
  if (!userId) {
    return '';
  }

  try {
    const { data, error } = await supabase.auth.admin.getUserById(userId);
    if (error) {
      return '';
    }
    return data?.user?.email || '';
  } catch (error) {
    return '';
  }
};

const getPaymentsSchemaSupport = async () => {
  if (paymentsSchemaCache) {
    return paymentsSchemaCache;
  }

  paymentsSchemaCache = {
    userId: await canSelectColumn('payments', 'user_id'),
    storeId: await canSelectColumn('payments', 'store_id'),
    subscriptionId: await canSelectColumn('payments', 'subscription_id'),
    amount: await canSelectColumn('payments', 'amount'),
    currency: await canSelectColumn('payments', 'currency'),
    status: await canSelectColumn('payments', 'status'),
    gateway: await canSelectColumn('payments', 'gateway'),
    razorpayPaymentId: await canSelectColumn('payments', 'razorpay_payment_id'),
    rawEvent: await canSelectColumn('payments', 'raw_event'),
    capturedAt: await canSelectColumn('payments', 'captured_at')
  };

  return paymentsSchemaCache;
};

/**
 * Process successful subscription payment and trigger approval workflow
 * @param {Object} data - Payment data
 * @param {UUID} data.storeId - Store ID making payment
 * @param {string} data.planType - 'medium' or 'pro'
 * @param {string} data.billingCycle - 'monthly' or 'yearly'
 * @param {number} data.amount - Amount paid
 * @param {string} data.transactionId - Payment gateway transaction ID
 * @param {Object} data.gatewayResponse - Full gateway response
 * @returns {Promise<Object>} - Result with subscription and email status
 */
const processSuccessfulPayment = async ({
  storeId,
  planType,
  billingCycle,
  amount,
  transactionId,
  gatewayResponse,
  paymentConfirmation = {},
  request
}) => {
  // Validate inputs
  const numericAmount = Number(amount);
  const normalizedTransactionId = normalizeText(transactionId);

  if (!storeId || !planType || !billingCycle || !transactionId) {
    throw new ValidationError('Missing required payment information', {
      expected: ['storeId', 'planType', 'billingCycle', 'amount', 'transactionId'],
      received: {
        storeId: Boolean(storeId),
        planType: Boolean(planType),
        billingCycle: Boolean(billingCycle),
        amount: amount,
        transactionId: Boolean(transactionId)
      }
    });
  }

  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new ValidationError('Amount must be a positive number', {
      receivedAmount: amount
    });
  }

  if (!normalizedTransactionId) {
    throw new ValidationError('Transaction ID is required');
  }

  // Get store details
  const store = await executeQuery(() =>
    supabase
      .from('stores')
      .select('*')
      .eq('id', storeId)
      .single()
  );

  if (!store) {
    throw new NotFoundError('Store not found');
  }

  // Resolve owner profile for email/name fallbacks.
  let ownerProfile = null;
  if (store.owner_id) {
    const usersSchema = await getUsersSchemaSupport();
    const userCols = ['id'];
    if (usersSchema.username) userCols.push('username');
    if (usersSchema.email) userCols.push('email');

    ownerProfile = await executeQuery(() =>
      supabase
        .from('users')
        .select(userCols.join(', '))
        .eq('id', store.owner_id)
        .maybeSingle()
    );
  }

  const ownerAuthEmail = await getAuthUserEmail(store.owner_id);

  const resolvedPaymentConfirmation = {
    name: paymentConfirmation?.name || ownerProfile?.username || 'Unknown User',
    email: paymentConfirmation?.email || ownerProfile?.email || store.owner_email || ownerAuthEmail || '',
    screenshotDataUrl: paymentConfirmation?.screenshotDataUrl || null,
    screenshotName: paymentConfirmation?.screenshotName || null,
    screenshotMimeType: paymentConfirmation?.screenshotMimeType || null,
    transactionId: normalizedTransactionId,
    planType,
    billingCycle,
    submittedAt: new Date().toISOString()
  };

  const mergedGatewayResponse = {
    ...(gatewayResponse || {}),
    paymentConfirmation: resolvedPaymentConfirmation
  };

  const paymentGateway = normalizeText(gatewayResponse?.gateway || gatewayResponse?.method || 'manual_upi') || 'manual_upi';

  const subscriptionsSchema = await getSubscriptionsSchemaSupport();

  // Idempotency guard: if transaction is already tied to a subscription, return it.
  if (subscriptionsSchema.transactionId) {
    const duplicateByTxn = await executeQuery(() =>
      supabase
        .from('subscriptions')
        .select('*')
        .eq('transaction_id', normalizedTransactionId)
        .maybeSingle()
    );

    if (duplicateByTxn) {
      if (duplicateByTxn.store_id !== storeId) {
        throw new ValidationError('Transaction ID already belongs to another store');
      }

      return {
        success: true,
        subscription: {
          id: duplicateByTxn.id,
          store_id: duplicateByTxn.store_id,
          plan_type: duplicateByTxn.plan_type,
          billing_cycle: duplicateByTxn.billing_cycle,
          payment_status: duplicateByTxn.payment_status,
          approval_status: duplicateByTxn.approval_status,
          is_active: duplicateByTxn.is_active,
          amount: duplicateByTxn.amount
        },
        store: {
          id: store.id,
          name: store.name || store.store_name || 'Store',
          owner_email: store.owner_email || ownerProfile?.email || ownerAuthEmail || ''
        },
        message: 'Duplicate payment submission ignored. Existing payment request is already recorded.',
        idempotent: true,
        emailSent: true
      };
    }
  }

  const subscriptionPayload = {
    plan_type: planType,
    billing_cycle: billingCycle
  };

  if (subscriptionsSchema.paymentStatus) {
    subscriptionPayload.payment_status = 'paid';
  }
  if (subscriptionsSchema.approvalStatus) {
    subscriptionPayload.approval_status = 'pending';
  }
  if (subscriptionsSchema.isActive) {
    subscriptionPayload.is_active = false;
  }

  if (subscriptionsSchema.amount) {
    subscriptionPayload.amount = numericAmount;
  }
  if (subscriptionsSchema.transactionId) {
    subscriptionPayload.transaction_id = normalizedTransactionId;
  }
  if (subscriptionsSchema.paymentGateway) {
    subscriptionPayload.payment_gateway = paymentGateway;
  }
  if (subscriptionsSchema.activatedAt) {
    subscriptionPayload.activated_at = null;
  }

  if (subscriptionsSchema.gatewayResponse) {
    subscriptionPayload.gateway_response = mergedGatewayResponse;
  }

  // Get or create subscription
  let subscription = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .select('*')
      .eq('store_id', storeId)
      .maybeSingle()
  );

  if (!subscription) {
    // Create new paid subscription
    subscription = await executeQuery(() =>
      supabase
        .from('subscriptions')
        .insert({
          store_id: storeId,
          ...subscriptionPayload
        })
        .select()
        .single()
    );
  } else {
    if (subscription.approval_status === 'approved' && subscription.is_active) {
      throw new ValidationError('Store already has an active approved subscription');
    }

    if (subscription.approval_status === 'pending' && subscription.payment_status === 'paid') {
      if (subscriptionsSchema.transactionId && normalizeText(subscription.transaction_id) !== normalizedTransactionId) {
        throw new ValidationError('A paid subscription request is already pending admin approval');
      }

      return {
        success: true,
        subscription: {
          id: subscription.id,
          store_id: subscription.store_id,
          plan_type: subscription.plan_type,
          billing_cycle: subscription.billing_cycle,
          payment_status: subscription.payment_status,
          approval_status: subscription.approval_status,
          is_active: subscription.is_active,
          amount: subscription.amount
        },
        store: {
          id: store.id,
          name: store.name || store.store_name || 'Store',
          owner_email: store.owner_email || ownerProfile?.email || ownerAuthEmail || ''
        },
        message: 'Payment already submitted and awaiting admin approval.',
        idempotent: true,
        emailSent: true
      };
    }

    // Update existing subscription after payment
    subscription = await executeQuery(() =>
      supabase
        .from('subscriptions')
        .update(subscriptionPayload)
        .eq('id', subscription.id)
        .select()
        .single()
    );
  }

  // Persist payment row for transaction-level uniqueness and audit.
  // Unique index on payments.razorpay_payment_id prevents duplicate transaction creation.
  const paymentsSchema = await getPaymentsSchemaSupport();
  const paymentPayload = {};

  if (paymentsSchema.userId) paymentPayload.user_id = store.owner_id || null;
  if (paymentsSchema.storeId) paymentPayload.store_id = storeId;
  if (paymentsSchema.subscriptionId) paymentPayload.subscription_id = subscription.id;
  if (paymentsSchema.amount) paymentPayload.amount = numericAmount;
  if (paymentsSchema.currency) paymentPayload.currency = 'INR';
  if (paymentsSchema.status) paymentPayload.status = 'paid';
  if (paymentsSchema.gateway) paymentPayload.gateway = paymentGateway;
  if (paymentsSchema.razorpayPaymentId) paymentPayload.razorpay_payment_id = normalizedTransactionId;
  if (paymentsSchema.rawEvent) paymentPayload.raw_event = mergedGatewayResponse;
  if (paymentsSchema.capturedAt) paymentPayload.captured_at = new Date().toISOString();

  try {
    if (Object.keys(paymentPayload).length > 0 && paymentsSchema.razorpayPaymentId) {
      await executeQuery(() =>
      supabase
        .from('payments')
        .upsert(
          paymentPayload,
          {
            onConflict: 'razorpay_payment_id'
          }
        )
      );
    } else if (Object.keys(paymentPayload).length > 0) {
      await executeQuery(() =>
        supabase
          .from('payments')
          .insert(paymentPayload)
      );
    }
  } catch (paymentPersistError) {
    console.warn(`Payment audit persistence skipped: ${paymentPersistError.message}`);
  }

  // Generate secure approval/rejection links
  const baseUrl = resolvePublicApiBaseUrl({ request, requirePublic: true });
  const approvalLink = generateApprovalLink(subscription.id, 'approve', baseUrl);
  const rejectionLink = generateApprovalLink(subscription.id, 'reject', baseUrl);

  // Send admin approval email with secure links
  try {
    await sendStoreApprovalEmail(
      subscription,
      store,
      {
        approve: approvalLink,
        reject: rejectionLink
      },
      transactionId,
      {
        name: resolvedPaymentConfirmation.name,
        email: resolvedPaymentConfirmation.email,
        screenshotDataUrl: resolvedPaymentConfirmation.screenshotDataUrl,
        screenshotName: resolvedPaymentConfirmation.screenshotName
      }
    );

    console.log(`✅ Approval email sent for subscription: ${subscription.id}`);
  } catch (error) {
    console.error(`❌ Failed to send approval email: ${error.message}`);
    // Don't fail the payment processing if email fails
    // The approval can still be done from the admin dashboard
  }

  try {
    if (resolvedPaymentConfirmation.email) {
      await sendPaymentSuccessEmail({
        toEmail: resolvedPaymentConfirmation.email,
        userName: resolvedPaymentConfirmation.name,
        planType,
        activated: false
      });
    }
  } catch (error) {
    console.error(`❌ Failed to send payment success email: ${error.message}`);
  }

  return {
    success: true,
    subscription: {
      id: subscription.id,
      store_id: subscription.store_id,
      plan_type: subscription.plan_type,
      billing_cycle: subscription.billing_cycle,
      payment_status: subscription.payment_status,
      approval_status: subscription.approval_status,
      is_active: subscription.is_active,
      amount: subscription.amount
    },
    store: {
      id: store.id,
      name: store.name || store.store_name || 'Store',
      owner_email: store.owner_email || ownerProfile?.email || ownerAuthEmail || ''
    },
    message: 'Payment successful! Store approval is pending from admin. You will be notified once reviewed.',
    emailSent: true
  };
};

/**
 * Get payment status for a subscription
 * @param {UUID} subscriptionId - Subscription ID
 * @returns {Promise<Object>} - Subscription with payment details
 */
const getPaymentStatus = async (subscriptionId) => {
  let subscription = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .select('*')
      .eq('id', subscriptionId)
      .maybeSingle()
  );

  // Backward compatibility: some callers pass store_id here.
  if (!subscription) {
    subscription = await executeQuery(() =>
      supabase
        .from('subscriptions')
        .select('*')
        .eq('store_id', subscriptionId)
        .maybeSingle()
    );
  }

  if (!subscription) {
    throw new NotFoundError('Subscription not found');
  }

  return {
    subscriptionId: subscription.id,
    paymentStatus: subscription.payment_status,
    approvalStatus: subscription.approval_status,
    isActive: subscription.is_active,
    transactionId: subscription.transaction_id,
    amount: subscription.amount,
    planType: subscription.plan_type
  };
};

/**
 * Handle failed payment
 * @param {Object} data - Failed payment data
 */
const processFailedPayment = async ({
  storeId,
  planType,
  billingCycle,
  amount,
  transactionId,
  failureReason
}) => {
  // Log failed payment
  const subscription = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .select('*')
      .eq('store_id', storeId)
      .maybeSingle()
  );

  if (subscription) {
    // Update subscription with failed payment
    await executeQuery(() =>
      supabase
        .from('subscriptions')
        .update({
          payment_status: 'failed',
          is_active: false
        })
        .eq('id', subscription.id)
    );
  }

  return {
    success: false,
    message: 'Payment failed. Please try again with correct details.',
    reason: failureReason
  };
};

module.exports = {
  processSuccessfulPayment,
  getPaymentStatus,
  processFailedPayment
};
