const jwt = require("jsonwebtoken");
const { supabase, executeQuery } = require("../config/supabase");
const userService = require("../services/userService");
const subscriptionService = require("../services/subscriptionService");
const { generateStoreApprovalLink } = require('../utils/approvalToken');
const { sendStoreRegistrationApprovalEmail, sendPasswordResetOTP } = require('../utils/mailer');
const { resolvePublicApiBaseUrl } = require('../utils/publicApiBaseUrl');
const {
  validateRegister,
  validateLogin,
  validateSwitchStore,
} = require("../validators/authValidator");
const { ValidationError, AuthError, AppError } = require("../utils/errors");

const isDuplicateEmailTestingEnabled = () => String(process.env.ALLOW_DUPLICATE_EMAIL_REGISTRATION || '').toLowerCase() === 'true';

const signToken = (user, storeId) => {
  const payload = { userId: user.id, role: user.role || "store" };
  if (user.role !== "admin") {
    payload.storeId = storeId || null;
  }
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "7d" });
};
const ALLOWED_PLANS = ["free", "medium", "pro"];
let schemaSupportCache = null;

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
};

const getSchemaSupport = async () => {
  if (schemaSupportCache) {
    return schemaSupportCache;
  }

  schemaSupportCache = {
    stores: {
      name: await canSelectColumn('stores', 'name'),
      storeName: await canSelectColumn('stores', 'store_name'),
      status: await canSelectColumn('stores', 'status'),
      approvalStatus: await canSelectColumn('stores', 'approval_status'),
      isActive: await canSelectColumn('stores', 'is_active')
    },
    subscriptions: {
      trialStartTime: await canSelectColumn('subscriptions', 'trial_start_time'),
      trialEndTime: await canSelectColumn('subscriptions', 'trial_end_time'),
      isActive: await canSelectColumn('subscriptions', 'is_active'),
      paymentStatus: await canSelectColumn('subscriptions', 'payment_status'),
      approvalStatus: await canSelectColumn('subscriptions', 'approval_status'),
      subscriptionEndDate: await canSelectColumn('subscriptions', 'subscription_end_date')
    }
  };

  return schemaSupportCache;
};

const getUserRole = (user) => {
  return user?.role || "store";
};

const getStoreApprovalState = (store, schemaSupport) => {
  if (!store) return null;
  if (schemaSupport?.stores?.approvalStatus) {
    return store.approval_status || null;
  }
  if (schemaSupport?.stores?.status) {
    return store.status || null;
  }
  return store.approval_status || store.status || null;
};

const evaluateStoreLoginAccess = async (store, schemaSupport) => {
  const approvalState = getStoreApprovalState(store, schemaSupport);
  const normalizedApprovalState = String(approvalState || '').toLowerCase();

  if (approvalState && normalizedApprovalState !== 'approved' && normalizedApprovalState !== 'active') {
    return {
      canLogin: false,
      status: approvalState,
      message: `Login blocked: store is ${approvalState}. Please wait for admin approval.`
    };
  }

  const subscription = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .select('*')
      .eq('store_id', store.id)
      .maybeSingle()
  );

  if (!subscription) {
    return {
      canLogin: true,
      status: 'no_subscription',
      message: 'Login allowed: subscription selection required before dashboard access.',
      subscription: null
    };
  }

  if (subscription.approval_status === 'pending') {
    return {
      canLogin: true,
      status: 'awaiting_approval',
      message: 'Login allowed: your subscription payment is pending admin approval.',
      subscription
    };
  }

  if (subscription.approval_status === 'rejected') {
    return {
      canLogin: true,
      status: 'rejected',
      message: 'Login allowed: your subscription request was rejected. Please choose a plan again.',
      subscription
    };
  }

  if (subscription.payment_status && subscription.payment_status !== 'paid') {
    return {
      canLogin: true,
      status: subscription.payment_status,
      message: 'Login allowed: payment is not completed for this subscription.',
      subscription
    };
  }

  if (!subscription.is_active) {
    return {
      canLogin: true,
      status: 'inactive',
      message: 'Login allowed: subscription is not active.',
      subscription
    };
  }

  const now = Date.now();
  if (subscription.plan_type === 'free' && subscription.trial_end_time) {
    const trialEnd = new Date(subscription.trial_end_time).getTime();
    if (Number.isFinite(trialEnd) && trialEnd <= now) {
      return {
        canLogin: true,
        status: 'expired',
        message: 'Login allowed: your free trial has expired.',
        subscription
      };
    }
  }

  if (subscription.plan_type !== 'free' && subscription.subscription_end_date) {
    const subscriptionEnd = new Date(subscription.subscription_end_date).getTime();
    if (Number.isFinite(subscriptionEnd) && subscriptionEnd <= now) {
      return {
        canLogin: true,
        status: 'expired',
        message: 'Login allowed: your subscription has expired.',
        subscription
      };
    }
  }

  return {
    canLogin: true,
    status: 'active',
    message: 'Subscription active',
    subscription
  };
};

