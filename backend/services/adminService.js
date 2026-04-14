const { supabase, executeQuery } = require('../config/supabase');
const { NotFoundError, ValidationError } = require('../utils/errors');

let adminSchemaSupportCache = null;

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
};

const getAdminSchemaSupport = async () => {
  if (adminSchemaSupportCache) {
    return adminSchemaSupportCache;
  }

  adminSchemaSupportCache = {
    stores: {
      id: await canSelectColumn('stores', 'id'),
      name: await canSelectColumn('stores', 'name'),
      storeName: await canSelectColumn('stores', 'store_name'),
      status: await canSelectColumn('stores', 'status'),
      approvalStatus: await canSelectColumn('stores', 'approval_status'),
      isActive: await canSelectColumn('stores', 'is_active'),
      owner: await canSelectColumn('stores', 'owner'),
      ownerId: await canSelectColumn('stores', 'owner_id'),
      createdAt: await canSelectColumn('stores', 'created_at')
    },
    users: {
      id: await canSelectColumn('users', 'id'),
      email: await canSelectColumn('users', 'email'),
      username: await canSelectColumn('users', 'username'),
      storeId: await canSelectColumn('users', 'store_id')
    },
    invoices: {
      storeId: await canSelectColumn('invoices', 'store_id'),
      amount: await canSelectColumn('invoices', 'amount'),
      status: await canSelectColumn('invoices', 'status'),
      paymentStatus: await canSelectColumn('invoices', 'payment_status')
    },
    subscriptions: {
      storeId: await canSelectColumn('subscriptions', 'store_id')
    },
    customers: {
      storeId: await canSelectColumn('customers', 'store_id')
    },
    products: {
      storeId: await canSelectColumn('products', 'store_id')
    },
    payments: {
      storeId: await canSelectColumn('payments', 'store_id')
    },
    sales: {
      storeId: await canSelectColumn('sales', 'store_id')
    },
    settings: {
      storeId: await canSelectColumn('settings', 'store_id')
    },
    invoiceCounters: {
      storeId: await canSelectColumn('invoice_counters', 'store_id')
    }
  };

  return adminSchemaSupportCache;
};

const getStoreTableRecords = async (tableName, hasStoreIdColumn, storeId) => {
  if (!hasStoreIdColumn) {
    return [];
  }

  return executeQuery(() =>
    supabase
      .from(tableName)
      .select('id')
      .eq('store_id', storeId)
  );
};

const deleteByStoreId = async (tableName, hasStoreIdColumn, storeId) => {
  if (!hasStoreIdColumn) {
    return;
  }

  await executeQuery(() =>
    supabase
      .from(tableName)
      .delete()
      .eq('store_id', storeId)
  );
};

const getDashboardMetrics = async () => {
  // Get total stores and users
  const [storesResult, usersResult] = await Promise.all([
    executeQuery(() => supabase.from('stores').select('count', { count: 'exact' })),
    executeQuery(() => supabase.from('users').select('count', { count: 'exact' }))
  ]);

  const totalStores = storesResult.length || 0;
  const totalUsers = usersResult.length || 0;

  // Get total revenue from paid invoices
  const invoicesResult = await executeQuery(() =>
    supabase
      .from('invoices')
      .select('amount')
      .eq('status', 'paid')
  );
  
  const totalRevenue = invoicesResult.reduce((sum, inv) => sum + (inv.amount || 0), 0);
  const totalInvoices = invoicesResult.length || 0;

  // Get store-wise metrics
  const allInvoices = await executeQuery(() =>
    supabase
      .from('invoices')
      .select('amount, status, store_id')
  );

  const storeWise = await executeQuery(() =>
    supabase
      .from('stores')
      .select('id, name, status')
      .neq('status', 'deleted')
  );

  // Calculate store metrics
  const storeMetrics = storeWise.map(store => {
    const storeInvoices = allInvoices.filter(inv => inv.store_id === store.id);
    const paidInvoices = storeInvoices.filter(inv => inv.status === 'paid');
    return {
      storeId: store.id,
      storeName: store.name,
      status: store.status,
      totalRevenue: paidInvoices.reduce((sum, inv) => sum + (inv.amount || 0), 0),
      totalInvoices: storeInvoices.length
    };
  }).sort((a, b) => b.totalRevenue - a.totalRevenue);

  const activeStores = storeWise.filter(s => s.status === 'active').length;
  const suspendedStores = storeWise.filter(s => s.status === 'suspended').length;

  return {
    totalStores,
    totalUsers,
    totalRevenue,
    totalInvoices,
    activeStores,
    suspendedStores,
    storeWise: storeMetrics
  };
};

