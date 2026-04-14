-- Migration: Enforce unique email in users table (case-insensitive)
-- Date: 2026-03-17

-- Ensure email uniqueness regardless of case (A@x.com == a@x.com).
-- Note: If duplicates already exist by case, this index creation will fail
-- and those rows must be cleaned before rerunning migration.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique_ci_idx
  ON public.users ((lower(email)))
  WHERE email IS NOT NULL;
