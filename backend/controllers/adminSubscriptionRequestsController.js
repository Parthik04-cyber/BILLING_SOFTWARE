const { supabase, executeQuery } = require('../config/supabase');
const { NotFoundError, ValidationError } = require('../utils/errors');
const subscriptionService = require('../services/subscriptionService');
const { sendSubscriptionDecisionEmail } = require('../utils/mailer');

let schemaCache = null;

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
};

const getSchemaSupport = async () => {
  if (schemaCache) {
    return schemaCache;
  }

  schemaCache = {
    subscriptions: {
      id: await canSelectColumn('subscriptions', 'id'),
      storeId: await canSelectColumn('subscriptions', 'store_id'),
      planType: await canSelectColumn('subscriptions', 'plan_type'),
      billingCycle: await canSelectColumn('subscriptions', 'billing_cycle'),
      amount: await canSelectColumn('subscriptions', 'amount'),
      transactionId: await canSelectColumn('subscriptions', 'transaction_id'),
      gatewayResponse: await canSelectColumn('subscriptions', 'gateway_response'),
      paymentStatus: await canSelectColumn('subscriptions', 'payment_status'),
      approvalStatus: await canSelectColumn('subscriptions', 'approval_status'),
      createdAt: await canSelectColumn('subscriptions', 'created_at')
    },
    stores: {
      id: await canSelectColumn('stores', 'id'),
      name: await canSelectColumn('stores', 'name'),
      storeName: await canSelectColumn('stores', 'store_name'),
      ownerId: await canSelectColumn('stores', 'owner_id'),
      ownerEmail: await canSelectColumn('stores', 'owner_email')
    },
    users: {
      id: await canSelectColumn('users', 'id'),
      email: await canSelectColumn('users', 'email'),
      username: await canSelectColumn('users', 'username')
    }
  };

  return schemaCache;
};

const getConfirmation = (subscription) => {
  const confirmation = subscription?.gateway_response?.paymentConfirmation;
  if (!confirmation || typeof confirmation !== 'object') {
    return {};
  }
  return confirmation;
};

const mapRequest = (subscription, store, user) => {
  const confirmation = getConfirmation(subscription);
  const resolvedName = confirmation.name || user?.username || 'store-owner';
  const resolvedEmail = confirmation.email || user?.email || store?.owner_email || 'store-owner@local';

  return {
  id: subscription.id,
  planType: subscription.plan_type || 'unknown',
  billingCycle: subscription.billing_cycle || '-',
  amount: Number(subscription.amount || 0),
  transactionId: subscription.transaction_id || confirmation.transactionId || '-',
  screenshotDataUrl: confirmation.screenshotDataUrl || null,
  screenshotName: confirmation.screenshotName || null,
  paymentStatus: subscription.payment_status || 'pending',
  approvalStatus: subscription.approval_status || 'pending',
  requestDate: subscription.created_at || null,
  user: {
    username: resolvedName,
    email: resolvedEmail
  },
  store: {
    id: store?.id || subscription.store_id || null,
    name: store?.name || store?.store_name || 'Store'
  }
  };
};

const getSubscriptionWithContext = async (subscriptionId) => {
  const schema = await getSchemaSupport();

  const subscriptionCols = ['id'];
  if (schema.subscriptions.storeId) subscriptionCols.push('store_id');
  if (schema.subscriptions.planType) subscriptionCols.push('plan_type');
  if (schema.subscriptions.billingCycle) subscriptionCols.push('billing_cycle');
  if (schema.subscriptions.amount) subscriptionCols.push('amount');
  if (schema.subscriptions.transactionId) subscriptionCols.push('transaction_id');
  if (schema.subscriptions.gatewayResponse) subscriptionCols.push('gateway_response');
  if (schema.subscriptions.paymentStatus) subscriptionCols.push('payment_status');
  if (schema.subscriptions.approvalStatus) subscriptionCols.push('approval_status');
  if (schema.subscriptions.createdAt) subscriptionCols.push('created_at');

  const subscription = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .select(subscriptionCols.join(', '))
      .eq('id', subscriptionId)
      .maybeSingle()
  );

  if (!subscription) {
    throw new NotFoundError('Subscription request not found');
  }

  let store = null;
  if (subscription.store_id && schema.stores.id) {
    const storeCols = ['id'];
    if (schema.stores.name) storeCols.push('name');
    if (schema.stores.storeName) storeCols.push('store_name');
    if (schema.stores.ownerId) storeCols.push('owner_id');
    if (schema.stores.ownerEmail) storeCols.push('owner_email');

    store = await executeQuery(() =>
      supabase
        .from('stores')
        .select(storeCols.join(', '))
        .eq('id', subscription.store_id)
        .maybeSingle()
    );
  }

  let user = null;
  if (store?.owner_id && schema.users.id && (schema.users.email || schema.users.username)) {
    const userCols = ['id'];
    if (schema.users.email) userCols.push('email');
    if (schema.users.username) userCols.push('username');

    user = await executeQuery(() =>
      supabase
        .from('users')
        .select(userCols.join(', '))
        .eq('id', store.owner_id)
        .maybeSingle()
    );
  }

  return { subscription, store, user };
};

