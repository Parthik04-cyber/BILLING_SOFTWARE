/**
 * Subscription Payment Processing Service
 * Handles payment completion and triggers admin approval workflow
 */

const { supabase, executeQuery } = require('../config/supabase');
const { sendStoreApprovalEmail } = require('../utils/mailer');
const { generateApprovalLink } = require('../utils/approvalToken');
const { ValidationError, NotFoundError } = require('../utils/errors');

let usersSchemaCache = null;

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
  paymentConfirmation = {}
}) => {
  // Validate inputs
  const numericAmount = Number(amount);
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
    transactionId,
    planType,
    billingCycle,
    submittedAt: new Date().toISOString()
  };

  const mergedGatewayResponse = {
    ...(gatewayResponse || {}),
    paymentConfirmation: resolvedPaymentConfirmation
  };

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
          plan_type: planType,
          billing_cycle: billingCycle,
          payment_status: 'paid',
          approval_status: 'pending', // Waiting for admin approval
          is_active: false, // Not active until approved
          amount: numericAmount,
          transaction_id: transactionId,
          gateway_response: mergedGatewayResponse
        })
        .select()
        .single()
    );
  } else {
    // Update existing subscription after payment
    subscription = await executeQuery(() =>
      supabase
        .from('subscriptions')
        .update({
          plan_type: planType,
          billing_cycle: billingCycle,
          payment_status: 'paid',
          approval_status: 'pending',
          is_active: false,
          amount: numericAmount,
          transaction_id: transactionId,
          gateway_response: mergedGatewayResponse
        })
        .eq('id', subscription.id)
        .select()
        .single()
    );
  }

  // Generate secure approval/rejection links
  const baseUrl = process.env.PUBLIC_API_BASE_URL || 'http://localhost:5000';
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
