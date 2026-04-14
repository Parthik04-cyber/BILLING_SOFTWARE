const { supabase, executeQuery } = require('../config/supabase');
const { AppError, NotFoundError } = require('../utils/errors');

let salesSchemaCache = null;

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
};

const getSalesSchemaSupport = async () => {
  if (salesSchemaCache) {
    return salesSchemaCache;
  }

  const hasId = await canSelectColumn('sales', 'id');
  salesSchemaCache = {
    supported: hasId,
    storeId: hasId ? await canSelectColumn('sales', 'store_id') : false,
    invoiceId: hasId ? await canSelectColumn('sales', 'invoice_id') : false,
    amount: hasId ? await canSelectColumn('sales', 'amount') : false,
    saleDate: hasId ? await canSelectColumn('sales', 'sale_date') : false,
    channel: hasId ? await canSelectColumn('sales', 'channel') : false,
    notes: hasId ? await canSelectColumn('sales', 'notes') : false,
    createdAt: hasId ? await canSelectColumn('sales', 'created_at') : false,
    updatedAt: hasId ? await canSelectColumn('sales', 'updated_at') : false
  };

  return salesSchemaCache;
};

const ensureSupported = async () => {
  const schema = await getSalesSchemaSupport();
  if (!schema.supported) {
    throw new AppError('Sales module is not configured in this deployment', 501, 'NOT_IMPLEMENTED');
  }
  return schema;
};

const getStoreId = (filter = {}) => filter.store || filter.store_id || null;

const toAppSale = (row = {}) => ({
  _id: row.id,
  id: row.id,
  store: row.store_id || null,
  invoice: row.invoice_id || null,
  amount: Number(row.amount || 0),
  saleDate: row.sale_date || null,
  channel: row.channel || null,
  notes: row.notes || null,
  createdAt: row.created_at || null,
  updatedAt: row.updated_at || null
});

const listSales = async (filter) => {
  const schema = await getSalesSchemaSupport();
  if (!schema.supported) {
    return [];
  }

  const storeId = getStoreId(filter);
  let query = supabase.from('sales').select('*');
  if (storeId && schema.storeId) {
    query = query.eq('store_id', storeId);
  }
  if (schema.saleDate) {
    query = query.order('sale_date', { ascending: false });
  }

  const rows = await executeQuery(() => query);
  return (rows || []).map(toAppSale);
};

const getSale = async (filter, id) => {
  const schema = await ensureSupported();
  const storeId = getStoreId(filter);

  let query = supabase.from('sales').select('*').eq('id', id);
  if (storeId && schema.storeId) {
    query = query.eq('store_id', storeId);
  }

  const row = await executeQuery(() => query.maybeSingle());
  if (!row) {
    throw new NotFoundError('Sale not found');
  }
  return toAppSale(row);
};

const createSale = async (data) => {
  const schema = await ensureSupported();
  const payload = {};

  if (schema.storeId) payload.store_id = data.store;
  if (schema.invoiceId) payload.invoice_id = data.invoice || null;
  if (schema.amount) payload.amount = Number(data.amount || 0);
  if (schema.saleDate) payload.sale_date = data.saleDate || null;
  if (schema.channel) payload.channel = data.channel || null;
  if (schema.notes) payload.notes = data.notes || null;

  const row = await executeQuery(() =>
    supabase
      .from('sales')
      .insert(payload)
      .select('*')
      .single()
  );

  return toAppSale(row);
};

const updateSale = async (filter, id, update) => {
  const schema = await ensureSupported();
  const storeId = getStoreId(filter);
  const payload = {};

  if (schema.amount && update.amount !== undefined) payload.amount = Number(update.amount || 0);
  if (schema.saleDate && update.saleDate !== undefined) payload.sale_date = update.saleDate || null;
  if (schema.channel && update.channel !== undefined) payload.channel = update.channel || null;
  if (schema.notes && update.notes !== undefined) payload.notes = update.notes || null;

  let query = supabase
    .from('sales')
    .update(payload)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (storeId && schema.storeId) {
    query = query.eq('store_id', storeId);
  }

  const row = await executeQuery(() => query);
  if (!row) {
    throw new NotFoundError('Sale not found');
  }
  return toAppSale(row);
};

const deleteSale = async (filter, id) => {
  const schema = await ensureSupported();
  const storeId = getStoreId(filter);

  let query = supabase.from('sales').delete().eq('id', id).select('id').maybeSingle();
  if (storeId && schema.storeId) {
    query = query.eq('store_id', storeId);
  }

  const row = await executeQuery(() => query);
  if (!row) {
    throw new NotFoundError('Sale not found');
  }

  return row;
};

const upsertSaleForInvoice = async ({ storeId, invoiceId, amount, saleDate }) => {
  const schema = await ensureSupported();
  if (!schema.invoiceId) {
    throw new AppError('Sales schema does not support invoice linkage', 501, 'NOT_IMPLEMENTED');
  }

  const payload = {
    invoice_id: invoiceId
  };
  if (schema.storeId) payload.store_id = storeId;
  if (schema.amount) payload.amount = Number(amount || 0);
  if (schema.saleDate) payload.sale_date = saleDate || new Date().toISOString();

  const row = await executeQuery(() =>
    supabase
      .from('sales')
      .upsert(payload, { onConflict: 'invoice_id' })
      .select('*')
      .single()
  );

  return toAppSale(row);
};

module.exports = {
  listSales,
  getSale,
  createSale,
  updateSale,
  deleteSale,
  upsertSaleForInvoice
};