const getAllStores = async () => {
  const schema = await getAdminSchemaSupport();

  const storeSelectColumns = ['id'];
  if (schema.stores.name) storeSelectColumns.push('name');
  if (schema.stores.storeName) storeSelectColumns.push('store_name');
  if (schema.stores.status) storeSelectColumns.push('status');
  if (schema.stores.approvalStatus) storeSelectColumns.push('approval_status');
  if (schema.stores.isActive) storeSelectColumns.push('is_active');
  if (schema.stores.owner) storeSelectColumns.push('owner');
  if (schema.stores.ownerId) storeSelectColumns.push('owner_id');
  if (schema.stores.createdAt) storeSelectColumns.push('created_at');

  let storesQuery = supabase.from('stores').select(storeSelectColumns.join(', '));
  if (schema.stores.status) {
    storesQuery = storesQuery.neq('status', 'deleted');
  } else if (schema.stores.approvalStatus) {
    storesQuery = storesQuery.neq('approval_status', 'deleted');
  }

  const stores = await executeQuery(() => storesQuery);

  // Invoices table can be absent in some Supabase setups. Fallback to empty metrics.
  let invoices = [];
  if (schema.invoices.storeId && schema.invoices.amount) {
    const invoiceSelectColumns = ['store_id', 'amount'];
    if (schema.invoices.status) invoiceSelectColumns.push('status');
    if (schema.invoices.paymentStatus) invoiceSelectColumns.push('payment_status');
    invoices = await executeQuery(() =>
      supabase
        .from('invoices')
        .select(invoiceSelectColumns.join(', '))
    );
  }

  // Users schema may not include email/username. Build the map with available fields only.
  let users = [];
  if (schema.users.id && (schema.users.email || schema.users.username)) {
    const userSelectColumns = ['id'];
    if (schema.users.email) userSelectColumns.push('email');
    if (schema.users.username) userSelectColumns.push('username');
    users = await executeQuery(() =>
      supabase
        .from('users')
        .select(userSelectColumns.join(', '))
    );
  }

  // Create user email map
  const userEmailMap = {};
  users.forEach(user => {
    userEmailMap[String(user.id)] = user.email || user.username || null;
  });

  // Enhance stores with invoice stats
  const enrichedStores = stores.map(store => {
    const ownerId = store.owner || store.owner_id || null;
    const computedStatus =
      store.status ||
      store.approval_status ||
      (store.is_active === true ? 'active' : store.is_active === false ? 'inactive' : 'active');

    const storeInvoices = invoices.filter(inv => inv.store_id === store.id);
    const paidInvoices = storeInvoices.filter((inv) => {
      if (typeof inv.status === 'string') {
        return inv.status.toLowerCase() === 'paid';
      }
      if (typeof inv.payment_status === 'string') {
        return inv.payment_status.toLowerCase() === 'paid';
      }
      return true;
    });
    return {
      _id: store.id,
      name: store.name || store.store_name || 'Unnamed Store',
      status: computedStatus,
      owner: ownerId,
      ownerEmail: ownerId ? userEmailMap[String(ownerId)] || null : null,
      totalRevenue: paidInvoices.reduce((sum, inv) => sum + (inv.amount || 0), 0),
      totalInvoices: storeInvoices.length,
      createdAt: store.created_at
    };
  }).sort((a, b) => b.totalRevenue - a.totalRevenue);

  return enrichedStores;
};

const getAllUsers = async () => {
  const users = await executeQuery(() =>
    supabase
      .from('users')
      .select('id, email, username, role, status, created_at')
      .neq('status', 'deleted')
      .order('created_at', { ascending: false })
  );

  return (users || []).map((user) => ({
    _id: user.id,
    id: user.id,
    email: user.email || '',
    username: user.username || '',
    role: user.role || 'store',
    status: user.status || 'active',
    createdAt: user.created_at || null
  }));
};