const serializeSubscription = (subscription) => {
  if (!subscription) return null;

  const planType = subscription.plan_type;
  const startDate =
    planType === "free"
      ? subscription.trial_start_time
      : subscription.subscription_start_date;
  const endDate =
    planType === "free"
      ? subscription.trial_end_time
      : subscription.subscription_end_date;

  let status = 'inactive';
  if (endDate && new Date(endDate) <= new Date()) {
    status = "expired";
  } else if (subscription.approval_status === 'rejected') {
    status = 'rejected';
  } else if (subscription.approval_status === 'pending') {
    status = 'awaiting_approval';
  } else if (subscription.payment_status === 'failed') {
    status = 'payment_failed';
  } else if (subscription.payment_status === 'pending') {
    status = 'payment_pending';
  } else if (subscription.is_active) {
    status = 'active';
  }

  return {
    id: subscription.id,
    planType,
    billingCycle: subscription.billing_cycle,
    startDate,
    endDate,
    status,
    paymentStatus: subscription.payment_status,
    approvalStatus: subscription.approval_status,
  };
};

const register = async (req, res) => {
  try {
    console.info("Register request received", {
      email: req.body?.email,
      username: req.body?.username,
      storeName: req.body?.storeName,
      planSelectionDeferred: true
    });

    const { username, email, password, storeName } = validateRegister(req.body);

    if (password.length < 8) {
      throw new ValidationError("Password must be at least 8 characters long");
    }

    // 1. Create user in Supabase Auth + profile with username.
    let user;
    try {
      user = await userService.createUser(email, password, 'store', { username });
    } catch (error) {
      if (error?.code === 'PROFILE_AUTH_OUT_OF_SYNC') {
        throw new AppError(error.message, 409, error.code, error.details);
      }

      const duplicateUser = error?.status === 409 || /already\s+exists|already\s+registered/i.test(error?.message || '');
      if (!duplicateUser) {
        throw error;
      }

      if (!isDuplicateEmailTestingEnabled()) {
        throw new ValidationError('Email already exists. Please login with this email.');
      }

      // Testing mode: allow re-registration with an existing email by reusing the
      // existing auth account (password must match).
      user = await userService.authenticateUser(email, password);
      if (getUserRole(user) !== 'store') {
        throw new ValidationError('This email is not registered as a store account.');
      }
    }

    if (!user?.id) {
      throw new AppError('User lookup failed before store registration', 500);
    }

    const profile = await userService.findUserById(user.id);
    if (!profile) {
      throw new AppError('User profile was not created. Store registration aborted.', 500);
    }

    const schemaSupport = await getSchemaSupport();
    const resolvedStoreName = storeName || `${username || email.split('@')[0]}'s Store`;

    const storePayload = {
      owner_id: profile.id
    };

    if (schemaSupport.stores.name) {
      storePayload.name = resolvedStoreName;
    } else if (schemaSupport.stores.storeName) {
      storePayload.store_name = resolvedStoreName;
    }

    if (schemaSupport.stores.status) {
      storePayload.status = 'pending';
    }

    if (schemaSupport.stores.approvalStatus) {
      storePayload.approval_status = 'pending';
    }

    if (schemaSupport.stores.isActive) {
      storePayload.is_active = false;
    }

    // 2. Create store in Supabase
    const store = await executeQuery(() =>
      supabase.from('stores').insert({
        ...storePayload
      }).select().single()
    );

    // Notify admin for one-click approval/rejection from email.
    try {
      const baseUrl = resolvePublicApiBaseUrl({ request: req, requirePublic: true });
      const links = {
        approve: generateStoreApprovalLink(store.id, 'approve', baseUrl),
        reject: generateStoreApprovalLink(store.id, 'reject', baseUrl)
      };

      await sendStoreRegistrationApprovalEmail(
        store,
        { email: user.email, username },
        links
      );
    } catch (error) {
      console.error('Failed to send store registration approval email:', error.message);
      // Do not fail registration when email delivery fails.
    }

    const role = getUserRole(user);
    const token = signToken({ id: user.id, role }, store.id);

    res.status(201).json({
      token,
      user: {
        id: user.id,
        username: username || null,
        email: user.email,
        role,
      },
      storeId: store.id,
      storeName: store.name || store.store_name || resolvedStoreName,
      store: {
        id: store.id,
        name: store.name || store.store_name || resolvedStoreName,
        status: store.status || store.approval_status || null
      },
      subscription: null,
      needsPayment: false,
      requiresSubscriptionSelection: true
    });
  } catch (error) {
    if (error instanceof ValidationError || error instanceof AppError) {
      throw error;
    }

    console.error('Unhandled register error:', error);
    throw new AppError('Registration failed due to an unexpected server error. Please try again.', 500, 'REGISTER_FAILED');
  }
};

