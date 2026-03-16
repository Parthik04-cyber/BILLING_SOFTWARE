const { supabase, executeQuery } = require('../config/supabase');
const { NotFoundError } = require('../utils/errors');

const toAppCustomer = (row = {}) => ({
  _id: row.id,
  id: row.id,
  store: row.store_id,
  name: row.name || '',
  email: row.email || '',
  phone: row.phone || '',
  customerType: row.customer_type || 'regular',
  creditLimit: Number(row.credit_limit || 0),
  gstType: row.gst_type || 'unregistered',
  gstNumber: row.gst_number || '',
  address: row.address || {},
  createdAt: row.created_at || null,
  updatedAt: row.updated_at || null
});

const toDbCustomer = (data = {}, { forUpdate = false } = {}) => {
  const payload = {};

  if (!forUpdate || data.store !== undefined) payload.store_id = data.store;
  if (!forUpdate || data.name !== undefined) payload.name = data.name;
  if (!forUpdate || data.email !== undefined) payload.email = data.email || null;
  if (!forUpdate || data.phone !== undefined) payload.phone = data.phone || null;
  if (!forUpdate || data.customerType !== undefined) payload.customer_type = data.customerType || 'regular';
  if (!forUpdate || data.creditLimit !== undefined) payload.credit_limit = Number(data.creditLimit || 0);
  if (!forUpdate || data.gstType !== undefined) payload.gst_type = data.gstType || 'unregistered';
  if (!forUpdate || data.gstNumber !== undefined) payload.gst_number = data.gstNumber || null;
  if (!forUpdate || data.address !== undefined) payload.address = data.address || {};

  return payload;
};

const getStoreId = (filter = {}) => filter.store || filter.store_id || null;

const listCustomers = async (filter) => {
  const storeId = getStoreId(filter);
  let query = supabase.from('customers').select('*').order('created_at', { ascending: false });
  if (storeId) {
    query = query.eq('store_id', storeId);
  }
  const rows = await executeQuery(() => query);
  return (rows || []).map(toAppCustomer);
};

const getCustomer = async (filter, id) => {
  const storeId = getStoreId(filter);
  let query = supabase.from('customers').select('*').eq('id', id);
  if (storeId) {
    query = query.eq('store_id', storeId);
  }
  const row = await executeQuery(() => query.maybeSingle());
  if (!row) {
    throw new NotFoundError('Customer not found');
  }
  return toAppCustomer(row);
};

const createCustomer = async (data) => {
  const row = await executeQuery(() =>
    supabase
      .from('customers')
      .insert(toDbCustomer(data))
      .select('*')
      .single()
  );
  return toAppCustomer(row);
};

const updateCustomer = async (filter, id, update) => {
  const storeId = getStoreId(filter);
  let query = supabase
    .from('customers')
    .update(toDbCustomer(update, { forUpdate: true }))
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (storeId) {
    query = query.eq('store_id', storeId);
  }

  const row = await executeQuery(() => query);
  if (!row) {
    throw new NotFoundError('Customer not found');
  }
  return toAppCustomer(row);
};

const deleteCustomer = async (filter, id) => {
  const storeId = getStoreId(filter);
  let query = supabase.from('customers').delete().eq('id', id).select('id').maybeSingle();
  if (storeId) {
    query = query.eq('store_id', storeId);
  }
  const row = await executeQuery(() => query);
  if (!row) {
    throw new NotFoundError('Customer not found');
  }
  return row;
};

module.exports = {
  listCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  deleteCustomer
};
