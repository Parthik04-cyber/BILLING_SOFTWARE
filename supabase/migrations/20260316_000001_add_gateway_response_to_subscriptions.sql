-- Migration: add missing payment gateway response column to subscriptions
-- Date: 2026-03-16

ALTER TABLE IF EXISTS public.subscriptions
ADD COLUMN IF NOT EXISTS gateway_response JSONB;