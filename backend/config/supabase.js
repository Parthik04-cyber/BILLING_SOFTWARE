require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const { AppError } = require('../utils/errors');

// Validate required environment variables
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Missing Supabase configuration:');
  console.error('   SUPABASE_URL:', process.env.SUPABASE_URL ? '✓' : '✗ Missing');
  console.error('   SUPABASE_SERVICE_ROLE_KEY:', process.env.SUPABASE_SERVICE_ROLE_KEY ? '✓' : '✗ Missing');
  throw new Error('Supabase configuration is incomplete. Check backend/.env file.');
}

// Check API key format
const apiKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!apiKey.startsWith('eyJ')) {
  console.warn('⚠️  WARNING: Supabase service_role key should be a JWT token starting with "eyJ"');
  console.warn('   Current key starts with:', apiKey.substring(0, 10));
  console.warn('   Get the correct key from: Supabase Dashboard → Settings → API → "service_role"');
}

// Decode JWT payload to detect key role (anon vs service_role)
try {
  const payloadPart = apiKey.split('.')[1];
  if (payloadPart) {
    const payloadJson = Buffer.from(payloadPart, 'base64').toString('utf8');
    const payload = JSON.parse(payloadJson);
    if (payload?.role && payload.role !== 'service_role') {
      console.warn('⚠️  WARNING: SUPABASE_SERVICE_ROLE_KEY role is', payload.role);
      console.warn('   Admin APIs (like auth.admin.listUsers) require role: service_role');
    }
  }
} catch (decodeError) {
  console.warn('⚠️  WARNING: Could not decode SUPABASE_SERVICE_ROLE_KEY payload:', decodeError.message);
}

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    },
    global: {
      headers: {
        'x-client-info': 'billing-software-backend'
      },
      fetch: (url, options = {}) => {
        // Add custom timeout and retry logic
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
        
        return fetch(url, {
          ...options,
          signal: controller.signal
        }).finally(() => clearTimeout(timeoutId));
      }
    }
  }
);

console.log('✅ Supabase client initialized');
console.log('   URL:', process.env.SUPABASE_URL);
console.log('   Key format:', apiKey.startsWith('eyJ') ? '✅ JWT' : '⚠️  Non-standard format');

const executeQuery = async (queryFn) => {
  const { data, error } = await queryFn();
  if (error) {
    throw new AppError(error.message, 500, 'SUPABASE_ERROR', error);
  }
  return data;
};

module.exports = { supabase, executeQuery };