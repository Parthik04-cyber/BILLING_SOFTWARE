#!/usr/bin/env node
/**
 * Setup Guide - Instructions to create users table in Supabase
 */

require('dotenv').config({ path: __dirname + '/../.env' });
const fs = require('fs');
const path = require('path');

console.log(`
╔════════════════════════════════════════════════════════════════╗
║           SUPABASE DATABASE SETUP REQUIRED                    ║
╚════════════════════════════════════════════════════════════════╝

⚠️  The application needs the 'users' table created in Supabase.

📋 HOW TO SETUP:
─────────────────

1. Go to your Supabase Dashboard:
   https://supabase.com/dashboard

2. Select your project

3. In the left sidebar, click "SQL Editor"

4. Click "New Query" and copy-paste THIS SQL:

─────────────────────────────────────────────────────────────────
`);

// Read and display the create users table migration
const migrationFile = path.join(__dirname, '../..', 'supabase/migrations/20260302_000003_create_users_table.sql');

try {
  const sql = fs.readFileSync(migrationFile, 'utf-8');
  console.log(sql);
} catch (err) {
  console.log('-- Create extension if not exists');
  console.log('create extension if not exists pgcrypto;\n');
  
  console.log('-- Create set_updated_at function');
  console.log(`create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;\n`);
  
  console.log('-- Create users table');
  console.log(`create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  username text,
  role text not null default 'store' check (role in ('store', 'admin')),
  is_active boolean default true,
  email_verified boolean default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);\n`);
  
  console.log('-- Create indexes');
  console.log('create index if not exists users_email_idx on public.users (email);');
  console.log('create index if not exists users_role_idx on public.users (role);\n');
  
  console.log('-- Create trigger');
  console.log(`create trigger if not exists users_set_updated_at
  before update on public.users
  for each row execute function set_updated_at();`);
}

console.log(`
─────────────────────────────────────────────────────────────────

5. Click "Run" (or press Ctrl+Enter)

6. Once complete, the application will work!

✅ After setup, you can login with:
   Email: parthikchadotara@gmail.com
   Password: Khushi1408

📞 If you need help:
   - Check the Supabase dashboard for any SQL errors
   - Make sure you're using the correct Supabase project
   - Verify your SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env

`);

process.exit(0);
