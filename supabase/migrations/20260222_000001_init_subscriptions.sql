create extension if not exists pgcrypto;

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists stores_owner_id_idx on public.stores (owner_id);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  store_id uuid references public.stores(id) on delete set null,
  plan_type text not null check (plan_type in ('free', 'medium', 'pro')),
  billing_cycle text not null check (billing_cycle in ('monthly', 'yearly')),
  status text not null default 'active' check (status in ('active', 'expired', 'canceled')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscriptions_user_id_idx on public.subscriptions (user_id);
create index if not exists subscriptions_store_id_idx on public.subscriptions (store_id);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  store_id uuid references public.stores(id) on delete set null,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  amount numeric(10, 2) not null,
  currency text not null default 'INR',
  status text not null check (status in ('pending', 'paid', 'failed')),
  gateway text not null default 'razorpay',
  razorpay_payment_id text unique,
  razorpay_order_id text,
  razorpay_event_id text,
  raw_event jsonb,
  captured_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payments_user_id_idx on public.payments (user_id);
create index if not exists payments_store_id_idx on public.payments (store_id);
create index if not exists payments_subscription_id_idx on public.payments (subscription_id);

create trigger stores_set_updated_at
before update on public.stores
for each row execute function set_updated_at();

create trigger subscriptions_set_updated_at
before update on public.subscriptions
for each row execute function set_updated_at();

create trigger payments_set_updated_at
before update on public.payments
for each row execute function set_updated_at();

alter table public.stores enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;

create policy "stores_select_own" on public.stores
for select using (auth.uid() = owner_id);

create policy "stores_insert_own" on public.stores
for insert with check (auth.uid() = owner_id);

create policy "stores_update_own" on public.stores
for update
using (auth.uid() = owner_id)
with check (
  auth.uid() = owner_id
  and status = (
    select s.status
    from public.stores s
    where s.id = stores.id
  )
);

create policy "subscriptions_select_own" on public.subscriptions
for select using (auth.uid() = user_id);

create policy "subscriptions_insert_pending" on public.subscriptions
for insert with check (auth.uid() = user_id and payment_status = 'pending');

create policy "subscriptions_update_own" on public.subscriptions
for update
using (auth.uid() = user_id)
with check (
  auth.uid() = user_id
  and status = (
    select s.status
    from public.subscriptions s
    where s.id = subscriptions.id
  )
  and payment_status = (
    select s.payment_status
    from public.subscriptions s
    where s.id = subscriptions.id
  )
);

create policy "payments_select_own" on public.payments
for select using (auth.uid() = user_id);

create or replace function public.request_subscription_action(
  action text,
  target_subscription_id uuid
)
returns table (id uuid, status text)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if action is null or action = '' then
    raise exception 'Action is required';
  end if;

  if not exists (
    select 1
    from public.subscriptions s
    where s.id = target_subscription_id
      and s.user_id = auth.uid()
  ) then
    raise exception 'Subscription not found';
  end if;

  if action = 'cancel' then
    update public.subscriptions
    set status = 'canceled'
    where id = target_subscription_id
      and user_id = auth.uid();
  elsif action = 'pause' then
    raise exception 'Pause is not supported yet';
  else
    raise exception 'Unsupported action';
  end if;

  return query
  select s.id, s.status
  from public.subscriptions s
  where s.id = target_subscription_id;
end;
$$;

grant execute on function public.request_subscription_action(text, uuid) to authenticated;
