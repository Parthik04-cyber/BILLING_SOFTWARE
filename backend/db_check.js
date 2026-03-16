require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

async function checkTables() {
  try {
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    console.log('Checking database tables in public schema...');
    
    // Query information_schema to see existing tables
    const { data: tables, error } = await supabase
      .from('stores') // Try querying a table directly first
      .select('*')
      .limit(1);
    
    if (error) {
      console.log('Error querying stores table:', error.message);
      
      // Fallback: Check information_schema using SQL if possible (Supabase RPC or just listing)
      // Since I can't run arbitrary SQL via the client easily without RPC, 
      // I'll try to use the 'pg_tables' or similar if exposed, but usually it's not.
      // However, the error message itself already said it can't find 'public.stores'.
    } else {
      console.log('Success! stores table exists and is accessible.');
      console.log('Data:', tables);
    }

    // Try another table
    const { data: health, error: healthError } = await supabase.from('subscriptions').select('*').limit(1);
    console.log('subscriptions table status:', healthError ? healthError.message : 'Exists');

  } catch (err) {
    console.error('Diagnostic Script Error:', err.message);
  }
}

checkTables();