const listRequests = async (req, res) => {
  const schema = await getSchemaSupport();
  const statusFilter = (req.query.status || 'pending').toLowerCase();

  const selectCols = ['id'];
  if (schema.subscriptions.storeId) selectCols.push('store_id');
  if (schema.subscriptions.planType) selectCols.push('plan_type');
  if (schema.subscriptions.billingCycle) selectCols.push('billing_cycle');
  if (schema.subscriptions.amount) selectCols.push('amount');
  if (schema.subscriptions.transactionId) selectCols.push('transaction_id');
  if (schema.subscriptions.gatewayResponse) selectCols.push('gateway_response');
  if (schema.subscriptions.paymentStatus) selectCols.push('payment_status');
  if (schema.subscriptions.approvalStatus) selectCols.push('approval_status');
  if (schema.subscriptions.createdAt) selectCols.push('created_at');

  let query = supabase.from('subscriptions').select(selectCols.join(', '));
  if (schema.subscriptions.approvalStatus && statusFilter !== 'all') {
    query = query.eq('approval_status', statusFilter);
  }
  if (schema.subscriptions.createdAt) {
    query = query.order('created_at', { ascending: false });
  }

  const subscriptions = await executeQuery(() => query);

  const storeIds = [...new Set(subscriptions.map((s) => s.store_id).filter(Boolean))];

  const storeMap = {};
  if (storeIds.length > 0 && schema.stores.id) {
    const storeCols = ['id'];
    if (schema.stores.name) storeCols.push('name');
    if (schema.stores.storeName) storeCols.push('store_name');
    if (schema.stores.ownerId) storeCols.push('owner_id');
    if (schema.stores.ownerEmail) storeCols.push('owner_email');

    const stores = await executeQuery(() =>
      supabase
        .from('stores')
        .select(storeCols.join(', '))
        .in('id', storeIds)
    );

    stores.forEach((store) => {
      storeMap[store.id] = store;
    });
  }

  const ownerIds = [...new Set(Object.values(storeMap).map((s) => s.owner_id).filter(Boolean))];
  const userMap = {};

  if (ownerIds.length > 0 && schema.users.id && (schema.users.email || schema.users.username)) {
    const userCols = ['id'];
    if (schema.users.email) userCols.push('email');
    if (schema.users.username) userCols.push('username');

    const users = await executeQuery(() =>
      supabase
        .from('users')
        .select(userCols.join(', '))
        .in('id', ownerIds)
    );

    users.forEach((user) => {
      userMap[user.id] = user;
    });
  }

  const requests = subscriptions.map((subscription) => {
    const store = storeMap[subscription.store_id] || null;
    const user = store?.owner_id ? userMap[store.owner_id] || null : null;
    return mapRequest(subscription, store, user);
  });

  res.json(requests);
};

const markPaid = async (req, res) => {
  const { id } = req.params;
  if (!id) {
    throw new ValidationError('Subscription request ID is required');
  }

  const schema = await getSchemaSupport();
  if (!schema.subscriptions.paymentStatus) {
    throw new ValidationError('payment_status column is not available in subscriptions table');
  }

  const updated = await executeQuery(() =>
    supabase
      .from('subscriptions')
      .update({ payment_status: 'paid' })
      .eq('id', id)
      .select('id, store_id, plan_type, billing_cycle, amount, payment_status, approval_status, created_at')
      .maybeSingle()
  );

  if (!updated) {
    throw new NotFoundError('Subscription request not found');
  }

  res.json({
    message: 'Payment status updated successfully',
    request: mapRequest(updated, null, null)
  });
};

const approveRequest = async (req, res) => {
  const { id } = req.params;
  if (!id) {
    throw new ValidationError('Subscription request ID is required');
  }

  await subscriptionService.approveSubscription(id);

  const afterAction = await getSubscriptionWithContext(id);
  const request = mapRequest(afterAction.subscription, afterAction.store, afterAction.user);

  try {
    if (request.user?.email) {
      await sendSubscriptionDecisionEmail({
        toEmail: request.user.email,
        userName: request.user.username,
        planType: request.planType,
        transactionId: request.transactionId,
        status: 'approved'
      });
    }
  } catch (error) {
    console.error('Failed to send subscription approval email:', error.message);
  }

  res.json({
    message: 'Subscription approved successfully',
    request
  });
};

const rejectRequest = async (req, res) => {
  const { id } = req.params;
  if (!id) {
    throw new ValidationError('Subscription request ID is required');
  }

  const reason = (req.body?.reason || '').trim() || null;
  await subscriptionService.rejectSubscription(id, reason);

  const afterAction = await getSubscriptionWithContext(id);
  const request = mapRequest(afterAction.subscription, afterAction.store, afterAction.user);

  try {
    if (request.user?.email) {
      await sendSubscriptionDecisionEmail({
        toEmail: request.user.email,
        userName: request.user.username,
        planType: request.planType,
        transactionId: request.transactionId,
        status: 'rejected',
        reason
      });
    }
  } catch (error) {
    console.error('Failed to send subscription rejection email:', error.message);
  }

  res.json({
    message: 'Subscription rejected successfully',
    request
  });
};

module.exports = {
  listRequests,
  markPaid,
  approveRequest,
  rejectRequest
};
