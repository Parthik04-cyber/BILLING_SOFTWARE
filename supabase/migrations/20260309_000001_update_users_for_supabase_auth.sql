-- Update users table to work with Supabase Auth
-- This migration makes the users table a profile table (no passwords stored)
-- Passwords are managed by Supabase Auth (auth.users table)

-- Make password_hash nullable (since we use Supabase Auth for passwords)
ALTER TABLE public.users 
ALTER COLUMN password_hash DROP NOT NULL;

-- Add a comment to clarify the table's purpose
COMMENT ON TABLE public.users IS 'User profiles (auth handled by Supabase Auth)';
COMMENT ON COLUMN public.users.password_hash IS 'DEPRECATED: Use Supabase Auth instead. This column is kept for backward compatibility but should be NULL.';

-- Optionally, you can drop the password_hash column entirely if you're sure you don't need it:
-- ALTER TABLE public.users DROP COLUMN IF EXISTS password_hash;

-- Ensure we have the columns needed for profiles
DO $$ 
BEGIN
  -- Add username column if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'users' AND column_name = 'username') THEN
    ALTER TABLE public.users ADD COLUMN username text;
  END IF;

  -- Add full_name column if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'users' AND column_name = 'full_name') THEN
    ALTER TABLE public.users ADD COLUMN full_name text;
  END IF;
END $$;

-- Update RLS policies to allow service role to insert profiles
-- This allows the backend to create profiles automatically during login

-- Drop old insert policy if it exists
DROP POLICY IF EXISTS "users_insert_admin" ON public.users;

-- Create new insert policy that allows service role
CREATE POLICY "users_insert_service_role" ON public.users
  FOR INSERT WITH CHECK (
    -- Allow service role (backend) to insert
    current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
    OR
    -- Allow admins to insert
    exists (
      select 1 from public.users
      where id = auth.uid()
      and role = 'admin'
    )
  );

-- Add policy for service role to update
DROP POLICY IF EXISTS "users_update_service_role" ON public.users;

CREATE POLICY "users_update_service_role" ON public.users
  FOR UPDATE USING (
    -- Service role can update any user
    current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
    OR
    -- Users can update their own data
    id = auth.uid() 
    OR 
    id::text = current_setting('request.jwt.claims', true)::json->>'userId'
  ) WITH CHECK (
    -- Prevent role escalation (unless service role)
    current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
    OR
    role = (select role from public.users where id = users.id)
  );

-- Add comment
COMMENT ON POLICY "users_insert_service_role" ON public.users IS 
  'Allows backend service role to automatically create user profiles during login';
