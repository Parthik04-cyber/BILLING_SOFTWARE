const { supabase, executeQuery } = require('../config/supabase');
const { NotFoundError } = require('../utils/errors');

let paymentsSchemaCache = null;

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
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
    capturedAt: await canSelectColumn('payments', 'captured_at'),
    createdAt: await canSelectColumn('payments', 'created_at'),
    updatedAt: await canSelectColumn('payments', 'updated_at')
  };

  return paymentsSchemaCache;
};

const getStoreId = (filter = {}) => filter.store || filter.store_id || null;

const toAppPayment = (row = {}) => {
  const method = row.gateway === 'manual_upi' ? 'upi' : (row.gateway || 'cash');
  return {
    _id: row.id,
    id: row.id,
    store: row.store_id || null,
    user: row.user_id || null,
    amount: Number(row.amount || 0),
    method,
    status: row.status || 'pending',
    transactionId: row.razorpay_payment_id || null,
    paymentDate: row.captured_at || null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
    gatewayResponse: row.raw_event || null
  };
};

const toDbPayment = (data = {}, { forUpdate = false } = {}) => {
  const payload = {};

  if (!forUpdate || data.store !== undefined) payload.store_id = data.store || null;
  if (!forUpdate || data.user !== undefined) payload.user_id = data.user || null;
  if (!forUpdate || data.subscriptionId !== undefined) payload.subscription_id = data.subscriptionId || null;
  if (!forUpdate || data.amount !== undefined) payload.amount = Number(data.amount || 0);

  if (!forUpdate || data.status !== undefined) {
    payload.status = data.status || 'pending';
  }

  if (!forUpdate || data.method !== undefined) {
    const normalizedMethod = String(data.method || '').toLowerCase();
    payload.gateway = normalizedMethod === 'upi' ? 'manual_upi' : normalizedMethod || 'cash';
  }

  if (!forUpdate || data.transactionId !== undefined) {
    payload.razorpay_payment_id = data.transactionId || null;
  }

  if (!forUpdate || data.gatewayResponse !== undefined) {
    payload.raw_event = data.gatewayResponse || null;
  }

  if (!forUpdate || data.paymentDate !== undefined) {
    payload.captured_at = data.paymentDate || null;
  }

  return payload;
};

const listPayments = async (filter) => {
  const storeId = getStoreId(filter);
  const schema = await getPaymentsSchemaSupport();

  let query = supabase.from('payments').select('*');
  if (storeId && schema.storeId) {
    query = query.eq('store_id', storeId);
  }
  if (schema.createdAt) {
    query = query.order('created_at', { ascending: false });
  }

  const rows = await executeQuery(() => query);
  return (rows || []).map(toAppPayment);
};

const getPayment = async (filter, id) => {
  const storeId = getStoreId(filter);
  const schema = await getPaymentsSchemaSupport();

  let query = supabase.from('payments').select('*').eq('id', id);
  if (storeId && schema.storeId) {
    query = query.eq('store_id', storeId);
  }

  const row = await executeQuery(() => query.maybeSingle());
  if (!row) {
    throw new NotFoundError('Payment not found');
  }

  return toAppPayment(row);
};

const createPayment = async (data) => {
  const row = await executeQuery(() =>
    supabase
      .from('payments')
      .insert(toDbPayment(data))
      .select('*')
      .single()
  );

  return toAppPayment(row);
};

const updatePayment = async (filter, id, update) => {
  const storeId = getStoreId(filter);
  const schema = await getPaymentsSchemaSupport();

  let query = supabase
    .from('payments')
    .update(toDbPayment(update, { forUpdate: true }))
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (storeId && schema.storeId) {
    query = query.eq('store_id', storeId);
  }

  const row = await executeQuery(() => query);
  if (!row) {
    throw new NotFoundError('Payment not found');
  }

  return toAppPayment(row);
};

const deletePayment = async (filter, id) => {
  const storeId = getStoreId(filter);
  const schema = await getPaymentsSchemaSupport();

  let query = supabase.from('payments').delete().eq('id', id).select('id').maybeSingle();
  if (storeId && schema.storeId) {
    query = query.eq('store_id', storeId);
  }

  const row = await executeQuery(() => query);
  if (!row) {
    throw new NotFoundError('Payment not found');
  }

  return row;
};

const upsertPaymentForInvoice = async ({ storeId, invoiceId, amount, method, paymentDate }) => {
  const payload = toDbPayment({
    store: storeId,
    amount,
    method,
    status: 'paid',
    paymentDate,
    transactionId: invoiceId
  });

  const row = await executeQuery(() =>
    supabase
      .from('payments')
      .upsert(payload, { onConflict: 'razorpay_payment_id' })
      .select('*')
      .single()
  );

  return toAppPayment(row);
};

module.exports = {
  listPayments,
  getPayment,
  createPayment,
  updatePayment,
  deletePayment,
  upsertPaymentForInvoice
};
