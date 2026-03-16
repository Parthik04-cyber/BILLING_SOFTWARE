/**
 * Admin Approval Controller
 * Handles subscription approval/rejection by admin via secure token links
 */

const { supabase, executeQuery } = require('../config/supabase');
const subscriptionService = require('../services/subscriptionService');
const { NotFoundError, ValidationError, AuthError } = require('../utils/errors');
const { sendApprovalConfirmationEmail, sendSubscriptionDecisionEmail } = require('../utils/mailer');

let storeSchemaSupportCache = null;
let userSchemaSupportCache = null;

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
};

const getStoreSchemaSupport = async () => {
  if (storeSchemaSupportCache) {
    return storeSchemaSupportCache;
  }

  storeSchemaSupportCache = {
    name: await canSelectColumn('stores', 'name'),
    storeName: await canSelectColumn('stores', 'store_name'),
    status: await canSelectColumn('stores', 'status'),
    approvalStatus: await canSelectColumn('stores', 'approval_status'),
    isActive: await canSelectColumn('stores', 'is_active')
  };

  return storeSchemaSupportCache;
};

const getUserSchemaSupport = async () => {
  if (userSchemaSupportCache) {
    return userSchemaSupportCache;
  }

  userSchemaSupportCache = {
    username: await canSelectColumn('users', 'username'),
    email: await canSelectColumn('users', 'email')
  };

  return userSchemaSupportCache;
};

const getStoreIdFromToken = (approvalToken) => {
  if (approvalToken?.resourceType === 'store') {
    return approvalToken.resourceId || approvalToken.storeId;
  }
  return approvalToken?.storeId || null;
};

const getStoreOwnerProfile = async (ownerId) => {
  if (!ownerId) {
    return null;
  }

  const schema = await getUserSchemaSupport();
  const selectCols = ['id'];
  if (schema.username) selectCols.push('username');
  if (schema.email) selectCols.push('email');

  return executeQuery(() =>
    supabase
      .from('users')
      .select(selectCols.join(', '))
      .eq('id', ownerId)
      .maybeSingle()
  );
};

const getAuthUserEmail = async (ownerId) => {
  if (!ownerId) {
    return '';
  }

  try {
    const { data, error } = await supabase.auth.admin.getUserById(ownerId);
    if (error) {
      return '';
    }
    return data?.user?.email || '';
  } catch (error) {
    return '';
  }
};

/**
 * Approve a subscription (via secure token link)
 * Called when admin clicks approve link in email
 * 
 * @route POST /api/admin/subscriptions/:subscriptionId/approve?token=TOKEN
 * @param {UUID} subscriptionId - Subscription ID from URL
 * @param {string} token - Approval token from query parameter (verified by middleware)
 */
const approveSubscription = async (req, res) => {
  const { subscriptionId } = req.params;
  const { approvalToken } = req;

  // Verify token matches subscription ID
  if (approvalToken.subscriptionId !== subscriptionId) {
    throw new ValidationError('Token does not match subscription ID');
  }

  if (approvalToken.action !== 'approve') {
    throw new ValidationError('Invalid action for this token');
  }

  // Get subscription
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

  // Verify subscription is in pending state
  if (subscription.approval_status !== 'pending') {
    throw new ValidationError(`Subscription is already ${subscription.approval_status}`);
  }

  if (subscription.payment_status !== 'paid') {
    throw new ValidationError('Cannot approve subscription without successful payment');
  }

  // Approve subscription and update store
  const approvedSubscription = await subscriptionService.approveSubscription(subscriptionId);

  // Get store details for confirmation email
  const store = await executeQuery(() =>
    supabase
      .from('stores')
      .select('*')
      .eq('id', subscription.store_id)
      .single()
  );

  // Send confirmation email to admin
  try {
    await sendApprovalConfirmationEmail(store, subscription, 'approve');
  } catch (err) {
    console.error('Failed to send approval confirmation email:', err.message);
    // Don't fail the approval if email fails
  }

  try {
    const owner = await getStoreOwnerProfile(store?.owner_id);
    const ownerAuthEmail = await getAuthUserEmail(store?.owner_id);
    const toEmail = owner?.email || store?.owner_email || ownerAuthEmail;
    if (toEmail) {
      await sendSubscriptionDecisionEmail({
        toEmail,
        userName: owner?.username || toEmail,
        planType: subscription?.plan_type,
        transactionId: subscription?.transaction_id,
        status: 'approved'
      });
    }
  } catch (err) {
    console.error('Failed to send user approval email:', err.message);
  }

  res.json({
    message: 'Subscription approved successfully',
    subscription: approvedSubscription,
    store: {
      id: store.id,
      name: store.name,
      is_active: store.is_active,
      approval_status: store.approval_status
    }
  });
};

