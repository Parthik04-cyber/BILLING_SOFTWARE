-- Core Business Tables Migration
-- Creates tables for invoices, customers, products, and related entities

-- Customers Table
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  address text,
  gstin text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customers_store_id_idx on public.customers (store_id);
create index if not exists customers_email_idx on public.customers (email);

-- Products Table
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  description text,
  price numeric(10, 2) not null,
  stock_quantity integer default 0,
  sku text,
  hsn_code text,
  gst_rate numeric(5, 2) default 18.00,
  is_active boolean default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_store_id_idx on public.products (store_id);
create index if not exists products_sku_idx on public.products (sku);

-- Invoices Table
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  invoice_number text not null,
  invoice_date date not null default current_date,
  due_date date,
  subtotal numeric(10, 2) not null default 0,
  tax_amount numeric(10, 2) not null default 0,
  discount_amount numeric(10, 2) default 0,
  total_amount numeric(10, 2) not null,
  payment_status text not null default 'unpaid' check (payment_status in ('paid', 'unpaid', 'partial', 'overdue')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(store_id, invoice_number)
);

create index if not exists invoices_store_id_idx on public.invoices (store_id);
create index if not exists invoices_customer_id_idx on public.invoices (customer_id);
create index if not exists invoices_invoice_number_idx on public.invoices (invoice_number);
create index if not exists invoices_payment_status_idx on public.invoices (payment_status);
create index if not exists invoices_created_at_idx on public.invoices (created_at desc);

-- Invoice Items Table
create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  description text not null,
  quantity integer not null,
  unit_price numeric(10, 2) not null,
  gst_rate numeric(5, 2) default 18.00,
  amount numeric(10, 2) not null,
  created_at timestamptz not null default now()
);

create index if not exists invoice_items_invoice_id_idx on public.invoice_items (invoice_id);
create index if not exists invoice_items_product_id_idx on public.invoice_items (product_id);

-- Settings Table (per-store configuration)
create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade unique,
  business_name text,
  business_address text,
  business_phone text,
  business_email text,
  gstin text,
  logo_url text,
  invoice_prefix text default 'INV',
  invoice_starting_number integer default 1,
  terms_and_conditions text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists settings_store_id_idx on public.settings (store_id);

-- Update triggers
create trigger customers_set_updated_at
  before update on public.customers
  for each row execute function set_updated_at();

create trigger products_set_updated_at
  before update on public.products
  for each row execute function set_updated_at();

create trigger invoices_set_updated_at
  before update on public.invoices
  for each row execute function set_updated_at();

create trigger settings_set_updated_at
  before update on public.settings
  for each row execute function set_updated_at();

-- Enable RLS
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.settings enable row level security;

-- RLS Policies for Customers
create policy "customers_select_own" on public.customers
  for select using (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

create policy "customers_insert_own" on public.customers
  for insert with check (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

create policy "customers_update_own" on public.customers
  for update using (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

create policy "customers_delete_own" on public.customers
  for delete using (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

-- RLS Policies for Products
create policy "products_select_own" on public.products
  for select using (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

create policy "products_insert_own" on public.products
  for insert with check (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

create policy "products_update_own" on public.products
  for update using (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

create policy "products_delete_own" on public.products
  for delete using (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

-- RLS Policies for Invoices
create policy "invoices_select_own" on public.invoices
  for select using (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

create policy "invoices_insert_own" on public.invoices
  for insert with check (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

create policy "invoices_update_own" on public.invoices
  for update using (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

create policy "invoices_delete_own" on public.invoices
  for delete using (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

-- RLS Policies for Invoice Items
create policy "invoice_items_select_own" on public.invoice_items
  for select using (
    invoice_id in (
      select id from public.invoices 
      where store_id in (select id from public.stores where owner_id = auth.uid())
    )
  );

create policy "invoice_items_insert_own" on public.invoice_items
  for insert with check (
    invoice_id in (
      select id from public.invoices 
      where store_id in (select id from public.stores where owner_id = auth.uid())
    )
  );

create policy "invoice_items_update_own" on public.invoice_items
  for update using (
    invoice_id in (
      select id from public.invoices 
      where store_id in (select id from public.stores where owner_id = auth.uid())
    )
  );

create policy "invoice_items_delete_own" on public.invoice_items
  for delete using (
    invoice_id in (
      select id from public.invoices 
      where store_id in (select id from public.stores where owner_id = auth.uid())
    )
  );

-- RLS Policies for Settings
create policy "settings_select_own" on public.settings
  for select using (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

create policy "settings_insert_own" on public.settings
  for insert with check (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

create policy "settings_update_own" on public.settings
  for update using (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

-- Comments
comment on table public.customers is 'Customer information per store';
comment on table public.products is 'Product catalog per store';
comment on table public.invoices is 'Invoice records with GST calculation';
comment on table public.invoice_items is 'Line items for each invoice';
comment on table public.settings is 'Store-specific business settings';
