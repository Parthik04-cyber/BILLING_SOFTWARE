require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

async function test() {
  try {
    console.log('Testing Supabase Client...');
    console.log('URL:', process.env.SUPABASE_URL);
    console.log('KEY starts with:', process.env.SUPABASE_SERVICE_ROLE_KEY?.substring(0, 10));
    
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );
    
    console.log('Client created. Testing auth...');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: 'test@example.com',
      password: 'testpassword'
    });
    
    if (error) {
      console.log('Auth Error (expected):', error.message);
    } else {
      console.log('Auth Success (unexpected):', data);
    }
  } catch (err) {
    console.error('Caught Exception:', err.message);
    console.error(err.stack);
  }
}

test();
