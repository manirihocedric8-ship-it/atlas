-- Atlas Store - Netlify Functions + Supabase Admin Credentials & Payments Migration
-- Project: xoigslxtypoxpvgxvocr
-- Non-destructive & idempotent. Does NOT drop, delete, truncate, or modify existing
-- products, categories, images, customers, or orders.

-- 1. Server-only table for scrypt-hashed admin username/password credentials (NO sign-in providers required)
--    RLS is enabled with zero browser policies: accessed ONLY by Netlify Functions via SUPABASE_SERVICE_ROLE_KEY.
CREATE TABLE IF NOT EXISTS public.admin_credentials (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  salt TEXT NOT NULL,
  hash_hex TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_credentials ENABLE ROW LEVEL SECURITY;

-- 2. Additive table for stateless Mobile Money tracking from Netlify Functions
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  reference TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('paypack', 'flutterwave')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('momo', 'airtel')),
  phone TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUCCESSFUL', 'FAILED')),
  provider_tx_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_tx_provider_id ON public.payment_transactions (provider_tx_id);
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
