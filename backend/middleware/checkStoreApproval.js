/**
 * Check Store Approval Middleware
 * Prevents non-approved stores from accessing the dashboard
 * All new stores require admin approval before dashboard access
 */

const { supabase, executeQuery } = require('../config/supabase');
const { ForbiddenError } = require('../utils/errors');

const checkStoreApproval = async (req, res, next) => {
  try {
    // Skip for admin users
    if (req.user?.role === 'admin') {
      return next();
    }

    // Skip for auth routes
    if (req.path.includes('/api/auth')) {
      return next();
    }

    const storeId = req.user?.storeId;
    if (!storeId) {
      return next();
    }

    // Get store and subscription details
    const store = await executeQuery(() =>
      supabase
        .from('stores')
        .select('*, subscriptions(*)')
        .eq('id', storeId)
        .single()
    );

    if (!store) {
      return next();
    }

    const storeApprovalState = store.approval_status || store.status;
    if (storeApprovalState && storeApprovalState !== 'approved') {
      return next(new ForbiddenError(
        `Your store registration is ${storeApprovalState}. Please wait for admin review to access the dashboard.`
      ));
    }

    // Get subscription for this store
    const subscription = await executeQuery(() =>
      supabase
        .from('subscriptions')
        .select('*')
        .eq('store_id', storeId)
        .maybeSingle()
    );

    // Free trial subscriptions are auto-approved
    if (subscription && subscription.plan_type === 'free') {
      // Free trial is always active
      return next();
    }

    // For paid plans, check approval status
    if (subscription && subscription.plan_type !== 'free') {
      if (subscription.approval_status !== 'approved') {
        return next(new ForbiddenError(
          `Your store subscription is pending approval. Status: ${subscription.approval_status}. Please wait for admin approval to access the dashboard.`
        ));
      }

      if (!subscription.is_active) {
        return next(new ForbiddenError(
          'Your store subscription is not active. Please contact admin support.'
        ));
      }

      // Check subscription expiry
      if (subscription.subscription_end_date) {
        const endDate = new Date(subscription.subscription_end_date);
        if (endDate < new Date()) {
          return next(new ForbiddenError(
            'Your subscription has expired. Please renew your subscription to continue.'
          ));
        }
      }
    }

    return next();
  } catch (error) {
    console.error('checkStoreApproval middleware error:', error.message);
    // Don't block access on middleware error - log and continue
    return next();
  }
};

module.exports = checkStoreApproval;
