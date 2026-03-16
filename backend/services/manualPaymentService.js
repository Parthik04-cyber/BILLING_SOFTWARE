const { supabase, executeQuery } = require('../config/supabase');
const { ValidationError, NotFoundError } = require('../utils/errors');
const { 
  sendPaymentSubmittedEmail, 
  sendStoreActivationEmail, 
  sendPaymentRejectedEmail 
} = require('../utils/mailer');
const { generatePaymentApprovalLink } = require('../utils/approvalToken');
const { resolvePublicApiBaseUrl } = require('../utils/publicApiBaseUrl');

const normalizeText = (value) => String(value || '').trim();

const getSubscriptionDurationMonths = (billingCycle) => (billingCycle === 'yearly' ? 12 : 1);
let subscriptionsSchemaCache = null;

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
};

const getSubscriptionsSchemaSupport = async () => {
  if (subscriptionsSchemaCache) {
    return subscriptionsSchemaCache;
  }

  subscriptionsSchemaCache = {
    paymentGateway: await canSelectColumn('subscriptions', 'payment_gateway'),
    activatedAt: await canSelectColumn('subscriptions', 'activated_at'),
    transactionId: await canSelectColumn('subscriptions', 'transaction_id'),
    startDate: await canSelectColumn('subscriptions', 'subscription_start_date'),
    endDate: await canSelectColumn('subscriptions', 'subscription_end_date')
  };

  return subscriptionsSchemaCache;
};

/**
 * Submit manual payment with transaction ID
 * @param {Object} data - Payment submission data
 * @param {UUID} data.storeId - Store ID
 * @param {string} data.transactionId - UPI Transaction ID
 * @param {string} data.plan - Selected plan (free/medium/pro)
 * @param {number} data.amount - Payment amount
 * @returns {Promise<Object>} - Created payment record
 */
