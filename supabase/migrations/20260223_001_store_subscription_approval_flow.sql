-- Migration: Store Subscription Approval Flow with Trial & Paid Plans
-- Date: 2026-02-23
-- Description: Implements complete store activation workflow with free trial and paid plan approval

-- 1. ALTER STORES TABLE - Add approval workflow fields
ALTER TABLE IF EXISTS public.stores
ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'pending' 
  CHECK (payment_status IN ('pending', 'paid', 'failed')),
ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'pending' 
  CHECK (approval_status IN ('pending', 'approved', 'rejected')),
ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT FALSE;

-- Create indexes for approval workflow queries
CREATE INDEX IF NOT EXISTS stores_approval_status_idx ON public.stores(approval_status);
CREATE INDEX IF NOT EXISTS stores_payment_status_idx ON public.stores(payment_status);
CREATE INDEX IF NOT EXISTS stores_is_active_idx ON public.stores(is_active);

-- 2. CREATE SUBSCRIPTIONS TABLE
-- Each store has exactly ONE subscription (UNIQUE constraint on store_id)
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL UNIQUE REFERENCES public.stores(id) ON DELETE CASCADE,
  
  -- Plan Information
  plan_type TEXT NOT NULL CHECK (plan_type IN ('free', 'medium', 'pro')),
  billing_cycle TEXT CHECK (billing_cycle IN ('monthly', 'yearly')),
  
  -- Free Plan (Trial) Fields - populated ONLY for plan_type='free'
  trial_start_time TIMESTAMPTZ,
  trial_end_time TIMESTAMPTZ,
  
  -- Paid Plan Fields - populated ONLY for plan_type='medium' or 'pro'
  subscription_start_date TIMESTAMPTZ,
  subscription_end_date TIMESTAMPTZ,
  
  -- Approval & Payment Workflow
  payment_status TEXT NOT NULL DEFAULT 'pending' 
    CHECK (payment_status IN ('pending', 'paid', 'failed')),
  approval_status TEXT NOT NULL DEFAULT 'pending' 
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  
  -- For rejected subscriptions
  rejection_reason TEXT,
  
  -- Payment reference
  latest_payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL,
  
  -- Metadata
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for subscription queries
CREATE INDEX IF NOT EXISTS subscriptions_store_id_idx ON public.subscriptions(store_id);
CREATE INDEX IF NOT EXISTS subscriptions_plan_type_idx ON public.subscriptions(plan_type);
CREATE INDEX IF NOT EXISTS subscriptions_approval_idx 
  ON public.subscriptions(payment_status, approval_status);
CREATE INDEX IF NOT EXISTS subscriptions_trial_end_idx ON public.subscriptions(trial_end_time) 
  WHERE plan_type = 'free' AND is_active = TRUE;
CREATE INDEX IF NOT EXISTS subscriptions_end_date_idx ON public.subscriptions(subscription_end_date) 
  WHERE plan_type IN ('medium', 'pro') AND is_active = TRUE;

-- 3. CREATE TRIGGER for subscriptions updated_at
CREATE TRIGGER subscriptions_set_updated_at
BEFORE UPDATE ON public.subscriptions
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- 4. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

-- 5. CREATE RLS POLICIES FOR SUBSCRIPTIONS
-- Users can select their own store's subscription
CREATE POLICY IF NOT EXISTS "subscriptions_select_own" ON public.subscriptions
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = subscriptions.store_id
    AND stores.owner_id = auth.uid()
  )
);

-- Users can insert subscriptions for their own stores
CREATE POLICY IF NOT EXISTS "subscriptions_insert_own" ON public.subscriptions
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = store_id
    AND stores.owner_id = auth.uid()
  )
);

-- Users can update subscriptions for their own stores
CREATE POLICY IF NOT EXISTS "subscriptions_update_own" ON public.subscriptions
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = subscriptions.store_id
    AND stores.owner_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.stores
    WHERE stores.id = subscriptions.store_id
    AND stores.owner_id = auth.uid()
  )
);

-- 6. HELPER FUNCTIONS FOR SUBSCRIPTION CHECKS