const getAllInvoices = async () => {
  const rows = await executeQuery(() =>
    supabase
      .from('invoices')
      .select('id, store_id, invoice_number, customer_name, total, status, created_at')
      .order('created_at', { ascending: false })
      .limit(500)
  );

  return (rows || []).map((invoice) => ({
    _id: invoice.id,
    id: invoice.id,
    storeId: invoice.store_id || null,
    invoiceNumber: invoice.invoice_number || '',
    customerName: invoice.customer_name || 'Customer',
    total: Number(invoice.total || 0),
    status: invoice.status || 'pending',
    createdAt: invoice.created_at || null
  }));
};

/**
 * Delete a store and all associated data
 * @param {string} storeId - The store ID to delete
 * @returns {object} - Deletion summary with counts of deleted records
 */
const deleteStore = async (storeId) => {
  const schema = await getAdminSchemaSupport();

  // Verify store exists
  const store = await executeQuery(() =>
    supabase
      .from('stores')
      .select('id')
      .eq('id', storeId)
      .single()
  );

  if (!store) {
    throw new NotFoundError('Store not found');
  }

  const deletionSummary = {
    store: 0,
    subscriptions: 0,
    invoices: 0,
    customers: 0,
    products: 0,
    payments: 0,
    sales: 0,
    settings: 0,
    invoiceCounters: 0
  };

  try {
    // Get all records associated with this store to count them
    const [subscriptions, invoices, customers, products, payments, sales, settings, invoiceCounters] = await Promise.all([
      getStoreTableRecords('subscriptions', schema.subscriptions.storeId, storeId),
      getStoreTableRecords('invoices', schema.invoices.storeId, storeId),
      getStoreTableRecords('customers', schema.customers.storeId, storeId),
      getStoreTableRecords('products', schema.products.storeId, storeId),
      getStoreTableRecords('payments', schema.payments.storeId, storeId),
      getStoreTableRecords('sales', schema.sales.storeId, storeId),
      getStoreTableRecords('settings', schema.settings.storeId, storeId),
      getStoreTableRecords('invoice_counters', schema.invoiceCounters.storeId, storeId)
    ]);

    const recordCounts = {
      subscriptions: subscriptions.length,
      invoices: invoices.length,
      customers: customers.length,
      products: products.length,
      payments: payments.length,
      sales: sales.length,
      settings: settings.length,
      invoiceCounters: invoiceCounters.length
    };

    // Delete all associated records
    await Promise.all([
      deleteByStoreId('subscriptions', schema.subscriptions.storeId, storeId),
      deleteByStoreId('invoices', schema.invoices.storeId, storeId),
      deleteByStoreId('customers', schema.customers.storeId, storeId),
      deleteByStoreId('products', schema.products.storeId, storeId),
      deleteByStoreId('payments', schema.payments.storeId, storeId),
      deleteByStoreId('sales', schema.sales.storeId, storeId),
      deleteByStoreId('settings', schema.settings.storeId, storeId),
      deleteByStoreId('invoice_counters', schema.invoiceCounters.storeId, storeId)
    ]);

    // Do not delete owner profiles here. In the Supabase schema, stores are linked by owner_id
    // and a single owner can have multiple stores.

    // Finally, delete the store
    await executeQuery(() =>
      supabase
        .from('stores')
        .delete()
        .eq('id', storeId)
    );
    deletionSummary.store = 1;
    deletionSummary.subscriptions = recordCounts.subscriptions;
    deletionSummary.invoices = recordCounts.invoices;
    deletionSummary.customers = recordCounts.customers;
    deletionSummary.products = recordCounts.products;
    deletionSummary.payments = recordCounts.payments;
    deletionSummary.sales = recordCounts.sales;
    deletionSummary.settings = recordCounts.settings;
    deletionSummary.invoiceCounters = recordCounts.invoiceCounters;

    return deletionSummary;
  } catch (error) {
    console.error('Error deleting store and associated data:', error);
    throw error;
  }
};

/**
 * Suspend a store
 * @param {string} storeId - The store ID to suspend
 * @returns {object} - Updated store object
 */