const activateFreeTrial = async (req, res) => {
  const storeId = req.user?.storeId;

  if (req.user?.role === 'admin') {
    throw new ValidationError('Admin accounts do not require subscriptions');
  }

  if (!storeId) {
    throw new ValidationError('Store ID is required to activate free trial');
  }

  const existingSubscription = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .select('*')
      .eq('store_id', storeId)
      .maybeSingle()
  );

  if (existingSubscription) {
    throw new ValidationError('A subscription already exists for this store.');
  }

  const subscription = await subscriptionService.createFreeTrialSubscription(storeId);

  return res.status(201).json({
    success: true,
    message: 'Free trial activated successfully.',
    subscription: serializeSubscription(subscription)
  });
};

const login = async (req, res) => {
  if (String(process.env.AUTH_DEBUG || '').toLowerCase() === 'true') {
    console.info('Login payload received', {
      hasEmail: Boolean(req.body?.email),
      email: String(req.body?.email || '').trim().toLowerCase(),
      hasPassword: Boolean(req.body?.password),
      passwordLength: String(req.body?.password || '').length,
      hasStoreId: Boolean(req.body?.storeId)
    });
  }

  const { email, password, storeId: selectedStoreId } = validateLogin(req.body);

  const user = await userService.authenticateUser(email, password);
  const role = getUserRole(user);

  // Admin users do not require store context.
  if (role === 'admin') {
    const token = signToken({ id: user.id, role }, null);
    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username || null,
        email: user.email,
        role,
      },
      storeId: null,
      storeName: null,
      subscription: null,
    });
  }

  const schemaSupport = await getSchemaSupport();
  const stores = await executeQuery(() =>
    supabase
      .from('stores')
      .select('*')
      .eq('owner_id', user.id)
  );

  if (!stores?.length) {
    return res.status(409).json({
      requiresStore: true,
      message: 'No store found for this account. Please register your store first.'
    });
  }

  const storeAccess = await Promise.all(
    stores.map(async (store) => ({
      store,
      access: await evaluateStoreLoginAccess(store, schemaSupport)
    }))
  );

  const serializedStores = storeAccess.map(({ store, access }) => ({
    id: store.id,
    name: (schemaSupport.stores.name ? store.name : store.store_name) || 'Store',
    status: access.status || (schemaSupport.stores.status ? store.status : store.approval_status) || 'unknown',
    canLogin: Boolean(access.canLogin)
  }));

  let activeStore = null;
  let activeStoreAccess = null;

  if (selectedStoreId) {
    const selected = storeAccess.find(({ store }) => store.id === selectedStoreId) || null;
    activeStore = selected?.store || null;
    activeStoreAccess = selected?.access || null;

    if (!activeStore) {
      throw new ValidationError('Selected store is invalid for this account');
    }

    if (!activeStoreAccess?.canLogin) {
      return res.status(403).json({
        message: activeStoreAccess?.message || 'Login blocked for selected store.',
        status: activeStoreAccess?.status || 'blocked',
        stores: serializedStores
      });
    }
  } else if (stores.length === 1) {
    activeStore = storeAccess[0]?.store || stores[0];
    activeStoreAccess = storeAccess[0]?.access || null;

    if (!activeStoreAccess?.canLogin) {
      return res.status(403).json({
        message: activeStoreAccess?.message || 'Login blocked for this store.',
        status: activeStoreAccess?.status || 'blocked'
      });
    }
  } else {
    const loginEligibleStores = serializedStores.filter((store) => store.canLogin);

    if (!loginEligibleStores.length) {
      return res.status(403).json({
        message: 'Login blocked: no store under this email has an active approved subscription.',
        stores: serializedStores
      });
    }

    return res.status(300).json({
      message: 'Multiple stores found. Select an active store to continue.',
      stores: loginEligibleStores
    });
  }

  const token = signToken({ id: user.id, role }, activeStore.id);
  const subscription = activeStoreAccess?.subscription || null;

  return res.json({
    token,
    user: {
      id: user.id,
      username: user.username || null,
      email: user.email,
      role,
    },
    storeId: activeStore.id,
    storeName: (schemaSupport.stores.name ? activeStore.name : activeStore.store_name) || null,
    stores: serializedStores,
    subscription: serializeSubscription(subscription),
  });
};

