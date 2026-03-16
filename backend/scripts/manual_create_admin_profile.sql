-- Manual Admin Profile Creation Script
-- Run this in Supabase Dashboard → SQL Editor if the automatic creation doesn't work
-- This script creates the admin user profile in the public.users table

-- ================================================================================
-- STEP 1: Find your admin user ID from auth.users
-- ================================================================================
-- Run this query first to get the admin user ID:
-- SELECT id, email, raw_user_meta_data FROM auth.users WHERE email = 'parthikchadotara@gmail.com';

-- ================================================================================
-- STEP 2: Insert admin profile into public.users table
-- ================================================================================
-- Replace 'YOUR_ADMIN_USER_ID_HERE' with the actual ID from Step 1

-- Option A: If you know the exact user ID (get it from Step 1)
-- INSERT INTO public.users (id, role, username)
-- VALUES ('YOUR_ADMIN_USER_ID_HERE', 'admin', 'Parthik')
-- ON CONFLICT (id) DO UPDATE SET role = 'admin', username = 'Parthik';

-- Option B: Automatic insert using subquery (preferred - run this)
INSERT INTO public.users (id, role, username)
SELECT 
  id,
  'admin' as role,
  'Parthik' as username
FROM auth.users
WHERE email = 'parthikchadotara@gmail.com'
ON CONFLICT (id) DO UPDATE 
SET 
  role = EXCLUDED.role,
  username = EXCLUDED.username;

-- ================================================================================
-- STEP 3: Verify the profile was created
-- ================================================================================
-- Run this to confirm:
-- SELECT u.id, u.role, u.username, au.email 
-- FROM public.users u
-- JOIN auth.users au ON au.id = u.id
-- WHERE au.email = 'parthikchadotara@gmail.com';

-- Expected result: One row showing admin role

-- ================================================================================
-- NOTES:
-- ================================================================================
-- 1. Make sure the public.users table exists before running this
-- 2. If you get an RLS policy error, you may need to temporarily disable RLS:
--    ALTER TABLE public.users DISABLE ROW LEVEL SECURITY;
--    (Then re-enable after: ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;)
-- 3. The admin user must already exist in Supabase Auth (auth.users table)
--    Create it via: Supabase Dashboard → Authentication → Users → Add User
