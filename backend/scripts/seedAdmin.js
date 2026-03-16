// Super Admin Seed Script for Supabase Auth
// Usage: Set ADMIN_EMAIL and ADMIN_PASSWORD in your environment before running
// This script creates admin in Supabase Auth AND syncs to public.users table

require('dotenv').config({ path: __dirname + '/../.env' });
const { supabase, executeQuery } = require('../config/supabase');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'parthikchadotara@gmail.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'Admin';

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('❌ Missing required environment variables.');
  console.error('   Required: ADMIN_EMAIL, ADMIN_PASSWORD');
  process.exit(1);
}

async function createAdmin() {
  console.log('🔄 Creating/syncing admin user...');
  console.log('   Email:', ADMIN_EMAIL);

  try {
    // 1. Check if user exists in Supabase Auth
    const { data: existingUsers } = await supabase.auth.admin.listUsers();
    let userId = null;
    const existingUser = existingUsers?.users?.find(u => u.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase());

    if (existingUser) {
      console.log('ℹ️  Admin user already exists in Supabase Auth');
      userId = existingUser.id;
    } else {
      // Create new user in Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        email_confirm: true,
        user_metadata: {
          role: 'admin',
          username: ADMIN_USERNAME
        }
      });

      if (authError) {
        console.error('❌ Error creating admin user in Supabase Auth:', authError.message);
        process.exit(1);
      }

      userId = authData?.user?.id;
      console.log('✅ Admin user created in Supabase Auth');
    }

    if (!userId) {
      console.error('❌ Could not get admin user ID');
      process.exit(1);
    }

    console.log('   User ID:', userId);

    // 2. Check if profile exists in public.users table
    let existingProfile = null;
    try {
      existingProfile = await executeQuery(() =>
        supabase
          .from('users')
          .select('*')
          .eq('id', userId)
          .maybeSingle()
      );
    } catch (error) {
      console.log('ℹ️  Could not query users table:', error.message);
    }

    if (existingProfile) {
      // Update existing profile to ensure role is admin
      try {
        await executeQuery(() =>
          supabase
            .from('users')
            .update({ 
              role: 'admin',
              username: ADMIN_USERNAME
            })
            .eq('id', userId)
        );
        console.log('✅ Admin profile updated in users table');
      } catch (updateError) {
        console.error('⚠️  Warning: Could not update admin profile:', updateError.message);
      }
    } else {
      // Create profile in public.users table
      try {
        await executeQuery(() =>
          supabase
            .from('users')
            .insert({
              id: userId,
              role: 'admin',
              username: ADMIN_USERNAME
            })
        );
        console.log('✅ Admin profile created in users table');
      } catch (profileError) {
        console.error('⚠️  Warning: Could not create admin profile:', profileError.message);
        console.log('');
        console.log('ℹ️  The admin user exists in Supabase Auth and can login.');
        console.log('   The profile will be created automatically on first login.');
      }
    }

    console.log('');
    console.log('✅ Super Admin setup complete!');
    console.log('   Email:', ADMIN_EMAIL);
    console.log('   Username:', ADMIN_USERNAME);
    console.log('   Role: admin');
    console.log('');
    console.log('You can now login with these credentials.');
    process.exit(0);

  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
    console.error(error);
    process.exit(1);
  }
}

createAdmin();