const switchStore = async (req, res) => {
  const { storeId } = validateSwitchStore(req.body);

  // Get store to verify ownership
  const store = await executeQuery(() =>
    supabase.from('stores').select('*').eq('id', storeId).single()
  );

  if (!store) {
    throw new ValidationError('Store not found');
  }

  // Get user's stores to check permissions
  const userStores = await executeQuery(() =>
    supabase.from('stores').select('*').eq('owner_id', req.user.userId)
  );

  if (!userStores.some(s => s.id === storeId)) {
    throw new AuthError('You do not have access to this store');
  }

  const role = getUserRole(req.user);
  const token = signToken({ id: req.user.userId, role }, storeId);

  res.json({
    token,
    storeId,
    storeName: store.name || store.store_name || null,
  });
};

/**
 * Complete subscription payment after registration
 * For users who registered with paid plans
 */
const completeSubscriptionPayment = async (req, res) => {
  let {
    storeId,
    planType,
    planId,
    userId,
    billingCycle,
    amount,
    paymentStatus,
    transactionId,
    paymentConfirmation
  } = req.body;

  // Backward-compatible aliases used by some frontend clients.
  planType = planType || planId;
  userId = userId || req.user?.id;

  // Get storeId from auth token if not provided in body (backward compatibility)
  if (!storeId && req.user?.storeId) {
    storeId = req.user.storeId;
  }

  // Validate inputs
  if (!storeId || !planType || !billingCycle || !userId) {
    throw new ValidationError('Missing required fields', {
      expected: ['storeId', 'planType|planId', 'billingCycle', 'userId'],
      received: {
        storeId: Boolean(storeId),
        planType: Boolean(planType),
        billingCycle: Boolean(billingCycle),
        userId: Boolean(userId)
      }
    });
  }

  if (!ALLOWED_PLANS.includes(planType)) {
    throw new ValidationError(`Invalid plan type. Must be one of: ${ALLOWED_PLANS.join(', ')}`);
  }

  if (!['monthly', 'yearly'].includes(billingCycle)) {
    throw new ValidationError('Invalid billing cycle. Must be "monthly" or "yearly"');
  }

  const normalizedAmount = Number(amount);
  if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
    throw new ValidationError('Invalid amount. Amount must be a positive number', {
      receivedAmount: amount
    });
  }

  if (!transactionId || !String(transactionId).trim()) {
    throw new ValidationError('UTR is required');
  }

  const normalizedConfirmation = {
    name: String(paymentConfirmation?.name || '').trim(),
    email: String(paymentConfirmation?.email || '').trim().toLowerCase(),
    screenshotDataUrl: paymentConfirmation?.screenshotDataUrl || null,
    screenshotName: paymentConfirmation?.screenshotName || null,
    screenshotMimeType: paymentConfirmation?.screenshotMimeType || null
  };

  // Process payment based on status
  const subscriptionPaymentService = require('../services/subscriptionPaymentService');
  
  if (paymentStatus === 'success') {
    try {
      // Let the service handle subscription creation/update and email notifications
      const result = await subscriptionPaymentService.processSuccessfulPayment({
        storeId,
        planType,
        billingCycle,
        amount: normalizedAmount,
        transactionId,
        gatewayResponse: {},
        paymentConfirmation: normalizedConfirmation,
        request: req
      });

      res.json({
        success: true,
        message: 'Payment submitted successfully. Your account is pending admin approval.',
        subscription: serializeSubscription(result.subscription),
        store: result.store
      });
    } catch (error) {
      console.error('Error processing payment:', error);
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new ValidationError('Failed to process payment', {
        reason: error.message,
        payloadSummary: {
          storeId,
          planType,
          billingCycle,
          amount: normalizedAmount,
          transactionId: Boolean(transactionId),
          paymentStatus
        }
      });
    }
  } else {
    // Handle failed payment
    res.json({
      success: false,
      message: 'Payment failed. Please try again.',
      subscription: null
    });
  }
};

