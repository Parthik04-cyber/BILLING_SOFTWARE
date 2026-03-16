-- MongoDB to Supabase Migration
-- Creates users table and migration utilities

-- Note: This migration assumes you want to use custom auth instead of Supabase Auth
-- If you prefer Supabase Auth, you can skip this and use auth.users directly

-- Create users table (alternative to MongoDB users collection)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  role text not null default 'store' check (role in ('store', 'admin')),
  is_active boolean default true,
  email_verified boolean default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists users_email_idx on public.users (email);
create index if not exists users_role_idx on public.users (role);

-- Update trigger
create trigger users_set_updated_at
  before update on public.users
  for each row execute function set_updated_at();

-- Enable RLS
alter table public.users enable row level security;

-- RLS Policies
-- Users can read their own data
create policy "users_select_own" on public.users
  for select using (id = auth.uid() or id::text = current_setting('request.jwt.claims', true)::json->>'userId');

-- Only admins can create users (or use service role)
create policy "users_insert_admin" on public.users
  for insert with check (
    exists (
      select 1 from public.users
      where id = auth.uid()
      and role = 'admin'
    )
  );

-- Users can update their own data (except role)
create policy "users_update_own" on public.users
  for update using (
    id = auth.uid() or id::text = current_setting('request.jwt.claims', true)::json->>'userId'
  ) with check (
    -- Prevent role escalation
    role = (select role from public.users where id = users.id)
  );

-- Update stores table to reference public.users
-- Note: Run this after migrating data
-- alter table public.stores drop constraint stores_owner_id_fkey;
-- alter table public.stores add constraint stores_owner_id_fkey 
--   foreign key (owner_id) references public.users(id) on delete cascade;

-- Migration helper function
create or replace function migrate_user_from_mongo(
  p_email text,
  p_password_hash text,
  p_role text default 'store'
) returns uuid as $$
declare
  v_user_id uuid;
begin
  insert into public.users (email, password_hash, role, is_active, email_verified)
  values (p_email, p_password_hash, p_role, true, true)
  on conflict (email) do update
    set password_hash = excluded.password_hash,
        role = excluded.role,
        updated_at = now()
  returning id into v_user_id;
  
  return v_user_id;
end;
$$ language plpgsql security definer;

-- Comments
comment on table public.users is 'User accounts (migrated from MongoDB)';
comment on column public.users.password_hash is 'Bcrypt hashed password';
comment on column public.users.role is 'User role: store or admin';
comment on function migrate_user_from_mongo is 'Helper function to migrate users from MongoDB';
