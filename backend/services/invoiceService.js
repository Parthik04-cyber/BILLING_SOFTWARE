const { supabase, executeQuery } = require('../config/supabase');
const { NotFoundError, ValidationError } = require('../utils/errors');
const { getNextInvoiceNumber } = require('./invoiceNumberService');

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

const toAppInvoice = (row = {}) => ({
  _id: row.id,
  id: row.id,
  store: row.store_id,
  invoiceNumber: row.invoice_number,
  customerName: row.customer_name,
  customerEmail: row.customer_email || '',
  customerPhone: row.customer_phone || '',
  customerType: row.customer_type || 'regular',
  items: Array.isArray(row.items) ? row.items : [],
  subtotal: Number(row.subtotal || 0),
  gstAmount: Number(row.gst_amount || 0),
  total: Number(row.total || 0),
  makingCharge: Number(row.making_charge || 0),
  notes: row.notes || '',
  dueDate: row.due_date || null,
  status: row.status || 'draft',
  paymentMethod: row.payment_method || null,
  paidAmount: Number(row.paid_amount || 0),
  paymentDate: row.payment_date || null,
  upiTransactionId: row.upi_transaction_id || null,
  cardType: row.card_type || null,
  invoiceDate: row.invoice_date || row.created_at || null,
  createdAt: row.created_at || null,
  updatedAt: row.updated_at || null
});

const calculateTotals = (items, makingCharge) => {
  let subtotal = 0;
  let gstAmount = 0;

  items.forEach((item) => {
    const baseAmount = Number(item.price || 0) * Number(item.quantity || 0);
    const itemGst = (baseAmount * Number(item.gstRate || 0)) / 100;
    subtotal += baseAmount;
    gstAmount += itemGst;
  });

  const billMakingCharge = Number(makingCharge || 0);
  const total = subtotal + gstAmount + billMakingCharge;

  return { subtotal, gstAmount, total, billMakingCharge };
};

const validateProductsBelongToStore = async (storeId, items) => {
  const productIds = items.map((item) => String(item.product || '')).filter(Boolean);
  const uniqueIds = Array.from(new Set(productIds));

  if (uniqueIds.length === 0) {
    return;
  }

  const rows = await executeQuery(() =>
    supabase
      .from('products')
      .select('id')
      .in('id', uniqueIds)
      .eq('store_id', storeId)
  );

  if ((rows || []).length !== uniqueIds.length) {
    throw new ValidationError('One or more items reference products outside the store');
  }
};

const isOverdue = (invoice) => {
  if (!invoice || invoice.status === 'paid' || invoice.status === 'cancelled') {
    return false;
  }

  if (!invoice.dueDate) {
    return false;
  }

  const due = new Date(invoice.dueDate);
  const today = new Date();
  due.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);

  const total = Number(invoice.total || 0);
  const paid = Number(invoice.paidAmount || 0);

  return paid < total && due < today;
};

const applyDerivedStatus = (invoice) => {
  if (isOverdue(invoice)) {
    return { ...invoice, status: 'overdue' };
  }
  return invoice;
};

const getStoreId = (filter = {}) => filter.store || filter.store_id || null;

const listInvoices = async (filter) => {
  const storeId = getStoreId(filter);
  let query = supabase.from('invoices').select('*').order('created_at', { ascending: false });
  if (storeId) {
    query = query.eq('store_id', storeId);
  }

  const rows = await executeQuery(() => query);
  return (rows || []).map(toAppInvoice).map(applyDerivedStatus);
};

const getInvoice = async (filter, id) => {
  const storeId = getStoreId(filter);
  let query = supabase.from('invoices').select('*').eq('id', id);
  if (storeId) {
    query = query.eq('store_id', storeId);
  }

  const row = await executeQuery(() => query.maybeSingle());
  if (!row) {
    throw new NotFoundError('Invoice not found');
  }

  return applyDerivedStatus(toAppInvoice(row));
};