const suspendStore = async (storeId) => {
  const store = await executeQuery(() =>
    supabase
      .from('stores')
      .select('id, name, status, owner')
      .eq('id', storeId)
      .single()
  );

  if (!store) {
    throw new NotFoundError('Store not found');
  }

  const updatedStore = await executeQuery(() =>
    supabase
      .from('stores')
      .update({ status: 'suspended' })
      .eq('id', storeId)
      .select()
      .single()
  );

  return {
    _id: updatedStore.id,
    id: updatedStore.id,
    name: updatedStore.name,
    status: updatedStore.status,
    owner: updatedStore.owner
  };
};

/**
 * Suspend a user
 * @param {string} userId - The user ID to suspend
 * @returns {object} - Updated user object
 */
const suspendUser = async (userId) => {
  const user = await executeQuery(() =>
    supabase
      .from('users')
      .select('id, email, username, role, status')
      .eq('id', userId)
      .single()
  );

  if (!user) {
    throw new NotFoundError('User not found');
  }

  const updatedUser = await executeQuery(() =>
    supabase
      .from('users')
      .update({ status: 'suspended' })
      .eq('id', userId)
      .select()
      .single()
  );

  return {
    _id: updatedUser.id,
    id: updatedUser.id,
    email: updatedUser.email,
    username: updatedUser.username,
    role: updatedUser.role,
    status: updatedUser.status
  };
};

/**
 * Delete a user
 * @param {string} userId - The user ID to delete
 * @returns {object} - Deletion summary
 */
const deleteUser = async (userId) => {
  const schema = await getAdminSchemaSupport();
  const user = await executeQuery(() =>
    supabase
      .from('users')
      .select('id, role')
      .eq('id', userId)
      .single()
  );

  if (!user) {
    throw new NotFoundError('User not found');
  }

  if (user.role === 'admin') {
    throw new ValidationError('Cannot delete admin users');
  }

  const deletionSummary = {
    user: 0,
    stores: 0,
    invoices: 0,
    customers: 0,
    products: 0,
    payments: 0
  };

  try {
    // Find stores owned by this user
    let storesQuery = supabase
      .from('stores')
      .select('id');

    if (schema.stores.ownerId) {
      storesQuery = storesQuery.eq('owner_id', userId);
    } else if (schema.stores.owner) {
      storesQuery = storesQuery.eq('owner', userId);
    }

    const stores = await executeQuery(() => storesQuery);

    const storeIds = stores.map(s => s.id);

    if (storeIds.length > 0) {
      // Get counts before deletion
      const [invoicesCounts, customersCounts, productsCounts, paymentsCounts] = await Promise.all([
        executeQuery(() =>
          supabase.from('invoices').select('id', { count: 'exact' }).in('store_id', storeIds)
        ),
        executeQuery(() =>
          supabase.from('customers').select('id', { count: 'exact' }).in('store_id', storeIds)
        ),
        executeQuery(() =>
          supabase.from('products').select('id', { count: 'exact' }).in('store_id', storeIds)
        ),
        executeQuery(() =>
          supabase.from('payments').select('id', { count: 'exact' }).in('store_id', storeIds)
        )
      ]);

      // Delete all data associated with this user's stores
      await Promise.all([
        supabase.from('invoices').delete().in('store_id', storeIds),
        supabase.from('customers').delete().in('store_id', storeIds),
        supabase.from('products').delete().in('store_id', storeIds),
        supabase.from('payments').delete().in('store_id', storeIds),
        supabase.from('stores').delete().in('id', storeIds)
      ]);

      deletionSummary.invoices = invoicesCounts.length;
      deletionSummary.customers = customersCounts.length;
      deletionSummary.products = productsCounts.length;
      deletionSummary.payments = paymentsCounts.length;
      deletionSummary.stores = stores.length;
    }

    // Delete the user
    await supabase.from('users').delete().eq('id', userId);
    deletionSummary.user = 1;

    return deletionSummary;
  } catch (error) {
    console.error('Error deleting user and associated data:', error);
    throw error;
  }
};

module.exports = {
  getDashboardMetrics,
  getAllStores,
  getAllUsers,
  getAllInvoices,
  deleteStore,
  suspendStore,
  suspendUser,
  deleteUser
};