const submitManualPayment = async ({
  storeId,
  transactionId,
  plan,
  amount,
  ownerEmail,
  storeName,
  request
}) => {
  const normalizedTxn = normalizeText(transactionId);
  const numericAmount = Number(amount);

  if (!storeId || !normalizedTxn || !plan || !numericAmount) {
    throw new ValidationError('Missing required payment fields');
  }

  // Check if transaction ID already used
  const existingPayment = await executeQuery(() =>
    supabase
      .from('payments')
      .select('*')
      .eq('razorpay_payment_id', normalizedTxn)
      .maybeSingle()
  );

  if (existingPayment) {
    if (existingPayment.store_id === storeId) {
      return {
        success: true,
        payment: existingPayment,
        idempotent: true,
        message: 'Duplicate submission ignored. Payment is already recorded.'
      };
    }
    throw new ValidationError('This transaction ID has already been submitted');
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

  // Create payment record with pending status
  const payment = await executeQuery(() =>
    supabase
      .from('payments')
      .insert({
        store_id: storeId,
        amount: numericAmount,
        currency: 'INR',
        status: 'pending',
        gateway: 'manual_upi',
        razorpay_payment_id: normalizedTxn, // Using this field for transaction ID
        raw_event: {
          plan,
          submitted_at: new Date().toISOString(),
          method: 'manual_verification'
        }
      })
      .select()
      .single()
  );

  // Generate approval/rejection links
  const baseUrl = resolvePublicApiBaseUrl({ request, requirePublic: true });
  const approveLink = generatePaymentApprovalLink(normalizedTxn, 'approve', baseUrl);
  const rejectLink = generatePaymentApprovalLink(normalizedTxn, 'reject', baseUrl);

  // Send email to admin
  try {
    await sendPaymentSubmittedEmail(
      {
        store_name: storeName || store.name,
        owner_email: ownerEmail,
        plan,
        amount: numericAmount,
        transaction_id: normalizedTxn
      },
      {
        approve: approveLink,
        reject: rejectLink
      }
    );
  } catch (error) {
    console.error('Failed to send payment submission email:', error.message);
    // Don't fail payment submission if email fails
  }

  return {
    success: true,
    payment,
    message: 'Payment submitted successfully. Awaiting admin approval.'
  };
};

/**
 * Approve payment and activate store
 * @param {string} transactionId - Transaction ID
 * @returns {Promise<Object>} - Updated payment and store
 */
const approvePayment = async (transactionId) => {
  const normalizedTxn = normalizeText(transactionId);

  // Find payment by transaction ID
  const payment = await executeQuery(() =>
    supabase
      .from('payments')
      .select('*')
      .eq('razorpay_payment_id', normalizedTxn)
      .maybeSingle()
  );

  if (!payment) {
    throw new NotFoundError('Payment not found');
  }

  if (payment.status === 'paid') {
    // Idempotent approval: already paid and processed.
    const storeSnapshot = await executeQuery(() =>
      supabase
        .from('stores')
        .select('*')
        .eq('id', payment.store_id)
        .maybeSingle()
    );

    return {
      success: true,
      payment,
      store: storeSnapshot,
      idempotent: true,
      message: 'Payment already approved. No further action needed.'
    };
  }

  // Update payment status to paid
  const updatedPayment = await executeQuery(() =>
    supabase
      .from('payments')
      .update({
        status: 'paid',
        captured_at: new Date().toISOString()
      })
      .eq('id', payment.id)
      .select()
      .single()
  );

  // Get store details
  const store = await executeQuery(() =>
    supabase
      .from('stores')
      .select('*, users!stores_owner_id_fkey(email)')
      .eq('id', payment.store_id)
      .single()
  );

  // Update store status to active/approved
  const updatedStore = await executeQuery(() =>
    supabase
      .from('stores')
      .update({
        status: 'approved',
        approval_status: 'approved',
        is_active: true
      })
      .eq('id', payment.store_id)
      .select()
      .single()
  );

  const billingCycle = payment.raw_event?.billingCycle === 'yearly' ? 'yearly' : 'monthly';
  const now = new Date();
  const validUntil = new Date(now.getTime());
  validUntil.setMonth(validUntil.getMonth() + getSubscriptionDurationMonths(billingCycle));

  const subscriptionsSchema = await getSubscriptionsSchemaSupport();
  const subscriptionUpdatePayload = {
    approval_status: 'approved',
    is_active: true,
    payment_status: 'paid'
  };

  if (subscriptionsSchema.paymentGateway) subscriptionUpdatePayload.payment_gateway = payment.gateway || 'manual_upi';
  if (subscriptionsSchema.activatedAt) subscriptionUpdatePayload.activated_at = now.toISOString();
  if (subscriptionsSchema.transactionId) subscriptionUpdatePayload.transaction_id = normalizedTxn;
  if (subscriptionsSchema.startDate) subscriptionUpdatePayload.subscription_start_date = now.toISOString();
  if (subscriptionsSchema.endDate) subscriptionUpdatePayload.subscription_end_date = validUntil.toISOString();

  // Update subscription if exists
  await executeQuery(() =>
    supabase
      .from('subscriptions')
      .update(subscriptionUpdatePayload)
      .eq('store_id', payment.store_id)
  );

  // Send activation email to store owner
  try {
    const ownerEmail = store.users?.email || store.owner_email;
    const plan = payment.raw_event?.plan || 'standard';
    
    await sendStoreActivationEmail(ownerEmail, store.name, plan, validUntil.toISOString());
  } catch (error) {
    console.error('Failed to send activation email:', error.message);
  }

  return {
    success: true,
    payment: updatedPayment,
    store: updatedStore,
    message: 'Payment approved and store activated successfully'
  };
};

/**
 * Reject payment
 * @param {string} transactionId - Transaction ID
 * @param {string} reason - Rejection reason
 * @returns {Promise<Object>} - Updated payment
 */
const rejectPayment = async (transactionId, reason = 'Payment verification failed') => {
  const normalizedTxn = normalizeText(transactionId);

  // Find payment by transaction ID
  const payment = await executeQuery(() =>
    supabase
      .from('payments')
      .select('*')
      .eq('razorpay_payment_id', normalizedTxn)
      .maybeSingle()
  );

  if (!payment) {
    throw new NotFoundError('Payment not found');
  }

  if (payment.status === 'failed') {
    throw new ValidationError('Payment already rejected');
  }

  // Update payment status to failed
  const updatedPayment = await executeQuery(() =>
    supabase
      .from('payments')
      .update({
        status: 'failed',
        raw_event: {
          ...payment.raw_event,
          rejection_reason: reason,
          rejected_at: new Date().toISOString()
        }
      })
      .eq('id', payment.id)
      .select()
      .single()
  );

  // Get store details
  const store = await executeQuery(() =>
    supabase
      .from('stores')
      .select('*, users!stores_owner_id_fkey(email)')
      .eq('id', payment.store_id)
      .single()
  );

  // Send rejection email to store owner
  try {
    const ownerEmail = store.users?.email || store.owner_email;
    
    await sendPaymentRejectedEmail({
      store_name: store.name,
      owner_email: ownerEmail,
      transaction_id: normalizedTxn,
      admin_reason: reason
    });
  } catch (error) {
    console.error('Failed to send rejection email:', error.message);
  }

  return {
    success: true,
    payment: updatedPayment,
    message: 'Payment rejected successfully'
  };
};

/**
 * Get payment status by transaction ID
 * @param {string} transactionId - Transaction ID
 * @returns {Promise<Object>} - Payment record
 */
const getPaymentByTransactionId = async (transactionId) => {
  const payment = await executeQuery(() =>
    supabase
      .from('payments')
      .select('*')
      .eq('razorpay_payment_id', transactionId)
      .maybeSingle()
  );

  return payment;
};

module.exports = {
  submitManualPayment,
  approvePayment,
  rejectPayment,
  getPaymentByTransactionId
};
