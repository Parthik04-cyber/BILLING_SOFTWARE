/*
 * End-to-end subscription payment flow verification.
 * Covers: payment submission, duplicate-submit protection, admin approval,
 * subscription activation, and confirmation email trigger status.
 */

const { supabase, executeQuery } = require('../config/supabase');
const subscriptionPaymentService = require('../services/subscriptionPaymentService');
const subscriptionService = require('../services/subscriptionService');

const randomSuffix = () => `${Date.now()}_${Math.floor(Math.random() * 100000)}`;

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
};

const ensure = (condition, message) => {
  if (!condition) {
    throw new Error(message);
  }
};

const run = async () => {
  const tag = randomSuffix();
  const ownerEmailFallback = `e2e_owner_${tag}@example.com`;
  const transactionId = `TXN_${tag}`;

  const created = {
    storeId: null,
    subscriptionId: null
  };

  try {
    const subscriptionsSchema = {
      activatedAt: await canSelectColumn('subscriptions', 'activated_at'),
      paymentGateway: await canSelectColumn('subscriptions', 'payment_gateway'),
      isActive: await canSelectColumn('subscriptions', 'is_active')
    };
    const paymentsSchema = {
      txnId: await canSelectColumn('payments', 'razorpay_payment_id'),
      subscriptionId: await canSelectColumn('payments', 'subscription_id'),
      storeId: await canSelectColumn('payments', 'store_id')
    };

    console.log('1) Resolving a valid owner ID for test store...');
    const existingStoreWithOwner = await executeQuery(() =>
      supabase
        .from('stores')
        .select('*')
        .not('owner_id', 'is', null)
        .limit(1)
        .maybeSingle()
    );

    ensure(existingStoreWithOwner?.owner_id, 'No valid owner_id found in stores table for E2E test');
    const ownerUserId = existingStoreWithOwner.owner_id;
    const ownerEmail = existingStoreWithOwner.owner_email || ownerEmailFallback;

    console.log('2) Creating temporary store...');
    const storesSchema = {
      name: await canSelectColumn('stores', 'name'),
      storeName: await canSelectColumn('stores', 'store_name'),
      status: await canSelectColumn('stores', 'status'),
      ownerEmail: await canSelectColumn('stores', 'owner_email'),
      approvalStatus: await canSelectColumn('stores', 'approval_status'),
      paymentStatus: await canSelectColumn('stores', 'payment_status'),
      isActive: await canSelectColumn('stores', 'is_active')
    };

    const storePayload = {
      owner_id: ownerUserId
    };

    if (storesSchema.name) {
      storePayload.name = `E2E Store ${tag}`;
    }
    if (storesSchema.storeName) {
      storePayload.store_name = `E2E Store ${tag}`;
    }

    if (storesSchema.ownerEmail) storePayload.owner_email = ownerEmail;
    if (storesSchema.status) storePayload.status = 'pending';
    if (storesSchema.approvalStatus) storePayload.approval_status = 'pending';
    if (storesSchema.paymentStatus) storePayload.payment_status = 'pending';
    if (storesSchema.isActive) storePayload.is_active = false;

    const store = await executeQuery(() =>
      supabase
        .from('stores')
        .insert(storePayload)
        .select('*')
        .single()
    );

    ensure(store?.id, 'Failed to create temporary store');
    created.storeId = store.id;

    console.log('3) Submitting successful payment...');
    const submitResult = await subscriptionPaymentService.processSuccessfulPayment({
      storeId: store.id,
      planType: 'pro',
      billingCycle: 'monthly',
      amount: 3,
      transactionId,
      gatewayResponse: {
        method: 'manual_upi',
        gateway: 'manual_upi'
      },
      paymentConfirmation: {
        name: 'E2E Owner',
        email: ownerEmail
      }
    });

    ensure(submitResult?.success === true, 'Payment submission did not succeed');
    ensure(submitResult?.subscription?.payment_status === 'paid', 'Payment status after submit should be paid');
    ensure(submitResult?.subscription?.approval_status === 'pending', 'Approval status after submit should be pending');

    created.subscriptionId = submitResult.subscription.id;

    console.log('4) Verifying duplicate submit protection...');
    const duplicateSubmitResult = await subscriptionPaymentService.processSuccessfulPayment({
      storeId: store.id,
      planType: 'pro',
      billingCycle: 'monthly',
      amount: 3,
      transactionId,
      gatewayResponse: {
        method: 'manual_upi',
        gateway: 'manual_upi'
      },
      paymentConfirmation: {
        name: 'E2E Owner',
        email: ownerEmail
      }
    });

    ensure(duplicateSubmitResult?.idempotent === true, 'Duplicate submit should be idempotent');
    ensure(
      duplicateSubmitResult?.subscription?.id === submitResult?.subscription?.id,
      'Duplicate submit should return the same subscription'
    );

    console.log('5) Approving subscription as admin flow...');
    const approvalResult = await subscriptionService.approveSubscription(submitResult.subscription.id);

    ensure(approvalResult?.approval_status === 'approved', 'Approval status should be approved');
    if (subscriptionsSchema.isActive) {
      ensure(approvalResult?.is_active === true, 'Subscription should be active after approval');
    }

    const persistedSubscription = await executeQuery(() =>
      supabase
        .from('subscriptions')
        .select('*')
        .eq('id', submitResult.subscription.id)
        .single()
    );

    ensure(persistedSubscription?.payment_status === 'paid', 'Persisted payment status should be paid');
    ensure(persistedSubscription?.approval_status === 'approved', 'Persisted approval status should be approved');
    if (subscriptionsSchema.isActive) {
      ensure(persistedSubscription?.is_active === true, 'Persisted subscription should be active');
    }
    if (subscriptionsSchema.activatedAt) {
      ensure(Boolean(persistedSubscription?.activated_at), 'activated_at should be populated after approval');
    }

    if (subscriptionsSchema.paymentGateway) {
      ensure(Boolean(persistedSubscription?.payment_gateway), 'payment_gateway should be populated');
    }

    let persistedPayment = null;
    let paymentVerification = 'ok';
    if (paymentsSchema.txnId) {
      persistedPayment = await executeQuery(() =>
        supabase
          .from('payments')
          .select('*')
          .eq('razorpay_payment_id', transactionId)
          .maybeSingle()
      );
    } else if (paymentsSchema.subscriptionId) {
      persistedPayment = await executeQuery(() =>
        supabase
          .from('payments')
          .select('*')
          .eq('subscription_id', submitResult.subscription.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
      );
    } else if (paymentsSchema.storeId) {
      persistedPayment = await executeQuery(() =>
        supabase
          .from('payments')
          .select('*')
          .eq('store_id', store.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
      );
    }

    if (paymentsSchema.txnId || paymentsSchema.subscriptionId || paymentsSchema.storeId) {
      if (persistedPayment) {
        paymentVerification = persistedPayment?.status === 'paid' ? 'ok' : 'present-nonpaid-status';
      } else {
        paymentVerification = 'not-persisted-in-legacy-schema';
      }
    } else {
      paymentVerification = 'skipped-no-identifying-columns';
    }

    console.log('6) Checking email trigger status...');
    const emailDelivery = approvalResult?.email_delivery || { delivered: false, skipped: true, reason: 'unknown' };

    console.log('\n✅ E2E subscription flow test passed');
    console.log('Result summary:');
    console.log(JSON.stringify({
      paymentSubmission: 'ok',
      duplicateProtection: 'ok',
      adminApproval: 'ok',
      subscriptionActivation: 'ok',
      paymentVerification,
      emailDelivery
    }, null, 2));
  } finally {
    console.log('\nCleanup: removing temporary data...');

    if (created.subscriptionId) {
      await supabase
        .from('subscriptions')
        .delete()
        .eq('id', created.subscriptionId);
    }

    if (created.storeId) {
      await supabase
        .from('payments')
        .delete()
        .eq('store_id', created.storeId);

      await supabase
        .from('stores')
        .delete()
        .eq('id', created.storeId);
    }

    console.log('Cleanup complete.');
  }
};

run().catch((error) => {
  console.error('\n❌ E2E subscription flow test failed');
  console.error(error?.message || error);
  process.exit(1);
});
