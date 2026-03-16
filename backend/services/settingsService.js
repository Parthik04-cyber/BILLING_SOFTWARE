const { supabase, executeQuery } = require('../config/supabase');

const defaultSettings = {
  company: {
    name: '',
    tagline: '',
    phone: '',
    email: '',
    address: '',
    gst: ''
  },
  billing: {
    gstRate: 0,
    invoicePrefix: '',
    paymentMethod: 'cash',
    currency: ''
  },
  preferences: {
    theme: 'light',
    dateFormat: '',
    language: ''
  }
};

const normalizeSettings = (row) => {
  if (!row) {
    return {
      company: undefined,
      billing: undefined,
      preferences: undefined
    };
  }

  return {
    company: row.company || undefined,
    billing: row.billing || undefined,
    preferences: row.preferences || undefined
  };
};

const getSettings = async (storeId) => {
  const row = await executeQuery(() =>
    supabase
      .from('settings')
      .select('*')
      .eq('store_id', storeId)
      .maybeSingle()
  );

  return normalizeSettings(row);
};

const buildUpdates = (payload = {}) => {
  const updates = {};

  if (payload.company && Object.keys(payload.company).length > 0) {
    updates.company = payload.company;
  }

  if (payload.billing && Object.keys(payload.billing).length > 0) {
    updates.billing = payload.billing;
  }

  if (payload.preferences && Object.keys(payload.preferences).length > 0) {
    updates.preferences = payload.preferences;
  }

  return updates;
};

const updateSettings = async (storeId, payload) => {
  const updates = buildUpdates(payload);
  const row = await executeQuery(() =>
    supabase
      .from('settings')
      .upsert({
        store_id: storeId,
        ...updates
      }, { onConflict: 'store_id' })
      .select('*')
      .single()
  );

  return normalizeSettings(row);
};

const getOrCreateSettings = async (storeId) => {
  const existing = await getSettings(storeId);

  if (existing.company || existing.billing || existing.preferences) {
    return existing;
  }

  const row = await executeQuery(() =>
    supabase
      .from('settings')
      .upsert({
        store_id: storeId,
        company: defaultSettings.company,
        billing: defaultSettings.billing,
        preferences: defaultSettings.preferences
      }, { onConflict: 'store_id' })
      .select('*')
      .single()
  );

  return normalizeSettings(row);
};

module.exports = {
  getSettings,
  updateSettings,
  getOrCreateSettings
};
