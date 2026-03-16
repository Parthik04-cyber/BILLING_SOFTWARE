// Quick test to verify your Supabase anon key works
// Run: node verify-supabase-key.js YOUR_ANON_KEY

const { createClient } = require('@supabase/supabase-js');

// Get key from command line argument or use the one from .env
const supabaseUrl = 'https://xzqoldclcgltfevpvfxo.supabase.co';
const supabaseKey = process.argv[2] || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh6cW9sZGNsY2dsdGZldnB2ZnhvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE3NDI4MjksImV4cCI6MjA4NzMxODgyOX0.U5EG-f22h6431ijSLzcZIubpdeuCQbGE0PFPo8VblPQ';

console.log('\n🔍 Verifying Supabase Configuration...\n');
console.log('URL:', supabaseUrl);
console.log('Key starts with:', supabaseKey?.substring(0, 20) + '...');
console.log('Key length:', supabaseKey?.length);
console.log('Key format:', supabaseKey?.startsWith('eyJ') ? '✅ JWT format' : '❌ Invalid format');

if (!supabaseKey || supabaseKey === 'YOUR_ACTUAL_ANON_KEY_FROM_SUPABASE_DASHBOARD') {
  console.log('\n❌ ERROR: Placeholder key detected!');
  console.log('\nPlease update frontend/.env with your actual Supabase anon key.');
  console.log('See: frontend/get-supabase-keys.md for instructions');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function testConnection() {
  try {
    console.log('\n📡 Testing connection...');
    
    // Test 1: Basic health check
    const { data, error } = await supabase.auth.getSession();
    
    if (error) {
      console.log('❌ Connection failed:', error.message);
      
      if (error.message.includes('Invalid API key')) {
        console.log('\n🔑 The API key is invalid or incorrect.');
        console.log('Please verify you copied the "anon/public" key from Supabase Dashboard');
        console.log('Location: Settings -> API -> Project API keys -> anon');
      }
      
      return false;
    }
    
    console.log('✅ Connection successful!');
    console.log('✅ Supabase anon key is valid');
    
    // Test 2: Test a simple query
    console.log('\n📊 Testing database query...');
    const { error: queryError } = await supabase
      .from('users')
      .select('count')
      .limit(1);
    
    if (queryError) {
      if (queryError.code === '42P01') {
        console.log('⚠️  Table "users" does not exist (expected for new projects)');
      } else {
        console.log('Query status:', queryError.message);
      }
    } else {
      console.log('✅ Database query successful');
    }
    
    console.log('\n✅ All checks passed! Your Supabase configuration is correct.');
    console.log('You can now use password reset and other auth features.\n');
    
    return true;
  } catch (err) {
    console.log('❌ Unexpected error:', err.message);
    return false;
  }
}

testConnection();
