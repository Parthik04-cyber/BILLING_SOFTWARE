-- AI Logs Table Migration
-- Stores all AI feature activity for monitoring, debugging, and cost control

-- Create ai_logs table
create table if not exists public.ai_logs (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references public.stores(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  feature_type text not null check (feature_type in ('insights', 'forecast', 'query', 'anomaly', 'upgrade_suggestion')),
  input_payload jsonb,
  output_payload jsonb,
  created_at timestamptz not null default now()
);

-- Create indexes for performance
create index if not exists ai_logs_store_id_idx on public.ai_logs (store_id);
create index if not exists ai_logs_user_id_idx on public.ai_logs (user_id);
create index if not exists ai_logs_feature_type_idx on public.ai_logs (feature_type);
create index if not exists ai_logs_created_at_idx on public.ai_logs (created_at desc);

-- Enable Row Level Security
alter table public.ai_logs enable row level security;

-- RLS Policies
create policy "ai_logs_select_own" on public.ai_logs
  for select using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
    )
  );

-- Allow insert for authenticated users with their store
create policy "ai_logs_insert_own" on public.ai_logs
  for insert with check (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
    )
  );

-- Admin can view all logs
create policy "ai_logs_admin_all" on public.ai_logs
  for all using (
    exists (
      select 1 from auth.users
      where id = auth.uid()
      and raw_user_meta_data->>'role' = 'admin'
    )
  );

-- Comment on table
comment on table public.ai_logs is 'Tracks all AI feature usage for monitoring and cost control';
comment on column public.ai_logs.feature_type is 'Type of AI feature: insights, forecast, query, anomaly, upgrade_suggestion';
comment on column public.ai_logs.input_payload is 'Input data sent to AI service';
comment on column public.ai_logs.output_payload is 'AI-generated response';
