const { supabase, executeQuery } = require('../config/supabase');
const { NotFoundError } = require('../utils/errors');

let storeSchemaCache = null;

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
};

const getStoreSchemaSupport = async () => {
  if (storeSchemaCache) {
    return storeSchemaCache;
  }

  storeSchemaCache = {
    name: await canSelectColumn('stores', 'name'),
    storeName: await canSelectColumn('stores', 'store_name'),
    ownerId: await canSelectColumn('stores', 'owner_id'),
    owner: await canSelectColumn('stores', 'owner'),
    status: await canSelectColumn('stores', 'status'),
    approvalStatus: await canSelectColumn('stores', 'approval_status'),
    isActive: await canSelectColumn('stores', 'is_active'),
    createdAt: await canSelectColumn('stores', 'created_at'),
    updatedAt: await canSelectColumn('stores', 'updated_at')
  };

  return storeSchemaCache;
};

const toAppStore = (row = {}, schema = {}) => {
  const status = row.status
    || row.approval_status
    || (row.is_active === true ? 'active' : row.is_active === false ? 'inactive' : 'active');

  return {
    _id: row.id,
    id: row.id,
    name: row.name || row.store_name || 'Unnamed Store',
    owner: row.owner_id || row.owner || null,
    status,
    createdAt: schema.createdAt ? row.created_at || null : null,
    updatedAt: schema.updatedAt ? row.updated_at || null : null
  };
};

const listStores = async ({ ownerId, isAdmin }) => {
  const schema = await getStoreSchemaSupport();
  const columns = ['id'];

  if (schema.name) columns.push('name');
  if (schema.storeName) columns.push('store_name');
  if (schema.ownerId) columns.push('owner_id');
  if (schema.owner) columns.push('owner');
  if (schema.status) columns.push('status');
  if (schema.approvalStatus) columns.push('approval_status');
  if (schema.isActive) columns.push('is_active');
  if (schema.createdAt) columns.push('created_at');
  if (schema.updatedAt) columns.push('updated_at');

  let query = supabase.from('stores').select(columns.join(', '));

  if (!isAdmin) {
    if (schema.ownerId) {
      query = query.eq('owner_id', ownerId);
    } else if (schema.owner) {
      query = query.eq('owner', ownerId);
    }
  }

  if (schema.createdAt) {
    query = query.order('created_at', { ascending: false });
  }

  const rows = await executeQuery(() => query);
  return (rows || []).map((row) => toAppStore(row, schema));
};

const getStoreById = async (storeId) => {
  const schema = await getStoreSchemaSupport();
  const columns = ['id'];

  if (schema.name) columns.push('name');
  if (schema.storeName) columns.push('store_name');
  if (schema.ownerId) columns.push('owner_id');
  if (schema.owner) columns.push('owner');
  if (schema.status) columns.push('status');
  if (schema.approvalStatus) columns.push('approval_status');
  if (schema.isActive) columns.push('is_active');
  if (schema.createdAt) columns.push('created_at');
  if (schema.updatedAt) columns.push('updated_at');

  const row = await executeQuery(() =>
    supabase
      .from('stores')
      .select(columns.join(', '))
      .eq('id', storeId)
      .maybeSingle()
  );

  if (!row) {
    throw new NotFoundError('Store not found');
  }

  return toAppStore(row, schema);
};

const createStore = async ({ name, ownerId, status }) => {
  const schema = await getStoreSchemaSupport();
  const payload = {};

  if (schema.name) {
    payload.name = name;
  } else if (schema.storeName) {
    payload.store_name = name;
  }

  if (schema.ownerId) {
    payload.owner_id = ownerId;
  } else if (schema.owner) {
    payload.owner = ownerId;
  }

  if (schema.status && status) {
    payload.status = status;
  }

  const row = await executeQuery(() =>
    supabase
      .from('stores')
      .insert(payload)
      .select('*')
      .single()
  );

  return toAppStore(row, schema);
};

const updateStore = async (storeId, update) => {
  const schema = await getStoreSchemaSupport();
  const payload = {};

  if (update.name !== undefined) {
    if (schema.name) payload.name = update.name;
    if (schema.storeName) payload.store_name = update.name;
  }

  if (update.status !== undefined && schema.status) {
    payload.status = update.status;
  }

  const row = await executeQuery(() =>
    supabase
      .from('stores')
      .update(payload)
      .eq('id', storeId)
      .select('*')
      .maybeSingle()
  );

  if (!row) {
    throw new NotFoundError('Store not found');
  }

  return toAppStore(row, schema);
};

module.exports = {
  listStores,
  getStoreById,
  createStore,
  updateStore
};
