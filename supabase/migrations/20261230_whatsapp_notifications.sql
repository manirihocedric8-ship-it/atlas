-- Lambert Wamamaye Shop / Atlas Store - WhatsApp Business Cloud API Notification Tracking
-- Project: xoigslxtypoxpvgxvocr
-- Non-destructive & idempotent. Does NOT drop, delete, truncate, or modify existing
-- products, categories, images, customers, or orders.

-- Server-only table for idempotent WhatsApp order notification tracking & duplicate prevention.
-- RLS is enabled with zero browser policies: accessed ONLY by serverless functions via SUPABASE_SERVICE_ROLE_KEY.
CREATE TABLE IF NOT EXISTS public.whatsapp_notifications (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('admin', 'customer')),
  recipient_phone TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'meta_cloud_api',
  status TEXT NOT NULL CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  message_id TEXT,
  error_message TEXT,
  attempts INTEGER NOT NULL DEFAULT 1,
  payload_preview TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT whatsapp_notifications_order_recipient_unique UNIQUE (order_id, recipient_type)
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_notifications_order_id
  ON public.whatsapp_notifications (order_id);

CREATE INDEX IF NOT EXISTS idx_whatsapp_notifications_status_created
  ON public.whatsapp_notifications (status, created_at DESC);

ALTER TABLE public.whatsapp_notifications ENABLE ROW LEVEL SECURITY;
