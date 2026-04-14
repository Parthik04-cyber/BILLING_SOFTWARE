-- Migration: Enforce globally unique UTR across subscription and payment records
-- Date: 2026-03-17

-- UTR is stored in subscriptions.transaction_id for manual UPI submissions.
CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_transaction_id_uniq
  ON public.subscriptions (transaction_id)
  WHERE transaction_id IS NOT NULL;

-- Keep payment UTR unique as well for audit table compatibility.
CREATE UNIQUE INDEX IF NOT EXISTS payments_razorpay_payment_id_uniq
  ON public.payments (razorpay_payment_id)
  WHERE razorpay_payment_id IS NOT NULL;