/**
 * Reject a subscription (via secure token link)
 * Called when admin clicks reject link in email
 * 
 * @route POST /api/admin/subscriptions/:subscriptionId/reject?token=TOKEN
 * @param {UUID} subscriptionId - Subscription ID from URL
 * @param {string} token - Rejection token from query parameter (verified by middleware)
 * @param {string} reason - (Optional) Rejection reason from body
 */
const rejectSubscription = async (req, res) => {
  const { subscriptionId } = req.params;
  const { approvalToken } = req;
  const { reason } = req.body || {};

  // Verify token matches subscription ID
  if (approvalToken.subscriptionId !== subscriptionId) {
    throw new ValidationError('Token does not match subscription ID');
  }

  if (approvalToken.action !== 'reject') {
    throw new ValidationError('Invalid action for this token');
  }

  // Get subscription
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

  // Verify subscription is in pending state
  if (subscription.approval_status !== 'pending') {
    throw new ValidationError(`Subscription is already ${subscription.approval_status}`);
  }

  // Reject subscription
  const rejectedSubscription = await subscriptionService.rejectSubscription(
    subscriptionId,
    reason || 'No reason provided'
  );

  // Get store details for confirmation email
  const store = await executeQuery(() =>
    supabase
      .from('stores')
      .select('*')
      .eq('id', subscription.store_id)
      .single()
  );

  // Send confirmation email to admin
  try {
    await sendApprovalConfirmationEmail(store, subscription, 'reject', reason);
  } catch (err) {
    console.error('Failed to send rejection confirmation email:', err.message);
    // Don't fail the rejection if email fails
  }

  try {
    const owner = await getStoreOwnerProfile(store?.owner_id);
    const ownerAuthEmail = await getAuthUserEmail(store?.owner_id);
    const toEmail = owner?.email || store?.owner_email || ownerAuthEmail;
    if (toEmail) {
      await sendSubscriptionDecisionEmail({
        toEmail,
        userName: owner?.username || toEmail,
        planType: subscription?.plan_type,
        transactionId: subscription?.transaction_id,
        status: 'rejected',
        reason
      });
    }
  } catch (err) {
    console.error('Failed to send user rejection email:', err.message);
  }

  res.json({
    message: 'Subscription rejected successfully',
    subscription: rejectedSubscription,
    store: {
      id: store.id,
      name: store.name,
      is_active: store.is_active,
      approval_status: store.approval_status
    }
  });
};

/**
 * Get pending subscriptions for admin dashboard
 * Requires admin authentication
 * 
 * @route GET /api/admin/subscriptions/pending
 */
const getPendingSubscriptions = async (req, res) => {
  const subscriptions = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .select('*')
      .eq('approval_status', 'pending')
      .eq('payment_status', 'paid')
      .order('created_at', { ascending: false })
  );

  // Fetch store details for each subscription
  const subscriptionsWithStores = await Promise.all(
    subscriptions.map(async (sub) => {
      const store = await executeQuery(() =>
        supabase
          .from('stores')
          .select('id, name, owner_email, created_at')
          .eq('id', sub.store_id)
          .single()
      );

      return {
        ...sub,
        store
      };
    })
  );

  res.json({
    count: subscriptionsWithStores.length,
    subscriptions: subscriptionsWithStores
  });
};

/**
 * Get approval status for a specific subscription
 * 
 * @route GET /api/admin/subscriptions/:subscriptionId/status
 */
const getApprovalStatus = async (req, res) => {
  const { subscriptionId } = req.params;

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

  res.json(subscription);
};

/**
 * Approve store registration from email link.
 * @route GET|POST /api/admin/approve-store?token=TOKEN
 */