-- Function: Check if a subscription is expired
CREATE OR REPLACE FUNCTION public.is_subscription_expired(subscription_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan_type TEXT;
  v_trial_end TIMESTAMPTZ;
  v_subscription_end TIMESTAMPTZ;
BEGIN
  SELECT plan_type, trial_end_time, subscription_end_date
  INTO v_plan_type, v_trial_end, v_subscription_end
  FROM subscriptions
  WHERE id = subscription_id;

  IF v_plan_type = 'free' THEN
    -- Trial expired if trial_end_time is in the past
    RETURN v_trial_end IS NOT NULL AND v_trial_end <= NOW();
  ELSE
    -- Paid plan expired if subscription_end_date is in the past
    RETURN v_subscription_end IS NOT NULL AND v_subscription_end <= NOW();
  END IF;
END;
$$;

-- Function: Check if subscription is valid and accessible
CREATE OR REPLACE FUNCTION public.can_access_store(store_id UUID, user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_active BOOLEAN;
  v_payment_status TEXT;
  v_approval_status TEXT;
  v_is_expired BOOLEAN;
  v_subscription_id UUID;
BEGIN
  -- Check if user owns the store
  IF NOT EXISTS (
    SELECT 1 FROM stores WHERE id = store_id AND owner_id = user_id
  ) THEN
    RETURN FALSE;
  END IF;

  -- Get subscription details
  SELECT 
    s.id, s.is_active, s.payment_status, s.approval_status
  INTO 
    v_subscription_id, v_is_active, v_payment_status, v_approval_status
  FROM subscriptions s
  WHERE s.store_id = store_id;

  -- Must have a subscription
  IF v_subscription_id IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Check if expired
  v_is_expired := is_subscription_expired(v_subscription_id);
  IF v_is_expired THEN
    RETURN FALSE;
  END IF;

  -- Check status conditions
  RETURN v_is_active 
    AND v_payment_status = 'paid' 
    AND v_approval_status = 'approved';
END;
$$;

-- Function: Get subscription status for diagnostics
CREATE OR REPLACE FUNCTION public.get_subscription_status(store_id UUID, user_id UUID)
RETURNS TABLE (
  status TEXT,
  reason TEXT,
  can_access BOOLEAN,
  is_expired BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_active BOOLEAN;
  v_payment_status TEXT;
  v_approval_status TEXT;
  v_plan_type TEXT;
  v_subscription_id UUID;
  v_can_access BOOLEAN;
  v_is_expired BOOLEAN;
  v_reason TEXT;
  v_status TEXT;
BEGIN
  -- Check ownership
  IF NOT EXISTS (
    SELECT 1 FROM stores WHERE id = store_id AND owner_id = user_id
  ) THEN
    status := 'unauthorized';
    reason := 'Store does not exist or you do not own it';
    can_access := FALSE;
    is_expired := FALSE;
    RETURN NEXT;
    RETURN;
  END IF;

  -- Get subscription info
  SELECT 
    s.id, s.is_active, s.payment_status, s.approval_status, s.plan_type
  INTO 
    v_subscription_id, v_is_active, v_payment_status, v_approval_status, v_plan_type
  FROM subscriptions s
  WHERE s.store_id = store_id;

  IF v_subscription_id IS NULL THEN
    status := 'no_subscription';
    reason := 'No subscription found for this store';
    can_access := FALSE;
    is_expired := FALSE;
    RETURN NEXT;
    RETURN;
  END IF;

  -- Check if expired
  v_is_expired := is_subscription_expired(v_subscription_id);
  IF v_is_expired THEN
    status := 'expired';
    IF v_plan_type = 'free' THEN
      reason := 'Trial period has expired';
    ELSE
      reason := v_plan_type || ' plan subscription has expired';
    END IF;
    can_access := FALSE;
    is_expired := TRUE;
    RETURN NEXT;
    RETURN;
  END IF;

  -- Check payment status
  IF v_payment_status = 'pending' THEN
    status := 'payment_pending';
    reason := 'Payment is still pending';
    can_access := FALSE;
    is_expired := FALSE;
    RETURN NEXT;
    RETURN;
  END IF;

  IF v_payment_status = 'failed' THEN
    status := 'payment_failed';
    reason := 'Payment has failed';
    can_access := FALSE;
    is_expired := FALSE;
    RETURN NEXT;
    RETURN;
  END IF;

  -- Check approval status
  IF v_approval_status = 'pending' THEN
    status := 'awaiting_approval';
    reason := 'Your subscription is awaiting admin approval';
    can_access := FALSE;
    is_expired := FALSE;
    RETURN NEXT;
    RETURN;
  END IF;

  IF v_approval_status = 'rejected' THEN
    status := 'rejected';
    reason := 'Your subscription request was rejected';
    can_access := FALSE;
    is_expired := FALSE;
    RETURN NEXT;
    RETURN;
  END IF;

  -- Check if is_active
  IF NOT v_is_active THEN
    status := 'inactive';
    reason := 'Subscription is inactive';
    can_access := FALSE;
    is_expired := FALSE;
    RETURN NEXT;
    RETURN;
  END IF;

  -- All checks passed
  status := 'active';
  reason := v_plan_type || ' plan is active and accessible';
  can_access := TRUE;
  is_expired := FALSE;
  RETURN NEXT;
END;
$$;

-- 7. GRANT PERMISSIONS
GRANT EXECUTE ON FUNCTION public.is_subscription_expired(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_store(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_subscription_status(UUID, UUID) TO authenticated;
