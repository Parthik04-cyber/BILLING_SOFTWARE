/**
 * Debug Script: Check Supabase Password Reset Configuration
 * Run: node debug-reset-password.js <email>
 * Example: node debug-reset-password.js parthikchadotara@gmail.com
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

const email = process.argv[2];

console.log('\n🔍 Password Reset Configuration Debug\n');
console.log('━'.repeat(60));

if (!email) {
  console.log('❌ Please provide an email address');
  console.log('\nUsage: node debug-reset-password.js <email>');
  console.log('Example: node debug-reset-password.js user@example.com\n');
  process.exit(1);
}

console.log('Configuration:');
console.log('  Supabase URL:', SUPABASE_URL);
console.log('  Frontend URL:', FRONTEND_URL);
console.log('  Redirect To:', `${FRONTEND_URL}/reset-password`);
console.log('  Test Email:', email);
console.log('━'.repeat(60));

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

async function debugPasswordReset() {
  try {
    console.log('\n📧 Sending password reset email...\n');

    const redirectUrl = `${FRONTEND_URL}/reset-password`;

    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl
    });

    if (error) {
      console.log('❌ Error sending reset email:');
      console.log('   Error:', error.message);
      console.log('   Code:', error.code);
      console.log('   Status:', error.status);

      if (error.message.includes('URL')) {
        console.log('\n💡 This looks like a redirect URL configuration issue!');
        console.log('   Solution: Add the following URL to Supabase Dashboard:\n');
        console.log('   1. Go to: https://supabase.com/dashboard/project/' + SUPABASE_URL.split('//')[1].split('.')[0]);
        console.log('   2. Navigate to: Authentication → URL Configuration');
        console.log('   3. Add to Redirect URLs:', redirectUrl);
        console.log('   4. Save configuration\n');
      }

      return;
    }

    console.log('✅ Reset email sent successfully!\n');
    
    console.log('Expected Email Link Format:');
    console.log('━'.repeat(60));
    console.log(`https://${SUPABASE_URL.split('//')[1]}/auth/v1/verify?`);
    console.log('  token=<recovery-token>');
    console.log('  &type=recovery');
    console.log(`  &redirect_to=${redirectUrl}`);
    console.log('━'.repeat(60));

    console.log('\nExpected Final Redirect (after clicking email link):');
    console.log('━'.repeat(60));
    console.log(`${redirectUrl}#access_token=<jwt>&refresh_token=<token>&type=recovery`);
    console.log('━'.repeat(60));

    console.log('\n📋 Next Steps:\n');
    console.log('1. ✅ Check your email inbox for the reset link');
    console.log('2. 🔍 Right-click the link → "Copy link address"');
    console.log('3. 📝 Paste the link and verify it contains:');
    console.log(`   - redirect_to=${redirectUrl}`);
    console.log('4. 🖱️  Click the link in your email');
    console.log('5. 👀 Browser should redirect to URL with #access_token in hash');
    console.log('6. 💻 Check browser console for token extraction logs\n');

    console.log('⚠️  Common Issues:\n');
    console.log('❌ If tokens missing from URL after redirect:');
    console.log('   → Redirect URL not whitelisted in Supabase Dashboard');
    console.log('   → See: docs/SUPABASE_REDIRECT_URL_SETUP.md\n');
    
    console.log('❌ If "Invalid API key" error in browser:');
    console.log('   → Check VITE_SUPABASE_KEY in frontend/.env');
    console.log('   → Must be the anon/public key (not service role)\n');

    console.log('━'.repeat(60));
    console.log('✅ Debug complete!\n');

  } catch (err) {
    console.log('❌ Unexpected error:', err.message);
    console.log('\nStack trace:', err.stack);
  }
}

debugPasswordReset();
