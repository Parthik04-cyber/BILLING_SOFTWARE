#!/usr/bin/env node
require('dotenv').config({ path: __dirname + '/../.env' });
const bcrypt = require('bcryptjs');
const { supabase, executeQuery } = require('../config/supabase');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME;

async function createAdmin() {
  try {
    console.log('Creating admin user:', ADMIN_EMAIL);

    // Check if user already exists
    const existing = await executeQuery(() =>
      supabase
        .from('users')
        .select('*')
        .eq('email', ADMIN_EMAIL.toLowerCase())
        .maybeSingle()
    );

    if (existing) {
      console.log('ℹ️  Admin user already exists');
      process.exit(0);
    }

    // Hash password
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

    // Create admin user
    const user = await executeQuery(() =>
      supabase
        .from('users')
        .insert({
          email: ADMIN_EMAIL.toLowerCase(),
          password_hash: passwordHash,
          username: ADMIN_USERNAME,
          role: 'admin',
          is_active: true,
          email_verified: true
        })
        .select()
        .single()
    );

    console.log('✅ Admin user created successfully');
    console.log('Email:', ADMIN_EMAIL);
    console.log('Username:', ADMIN_USERNAME);
    process.exit(0);
  } catch (error) {
    console.error('❌ Error creating admin user:', error.message);
    process.exit(1);
  }
}

createAdmin();