/**
 * Change user password
 * Requires authentication
 */
const changePassword = async (req, res) => {
  const { newPassword } = req.body;

  if (!newPassword) {
    throw new ValidationError('New password is required');
  }

  if (newPassword.length < 8) {
    throw new ValidationError('Password must be at least 8 characters long');
  }

  await userService.updatePassword(req.user.userId, newPassword);

  res.json({
    message: 'Password updated successfully'
  });
};

/**
 * Request password reset with OTP
 * Generates a 6-digit OTP and sends it to the email
 */
const forgotPassword = async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new ValidationError('Email is required');
  }

  try {
    // Generate and store OTP
    const { storeOTP } = require('../utils/otpStore');
    const otp = storeOTP(email);

    // Send OTP via email with strict 10-second timeout
    try {
      await Promise.race([
        sendPasswordResetOTP(email, otp),
        new Promise((_, reject) => {
          setTimeout(() => reject(new Error('OTP email send timeout after 10 seconds')), 10000);
        })
      ]);
      console.log(`✅ Password reset OTP sent to ${email}`);
    } catch (emailError) {
      const { consumeOTP } = require('../utils/otpStore');
      consumeOTP(email);
      throw new AppError('Unable to send OTP email within 10 seconds. Please verify SMTP_USER/SMTP_PASS and try again.', 503);
    }

    res.json({
      message: 'A password reset code has been sent to your email. Please check your inbox and spam folder.',
      email: email
    });
  } catch (error) {
    if (error instanceof ValidationError || error instanceof AppError) {
      throw error;
    }
    throw new AppError('Password reset request failed: ' + error.message, 400);
  }
};

