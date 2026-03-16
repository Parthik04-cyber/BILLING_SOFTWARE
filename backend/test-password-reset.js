#!/usr/bin/env node
/**
 * Test Password Reset Flow
 * Tests sending a password reset email and validates Supabase configuration
 * 
 * Usage:
 *   node test-password-reset.js <email>
 * 
 * Example:
 *   node test-password-reset.js parthikchadotara@gmail.com
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const FRONTEND_URL = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');

const email = process.argv[2];

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('\n❌ Missing Supabase configuration');
  console.error('Please ensure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set in backend/.env\n');
  process.exit(1);
}

if (!email) {
  console.log('\n📧 Password Reset Flow Tester');
  console.log('━'.repeat(70));
  console.log('\nUsage: node test-password-reset.js <email>');
  console.log('Example: node test-password-reset.js parthikchadotara@gmail.com\n');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

async function testPasswordReset() {
  console.log('\n📧 Password Reset Flow Tester');
  console.log('━'.repeat(70));
  console.log('\n📋 Configuration:');
  console.log(`   Supabase URL: ${SUPABASE_URL}`);
  console.log(`   Frontend URL: ${FRONTEND_URL}`);
  console.log(`   Redirect URL: ${FRONTEND_URL}/reset-password`);
  console.log(`   Test Email:   ${email}`);
  console.log('\n━'.repeat(70));

  try {
    // Step 1: Check if user exists
    console.log('\n1️⃣  Checking if user exists in Supabase Auth...');
    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();
    
    if (listError) {
      console.error('   ❌ Error checking users:', listError.message);
      return;
    }

    const userExists = users.some(u => u.email === email);
    if (!userExists) {
      console.warn(`   ⚠️  User with email "${email}" not found in Supabase Auth`);
      console.log('   → You need to create an account first (register at /register)\n');
      return;
    }
    console.log(`   ✅ User found: ${email}`);

    // Step 2: Send password reset email
    console.log('\n2️⃣  Sending password reset email...');
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${FRONTEND_URL}/reset-password`
    });

    if (error) {
      console.error(`   ❌ Error sending reset email:`);
      console.error(`   Message: ${error.message}`);
      console.error(`   Code: ${error.code}`);
      
      // Provide helpful troubleshooting
      if (error.message.includes('redirect')) {
        console.log('\n💡 Redirect URL Issue Detected!');
        console.log('   The redirect URL is not whitelisted in Supabase Dashboard.');
        console.log('\n📌 Fix:');
        console.log('   1. Go to: https://supabase.com/dashboard');
        console.log('   2. Select your project');
        console.log('   3. Go to: Authentication → URL Configuration');
        console.log('   4. Under "Redirect URLs", add:');
        console.log(`      ${FRONTEND_URL}/reset-password`);
        console.log('   5. Click "Save"');
        console.log('   6. Wait 1-2 minutes for changes to take effect');
        console.log('   7. Then try again\n');
      }
      return;
    }

    console.log('   ✅ Reset email sent successfully!');
    console.log(`\n3️⃣  What Should Happen Next:`);
    console.log(`   • Check email (${email}) for reset link`);
    console.log('   • Link should come from: noreply@mail.supabase.io');
    console.log('   • Link format: https://...supabase.co/auth/v1/verify?...');
    console.log(`   • After clicking, you'll be redirected to: ${FRONTEND_URL}/reset-password`);
    console.log('   • Browser URL should have tokens: #access_token=...&refresh_token=...');
    console.log('   • The reset password form should appear');

    console.log(`\n4️⃣  Troubleshooting:`);
    console.log('   If email does not arrive:');
    console.log('   • Check spam/junk folder');
    console.log('   • Emails may take 1-2 minutes');
    console.log('   • Free tier may have rate limits');
    console.log('   • Check Supabase Dashboard → Logs for email errors');
    console.log('\n   If reset link shows error:');
    console.log('   • Ensure redirect URL is whitelisted (see step 2 above)');
    console.log('   • Try clearing browser cache');
    console.log('   • Try in incognito/private mode');
    console.log('   • Request a fresh reset link (old link may have expired)');

    console.log('\n' + '━'.repeat(70));
    console.log('✅ Configuration appears correct!\n');

  } catch (error) {
    console.error('\n❌ Unexpected error:', error.message);
  }
}

testPasswordReset();
