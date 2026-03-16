# Supabase Tables - Status & Next Steps

## ✅ Tables Already Created in Supabase

Based on existing migrations:

1. **stores** - Store information with approval workflow
2. **subscriptions** - Subscription plans and trial management  
3. **payments** - Payment transactions and history
4. **auth.users** - User authentication (built-in Supabase table)

## ⚠️ Tables Still Needed for Full Functionality

These tables need to be created for the application to work fully:

### 1. customers
Customer records associated with stores.

```sql
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT NOT NULL,
  address TEXT,
  gstin TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX customers_store_id_idx ON public.customers(store_id);

CREATE TRIGGER customers_set_updated_at
BEFORE UPDATE ON public.customers
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "customers_select_own" ON public.customers
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = customers.store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "customers_insert_own" ON public.customers
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "customers_update_own" ON public.customers
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = customers.store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "customers_delete_own" ON public.customers
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = customers.store_id
    AND stores.owner_id = auth.uid()
  )
);
```

### 2. products
Product catalog for each store.

```sql
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  hsn_code TEXT,
  price NUMERIC(10, 2) NOT NULL,
  unit TEXT NOT NULL,
  tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX products_store_id_idx ON public.products(store_id);

CREATE TRIGGER products_set_updated_at
BEFORE UPDATE ON public.products
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "products_select_own" ON public.products
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = products.store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "products_insert_own" ON public.products
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "products_update_own" ON public.products
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = products.store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "products_delete_own" ON public.products
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = products.store_id
    AND stores.owner_id = auth.uid()
  )
);
```

### 3. invoices
Invoice records with items.

```sql
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL,
  invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE,
  
  -- Invoice items stored as JSONB array
  items JSONB NOT NULL,
  
  -- Calculated totals
  subtotal NUMERIC(10, 2) NOT NULL,
  tax_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(10, 2) NOT NULL,
  
  -- Payment tracking
  paid_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  balance NUMERIC(10, 2) NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'pending' 
    CHECK (payment_status IN ('pending', 'partial', 'paid')),
  
  notes TEXT,
  terms TEXT,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX invoices_store_id_idx ON public.invoices(store_id);
CREATE INDEX invoices_customer_id_idx ON public.invoices(customer_id);
CREATE INDEX invoices_invoice_number_idx ON public.invoices(invoice_number);
CREATE UNIQUE INDEX invoices_store_number_unique ON public.invoices(store_id, invoice_number);

CREATE TRIGGER invoices_set_updated_at
BEFORE UPDATE ON public.invoices
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "invoices_select_own" ON public.invoices
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = invoices.store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "invoices_insert_own" ON public.invoices
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "invoices_update_own" ON public.invoices
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = invoices.store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "invoices_delete_own" ON public.invoices
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = invoices.store_id
    AND stores.owner_id = auth.uid()
  )
);
```

### 4. invoice_counters
Auto-incrementing invoice numbers per store.

```sql
CREATE TABLE IF NOT EXISTS public.invoice_counters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL UNIQUE REFERENCES public.stores(id) ON DELETE CASCADE,
  prefix TEXT NOT NULL DEFAULT 'INV',
  current_number INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX invoice_counters_store_id_idx ON public.invoice_counters(store_id);

CREATE TRIGGER invoice_counters_set_updated_at
BEFORE UPDATE ON public.invoice_counters
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE public.invoice_counters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "invoice_counters_select_own" ON public.invoice_counters
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = invoice_counters.store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "invoice_counters_insert_own" ON public.invoice_counters
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "invoice_counters_update_own" ON public.invoice_counters
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = invoice_counters.store_id
    AND stores.owner_id = auth.uid()
  )
);
```

### 5. sales
Sales analytics and reporting.

```sql
CREATE TABLE IF NOT EXISTS public.sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  sale_date DATE NOT NULL DEFAULT CURRENT_DATE,
  amount NUMERIC(10, 2) NOT NULL,
  tax_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX sales_store_id_idx ON public.sales(store_id);
CREATE INDEX sales_sale_date_idx ON public.sales(sale_date);
CREATE INDEX sales_invoice_id_idx ON public.sales(invoice_id);

ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sales_select_own" ON public.sales
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = sales.store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "sales_insert_own" ON public.sales
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = store_id
    AND stores.owner_id = auth.uid()
  )
);
```

### 6. settings
Store-specific settings and configuration.

```sql
CREATE TABLE IF NOT EXISTS public.settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL UNIQUE REFERENCES public.stores(id) ON DELETE CASCADE,
  
  -- Business Information
  business_name TEXT,
  business_address TEXT,
  business_phone TEXT,
  business_email TEXT,
  gstin TEXT,
  
  -- Invoice Configuration
  invoice_prefix TEXT DEFAULT 'INV',
  invoice_terms TEXT,
  invoice_notes TEXT,
  
  -- Tax Configuration
  default_tax_rate NUMERIC(5, 2) DEFAULT 0,
  
  -- Notification Settings
  email_notifications BOOLEAN DEFAULT true,
  sms_notifications BOOLEAN DEFAULT false,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX settings_store_id_idx ON public.settings(store_id);

CREATE TRIGGER settings_set_updated_at
BEFORE UPDATE ON public.settings
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "settings_select_own" ON public.settings
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = settings.store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "settings_insert_own" ON public.settings
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = store_id
    AND stores.owner_id = auth.uid()
  )
);

CREATE POLICY "settings_update_own" ON public.settings
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = settings.store_id
    AND stores.owner_id = auth.uid()
  )
);
```

---

## How to Create These Tables

### Option 1: Via Supabase Dashboard (Recommended)

1. Go to your [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project
3. Navigate to **SQL Editor**
4. Copy and paste each table creation script above
5. Click **Run** for each script

### Option 2: Via Migration File

Create a new migration file:

```bash
# Create migration file
cd supabase/migrations
touch 20260223_002_create_remaining_tables.sql
```

Then copy all the SQL scripts above into this file and apply:

```bash
# Apply migrations (if using Supabase CLI)
supabase db push
```

### Option 3: Via Supabase CLI

If you have the Supabase CLI installed:

```bash
# Login
supabase login

# Link to your project
supabase link --project-ref YOUR_PROJECT_REF

# Apply migrations
supabase db push
```

---

## Verification Checklist

After creating tables, verify in Supabase Dashboard:

- [ ] customers table exists with RLS policies
- [ ] products table exists with RLS policies
- [ ] invoices table exists with RLS policies
- [ ] invoice_counters table exists with RLS policies
- [ ] sales table exists with RLS policies
- [ ] settings table exists with RLS policies

You can verify by going to:
**Table Editor** → Check each table → **RLS Policies** tab

---

## Next: Update Backend Code

Once tables are created, you'll need to:

1. **Refactor controllers** to use Supabase queries instead of Mongoose
2. **Re-enable routes** in `server.js` one by one
3. **Test each endpoint** thoroughly
4. See: `MONGODB_REMOVAL_SUMMARY.md` for detailed migration steps

---

## Quick Test Query

After creating tables, test in Supabase SQL Editor:

```sql
-- Test: See all tables
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public'
ORDER BY table_name;

-- Test: Check RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public';
```

---

## Support

- **Supabase Docs:** https://supabase.com/docs
- **SQL Reference:** https://supabase.com/docs/guides/database
- **RLS Guide:** https://supabase.com/docs/guides/auth/row-level-security
