const { supabase, executeQuery } = require('../config/supabase');
const { NotFoundError } = require('../utils/errors');

const toAppProduct = (row = {}) => ({
  _id: row.id,
  id: row.id,
  store: row.store_id,
  name: row.name || '',
  sku: row.sku || '',
  description: row.description || '',
  price: Number(row.price || 0),
  quantity: Number(row.quantity || 0),
  unit: row.unit || 'piece',
  gstRate: Number(row.gst_rate || 0),
  imageUrl: row.image_url || '',
  createdAt: row.created_at || null,
  updatedAt: row.updated_at || null
});

const toDbProduct = (data = {}, { forUpdate = false } = {}) => {
  const payload = {};

  if (!forUpdate || data.store !== undefined) payload.store_id = data.store;
  if (!forUpdate || data.name !== undefined) payload.name = data.name;
  if (!forUpdate || data.sku !== undefined) payload.sku = data.sku || null;
  if (!forUpdate || data.description !== undefined) payload.description = data.description || null;
  if (!forUpdate || data.price !== undefined) payload.price = Number(data.price || 0);
  if (!forUpdate || data.quantity !== undefined) payload.quantity = Number(data.quantity || 0);
  if (!forUpdate || data.unit !== undefined) payload.unit = data.unit || 'piece';
  if (!forUpdate || data.gstRate !== undefined) payload.gst_rate = Number(data.gstRate || 0);
  if (!forUpdate || data.imageUrl !== undefined) payload.image_url = data.imageUrl || null;

  return payload;
};

const getStoreId = (filter = {}) => filter.store || filter.store_id || null;

const listProducts = async (filter) => {
  const storeId = getStoreId(filter);
  let query = supabase.from('products').select('*').order('created_at', { ascending: false });
  if (storeId) {
    query = query.eq('store_id', storeId);
  }
  const rows = await executeQuery(() => query);
  return (rows || []).map(toAppProduct);
};

const getProduct = async (filter, id) => {
  const storeId = getStoreId(filter);
  let query = supabase.from('products').select('*').eq('id', id);
  if (storeId) {
    query = query.eq('store_id', storeId);
  }
  const row = await executeQuery(() => query.maybeSingle());
  if (!row) {
    throw new NotFoundError('Product not found');
  }
  return toAppProduct(row);
};

const createProduct = async (data) => {
  const row = await executeQuery(() =>
    supabase
      .from('products')
      .insert(toDbProduct(data))
      .select('*')
      .single()
  );
  return toAppProduct(row);
};

const updateProduct = async (filter, id, update) => {
  const storeId = getStoreId(filter);
  let query = supabase
    .from('products')
    .update(toDbProduct(update, { forUpdate: true }))
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (storeId) {
    query = query.eq('store_id', storeId);
  }

  const row = await executeQuery(() => query);
  if (!row) {
    throw new NotFoundError('Product not found');
  }
  return toAppProduct(row);
};

const deleteProduct = async (filter, id) => {
  const storeId = getStoreId(filter);
  let query = supabase.from('products').delete().eq('id', id).select('id').maybeSingle();
  if (storeId) {
    query = query.eq('store_id', storeId);
  }
  const row = await executeQuery(() => query);
  if (!row) {
    throw new NotFoundError('Product not found');
  }
  return row;
};

module.exports = {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct
};
