-- Migration: Fix users table insert RLS for Supabase Auth profile creation
-- Date: 2026-03-17

-- Keep existing policies and add self-insert policy for authenticated users.
-- This allows profile creation only when the row ID matches the authenticated user ID.

ALTER TABLE IF EXISTS public.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_insert_own" ON public.users;
CREATE POLICY "users_insert_own" ON public.users
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND id = auth.uid()
  );

-- Optional temporary testing policy (DO NOT keep in production):
-- CREATE POLICY "users_insert_public_test" ON public.users
--   FOR INSERT
--   TO public
--   WITH CHECK (true);

-- Optional temporary RLS disable for testing only (re-enable immediately after test):
-- ALTER TABLE public.users DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
