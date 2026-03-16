-- Migration: Harden subscription payment and activation flow
-- Date: 2026-03-17

-- Ensure subscriptions has payment workflow columns across all environments.
ALTER TABLE IF EXISTS public.subscriptions
ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'pending'
  CHECK (payment_status IN ('pending', 'paid', 'failed')),
ADD COLUMN IF NOT EXISTS payment_gateway TEXT,
ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS transaction_id TEXT;

-- Keep payment gateway response column for compatibility with existing backend flow.
ALTER TABLE IF EXISTS public.subscriptions
ADD COLUMN IF NOT EXISTS gateway_response JSONB;

-- Ensure payment transaction IDs remain globally unique in payments table.
CREATE UNIQUE INDEX IF NOT EXISTS payments_razorpay_payment_id_uniq
  ON public.payments (razorpay_payment_id)
  WHERE razorpay_payment_id IS NOT NULL;

-- Guardrail trigger to prevent duplicate pending/active subscription requests per store.
CREATE OR REPLACE FUNCTION public.prevent_duplicate_subscription_requests()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.store_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.subscriptions s
    WHERE s.store_id = NEW.store_id
      AND s.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND s.approval_status IN ('pending', 'approved')
      AND s.payment_status IN ('pending', 'paid')
  ) THEN
    RAISE EXCEPTION 'A pending or active paid subscription already exists for this store';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS subscriptions_prevent_duplicate_requests ON public.subscriptions;

CREATE TRIGGER subscriptions_prevent_duplicate_requests
BEFORE INSERT OR UPDATE ON public.subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.prevent_duplicate_subscription_requests();
