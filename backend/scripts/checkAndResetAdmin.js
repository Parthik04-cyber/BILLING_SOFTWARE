#!/usr/bin/env node
/**
 * Check and Reset Admin User Script
 * This script checks if admin exists in Supabase Auth and resets password if needed
 */

require('dotenv').config({ path: __dirname + '/../.env' });
const { supabase } = require('../config/supabase');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'parthikchadotara@gmail.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Parth@1408';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'Parthik';

async function checkAndResetAdmin() {
  console.log('🔍 Checking admin user in Supabase Auth...');
  console.log('   Email:', ADMIN_EMAIL);
  console.log('');

  try {
    // List all users to find admin
    const { data: listData, error: listError } = await supabase.auth.admin.listUsers();
    
    if (listError) {
      console.error('❌ Error listing users:', listError.message);
      console.log('');
      console.log('💡 TIP: Make sure SUPABASE_SERVICE_ROLE_KEY is set correctly in .env');
      process.exit(1);
    }

    const adminUser = listData?.users?.find(u => 
      u.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
    );

    if (!adminUser) {
      console.log('❌ Admin user NOT found in Supabase Auth');
      console.log('');
      console.log('Creating admin user...');
      
      // Create admin user
      const { data: createData, error: createError } = await supabase.auth.admin.createUser({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        email_confirm: true,
        user_metadata: {
          role: 'admin',
          username: ADMIN_USERNAME
        }
      });

      if (createError) {
        console.error('❌ Error creating admin user:', createError.message);
        process.exit(1);
      }

      console.log('✅ Admin user created successfully!');
      console.log('   ID:', createData.user.id);
      console.log('   Email:', createData.user.email);
      console.log('   Email Confirmed:', createData.user.email_confirmed_at ? 'Yes' : 'No');
    } else {
      console.log('✅ Admin user found in Supabase Auth!');
      console.log('   ID:', adminUser.id);
      console.log('   Email:', adminUser.email);
      console.log('   Email Confirmed:', adminUser.email_confirmed_at ? 'Yes' : 'No');
      console.log('   Created:', adminUser.created_at);
      console.log('   Last Sign In:', adminUser.last_sign_in_at || 'Never');
      console.log('   Metadata:', JSON.stringify(adminUser.user_metadata, null, 2));
      console.log('');
      
      // Reset password
      console.log('🔄 Resetting password to ensure it\'s correct...');
      const { data: updateData, error: updateError } = await supabase.auth.admin.updateUserById(
        adminUser.id,
        {
          password: ADMIN_PASSWORD,
          email_confirm: true,
          user_metadata: {
            role: 'admin',
            username: ADMIN_USERNAME
          }
        }
      );

      if (updateError) {
        console.error('❌ Error updating admin user:', updateError.message);
        process.exit(1);
      }

      console.log('✅ Password reset successfully!');
    }

    console.log('');
    console.log('='.repeat(60));
    console.log('✅ Admin user is ready!');
    console.log('='.repeat(60));
    console.log('   Email:', ADMIN_EMAIL);
    console.log('   Password:', '***' + ADMIN_PASSWORD.slice(-4));
    console.log('   Role: admin');
    console.log('');
    console.log('You can now test login with these credentials.');
    console.log('');

  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
    console.error(error);
    process.exit(1);
  }
}

checkAndResetAdmin();
