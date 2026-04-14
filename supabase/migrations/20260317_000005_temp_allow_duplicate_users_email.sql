-- TEMPORARY TEST MIGRATION: Allow duplicate emails in public.users
-- Date: 2026-03-17
-- IMPORTANT: This is for testing only. Re-add constraints after testing.

-- Drop case-insensitive unique email index added for strict uniqueness.
DROP INDEX IF EXISTS public.users_email_unique_ci_idx;

-- Drop the legacy unique constraint/index created by initial users schema.
ALTER TABLE IF EXISTS public.users
  DROP CONSTRAINT IF EXISTS users_email_key;

-- Keep users_email_idx as non-unique for lookup performance.
CREATE INDEX IF NOT EXISTS users_email_idx ON public.users (email);