const createInvoice = async ({ storeId, payload, invoicePrefix }) => {
  await validateProductsBelongToStore(storeId, payload.items);

  const { subtotal, gstAmount, total, billMakingCharge } = calculateTotals(payload.items, payload.makingCharge);

  if (payload.status === 'paid') {
    if (!payload.paymentMethod) {
      throw new ValidationError('Payment method is required for paid invoices');
    }
    if (!Number.isFinite(Number(payload.paidAmount)) || Number(payload.paidAmount) <= 0) {
      throw new ValidationError('Paid amount must be greater than 0');
    }
  }

  if (payload.status === 'pending' && !payload.dueDate) {
    throw new ValidationError('Due date is required for pending invoices');
  }

  const invoiceNumber = await getNextInvoiceNumber(storeId, invoicePrefix);

  const row = await executeQuery(() =>
    supabase
      .from('invoices')
      .insert({
        store_id: storeId,
        invoice_number: invoiceNumber,
        customer_name: payload.customerName,
        customer_email: payload.customerEmail || null,
        customer_phone: payload.customerPhone || null,
        customer_type: payload.customerType,
        items: payload.items,
        subtotal,
        gst_amount: gstAmount,
        total,
        making_charge: billMakingCharge,
        notes: payload.notes || null,
        due_date: payload.dueDate || null,
        status: payload.status,
        payment_method: payload.status === 'paid' ? payload.paymentMethod : null,
        paid_amount: payload.status === 'paid' ? Number(payload.paidAmount || 0) : 0,
        payment_date: payload.status === 'paid' ? payload.paymentDate || null : null,
        upi_transaction_id: payload.status === 'paid' ? payload.upiTransactionId || null : null,
        card_type: payload.status === 'paid' ? payload.cardType || null : null,
        invoice_date: new Date().toISOString()
      })
      .select('*')
      .single()
  );

  return applyDerivedStatus(toAppInvoice(row));
};

const updateInvoice = async ({ storeId, filter, id, payload }) => {
  const storeIdFromFilter = getStoreId(filter) || storeId;

  if (payload.items) {
    await validateProductsBelongToStore(storeIdFromFilter, payload.items);
  }

  if (payload.status === 'paid') {
    if (!payload.paymentMethod) {
      throw new ValidationError('Payment method is required for paid invoices');
    }
    if (!Number.isFinite(Number(payload.paidAmount)) || Number(payload.paidAmount) <= 0) {
      throw new ValidationError('Paid amount must be greater than 0');
    }
  }

  if (payload.status === 'pending' && hasOwn(payload, 'dueDate') && !payload.dueDate) {
    throw new ValidationError('Due date is required for pending invoices');
  }

  const updates = {};

  if (hasOwn(payload, 'notes')) updates.notes = payload.notes || null;
  if (hasOwn(payload, 'status')) updates.status = payload.status;
  if (hasOwn(payload, 'dueDate')) updates.due_date = payload.dueDate || null;
  if (hasOwn(payload, 'customerName')) updates.customer_name = payload.customerName;
  if (hasOwn(payload, 'customerEmail')) updates.customer_email = payload.customerEmail || null;
  if (hasOwn(payload, 'customerPhone')) updates.customer_phone = payload.customerPhone || null;
  if (hasOwn(payload, 'customerType')) updates.customer_type = payload.customerType;
  if (hasOwn(payload, 'paymentMethod')) updates.payment_method = payload.paymentMethod || null;
  if (hasOwn(payload, 'paidAmount')) updates.paid_amount = Number(payload.paidAmount || 0);
  if (hasOwn(payload, 'paymentDate')) updates.payment_date = payload.paymentDate || null;
  if (hasOwn(payload, 'upiTransactionId')) updates.upi_transaction_id = payload.upiTransactionId || null;
  if (hasOwn(payload, 'cardType')) updates.card_type = payload.cardType || null;

  if (payload.items) {
    const { subtotal, gstAmount, total, billMakingCharge } = calculateTotals(payload.items, payload.makingCharge);
    updates.items = payload.items;
    updates.subtotal = subtotal;
    updates.gst_amount = gstAmount;
    updates.total = total;
    updates.making_charge = billMakingCharge;
  }

  let query = supabase
    .from('invoices')
    .update(updates)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (storeIdFromFilter) {
    query = query.eq('store_id', storeIdFromFilter);
  }

  const row = await executeQuery(() => query);

  if (!row) {
    throw new NotFoundError('Invoice not found');
  }

  return applyDerivedStatus(toAppInvoice(row));
};

const deleteInvoice = async (filter, id) => {
  const storeId = getStoreId(filter);
  let query = supabase.from('invoices').delete().eq('id', id).select('id').maybeSingle();
  if (storeId) {
    query = query.eq('store_id', storeId);
  }
  const row = await executeQuery(() => query);
  if (!row) {
    throw new NotFoundError('Invoice not found');
  }
  return row;
};

const ensureOverdueStatus = async (invoice) => applyDerivedStatus(invoice);

module.exports = {
  listInvoices,
  getInvoice,
  createInvoice,
  updateInvoice,
  deleteInvoice,
  ensureOverdueStatus
};