/**
 * Verify OTP for password reset
 * Verifies the 6-digit OTP code
 */
const verifyOTP = async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    throw new ValidationError('Email and OTP are required');
  }

  if (!/^\d{6}$/.test(otp)) {
    throw new ValidationError('OTP must be a 6-digit code');
  }

  try {
    const { verifyOTP: verifyOTPCode } = require('../utils/otpStore');
    
    // Verify the OTP
    const isValid = verifyOTPCode(email, otp);

    if (isValid) {
      res.json({
        message: 'OTP verified successfully. You can now reset your password.',
        verified: true
      });
    }
  } catch (error) {
    console.error('OTP verification error:', error.message);
    throw new ValidationError(error.message || 'OTP verification failed');
  }
};

/**
 * Reset password using verified OTP
 * Updates password after OTP confirmation
 */
const resetPasswordWithOTP = async (req, res) => {
  const { email, otp, newPassword } = req.body;

  if (!email || !otp || !newPassword) {
    throw new ValidationError('Email, OTP, and new password are required');
  }

  if (newPassword.length < 8) {
    throw new ValidationError('Password must be at least 8 characters long');
  }

  try {
    // Require OTP to be verified first, then allow reset with the same code.
    const { validateVerifiedOTP, consumeOTP } = require('../utils/otpStore');
    validateVerifiedOTP(email, otp);

    // Find user in Supabase Auth
    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();
    
    if (listError || !users) {
      throw new AppError('Unable to verify email at this time', 500);
    }

    const user = users.find(u => u.email?.toLowerCase() === email.toLowerCase());

    if (!user) {
      throw new ValidationError('User not found');
    }

    // Update password in Supabase Auth
    const { error: updateError } = await supabase.auth.admin.updateUserById(
      user.id,
      { password: newPassword }
    );

    if (updateError) {
      console.error('Password update error:', updateError);
      throw new AuthError('Failed to update password: ' + updateError.message);
    }

    // Mark OTP as consumed
    consumeOTP(email);

    res.json({
      message: 'Password has been reset successfully. You can now login with your new password.'
    });
  } catch (error) {
    if (error instanceof ValidationError || error instanceof AuthError || error instanceof AppError) {
      throw error;
    }
    throw new AppError('Password reset failed: ' + error.message, 400);
  }
};

/**
 * Get OTP status (for frontend to show countdown)
 */
const getOTPStatus = async (req, res) => {
  const { email } = req.query;

  if (!email) {
    throw new ValidationError('Email is required');
  }

  try {
    const { hasValidOTP, getOTPRemainingTime } = require('../utils/otpStore');
    
    const isValid = hasValidOTP(email);
    const remainingSeconds = getOTPRemainingTime(email);

    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;

    res.json({
      valid: isValid,
      remainingSeconds,
      remainingTime: isValid ? `${minutes}:${seconds.toString().padStart(2, '0')}` : null
    });
  } catch (error) {
    throw new AppError('Failed to get OTP status: ' + error.message, 400);
  }
};

/**
 * (Deprecated) Old reset password endpoint - keeping for backwards compatibility
 */
const resetPassword = async (req, res) => {
  const { token, newPassword } = req.body;

  if (!token || !newPassword) {
    throw new ValidationError('Token and new password are required (deprecated - use OTP flow instead)');
  }

  res.json({
    error: 'This endpoint is deprecated. Please use the OTP flow instead: /forgot-password → /verify-otp → /reset-password-with-otp'
  });
};

module.exports = {
  register,
  login,
  activateFreeTrial,
  switchStore,
  completeSubscriptionPayment,
  changePassword,
  forgotPassword,
  verifyOTP,
  resetPasswordWithOTP,
  getOTPStatus,
  resetPassword
};