const approveStoreRegistration = async (req, res) => {
  const { approvalToken } = req;
  const storeId = getStoreIdFromToken(approvalToken);

  if (!storeId) {
    throw new ValidationError('Token does not contain a valid store ID');
  }

  if (approvalToken.action !== 'approve') {
    throw new ValidationError('Invalid action for this token');
  }

  const schema = await getStoreSchemaSupport();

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

  if (schema.approvalStatus && store.approval_status === 'approved') {
    throw new ValidationError('Store is already approved');
  }

  const updates = {};
  if (schema.status) updates.status = 'approved';
  if (schema.approvalStatus) updates.approval_status = 'approved';
  if (schema.isActive) updates.is_active = true;

  const updatedStore = await executeQuery(() =>
    supabase
      .from('stores')
      .update(updates)
      .eq('id', storeId)
      .select('*')
      .single()
  );

  // Keep existing subscriptions in sync with store-level decision.
  await executeQuery(() =>
    supabase
      .from('subscriptions')
      .update({ approval_status: 'approved', is_active: true })
      .eq('store_id', storeId)
  );

  res.json({
    message: 'Store approved successfully',
    store: updatedStore
  });
};

/**
 * Reject store registration from email link.
 * @route GET|POST /api/admin/reject-store?token=TOKEN
 */
const rejectStoreRegistration = async (req, res) => {
  const { approvalToken } = req;
  const storeId = getStoreIdFromToken(approvalToken);

  if (!storeId) {
    throw new ValidationError('Token does not contain a valid store ID');
  }

  if (approvalToken.action !== 'reject') {
    throw new ValidationError('Invalid action for this token');
  }

  const schema = await getStoreSchemaSupport();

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

  const updates = {};
  if (schema.status) updates.status = 'rejected';
  if (schema.approvalStatus) updates.approval_status = 'rejected';
  if (schema.isActive) updates.is_active = false;

  const updatedStore = await executeQuery(() =>
    supabase
      .from('stores')
      .update(updates)
      .eq('id', storeId)
      .select('*')
      .single()
  );

  await executeQuery(() =>
    supabase
      .from('subscriptions')
      .update({ approval_status: 'rejected', is_active: false })
      .eq('store_id', storeId)
  );

  res.json({
    message: 'Store rejected successfully',
    store: updatedStore
  });
};

/**
 * Approve payment verification (via secure token link)
 * Called when admin clicks approve link in payment verification email
 * 
 * @route GET/POST /api/admin/approve-payment?token=TOKEN
 * @param {string} token - Approval token from query parameter (verified by middleware, contains transactionId)
 */
const approvePaymentVerification = async (req, res) => {
  const approvalToken = req.approvalToken; // Set by verifyApprovalToken middleware

  if (!approvalToken || !approvalToken.transactionId) {
    throw new ValidationError('Invalid approval token: missing transaction ID');
  }

  const { transactionId } = approvalToken;

  try {
    const manualPaymentService = require('../services/manualPaymentService');
    
    // Approve payment and activate store
    const result = await manualPaymentService.approvePayment(transactionId);

    return res.status(200).json({
      success: true,
      message: 'Payment approved successfully. Store has been activated.',
      data: result
    });
  } catch (error) {
    console.error('Payment approval error:', error);
    throw error;
  }
};

/**
 * Reject payment verification (via secure token link)
 * Called when admin clicks reject link in payment verification email
 * 
 * @route GET/POST /api/admin/reject-payment?token=TOKEN
 * @param {string} token - Approval token from query parameter (verified by middleware, contains transactionId)
 */
const rejectPaymentVerification = async (req, res) => {
  const approvalToken = req.approvalToken; // Set by verifyApprovalToken middleware

  if (!approvalToken || !approvalToken.transactionId) {
    throw new ValidationError('Invalid approval token: missing transaction ID');
  }

  const { transactionId } = approvalToken;
  const reason = req.body?.reason || req.query?.reason || 'Transaction could not be verified in payment records';

  try {
    const manualPaymentService = require('../services/manualPaymentService');
    
    // Reject payment and notify owner
    const result = await manualPaymentService.rejectPayment(transactionId, reason);

    return res.status(200).json({
      success: true,
      message: 'Payment rejected successfully. Owner has been notified.',
      data: result
    });
  } catch (error) {
    console.error('Payment rejection error:', error);
    throw error;
  }
};

module.exports = {
  approveSubscription,
  rejectSubscription,
  getPendingSubscriptions,
  getApprovalStatus,
  approveStoreRegistration,
  rejectStoreRegistration,
  approvePaymentVerification,
  rejectPaymentVerification
};
