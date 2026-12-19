-- Atlas Store - Non-Destructive Optimization, Storage & Security Migration
-- Project: xoigslxtypoxpvgxvocr
-- Safe to re-run (idempotent). Does NOT drop, delete, truncate, or duplicate any records.
-- Preserves all 78 existing products, 20 categories, IDs, SKUs, prices, and relationships.

-- 1. Sync stale denormalized products.category_name from authoritative categories.name
--    (Fixes prod-1797238307097-rein and any future renamed categories)
UPDATE public.products p
SET category_name = c.name,
    updated_at = NOW()
FROM public.categories c
WHERE p.category_id = c.id
  AND (p.category_name IS DISTINCT FROM c.name);

-- 2. Add optional storefront/inventory columns to public.products (additive only)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS barcode TEXT,
  ADD COLUMN IF NOT EXISTS brand TEXT DEFAULT 'Atlas',
  ADD COLUMN IF NOT EXISTS purchase_cost NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS stock_quantity INTEGER DEFAULT 10,
  ADD COLUMN IF NOT EXISTS min_stock_level INTEGER DEFAULT 3,
  ADD COLUMN IF NOT EXISTS is_featured INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_active INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS weight_kg NUMERIC DEFAULT 1,
  ADD COLUMN IF NOT EXISTS delivery_category TEXT DEFAULT 'auto',
  ADD COLUMN IF NOT EXISTS delivery_vehicle_override TEXT;

-- 3. Create missing optional operational tables (additive only)
CREATE TABLE IF NOT EXISTS public.wholesale_stores (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_name TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  logo_url TEXT,
  banner_url TEXT,
  description TEXT,
  is_active INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cart_notifications (
  id TEXT PRIMARY KEY,
  product_id TEXT,
  product_name TEXT NOT NULL,
  product_price NUMERIC DEFAULT 0,
  quantity INTEGER DEFAULT 1,
  customer_session TEXT,
  is_read INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_notifications (
  id TEXT PRIMARY KEY,
  order_id TEXT,
  order_number TEXT,
  customer_name TEXT,
  total_amount NUMERIC DEFAULT 0,
  is_read INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.page_views (
  id TEXT PRIMARY KEY,
  visitor_id TEXT,
  page_path TEXT DEFAULT '/',
  device_type TEXT DEFAULT 'desktop',
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Performance indexes for fast storefront & admin queries
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products (category_id);
CREATE INDEX IF NOT EXISTS idx_products_created_at_desc ON public.products (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON public.categories (parent_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at_desc ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON public.orders (order_number);
CREATE INDEX IF NOT EXISTS idx_page_views_created_at_desc ON public.page_views (created_at DESC);

-- 5. Create public Storage bucket for product & brand images (5 MB max, images only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

-- Helper function to check verified staff/admin role in public.users
CREATE OR REPLACE FUNCTION public.is_atlas_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE lower(u.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      AND lower(u.role) IN ('admin', 'manager', 'staff')
      AND coalesce(u.is_active, 1) = 1
  );
$$;

CREATE OR REPLACE FUNCTION public.is_atlas_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE lower(u.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      AND lower(u.role) IN ('admin', 'manager')
      AND coalesce(u.is_active, 1) = 1
  );
$$;

-- 6. Enable Row Level Security (RLS) on all tables
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wholesale_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_views ENABLE ROW LEVEL SECURITY;

-- 7. Public catalog read policies (storefront loads fast without login)
DROP POLICY IF EXISTS "public_read_products" ON public.products;
CREATE POLICY "public_read_products" ON public.products FOR SELECT USING (true);

DROP POLICY IF EXISTS "staff_write_products" ON public.products;
CREATE POLICY "staff_write_products" ON public.products
  FOR ALL TO authenticated
  USING (public.is_atlas_staff())
  WITH CHECK (public.is_atlas_staff());

DROP POLICY IF EXISTS "public_read_categories" ON public.categories;
CREATE POLICY "public_read_categories" ON public.categories FOR SELECT USING (true);

DROP POLICY IF EXISTS "admin_write_categories" ON public.categories;
CREATE POLICY "admin_write_categories" ON public.categories
  FOR ALL TO authenticated
  USING (public.is_atlas_admin())
  WITH CHECK (public.is_atlas_admin());

DROP POLICY IF EXISTS "public_read_promotions" ON public.promotions;
CREATE POLICY "public_read_promotions" ON public.promotions FOR SELECT USING (true);

DROP POLICY IF EXISTS "admin_write_promotions" ON public.promotions;
CREATE POLICY "admin_write_promotions" ON public.promotions
  FOR ALL TO authenticated
  USING (public.is_atlas_admin())
  WITH CHECK (public.is_atlas_admin());

DROP POLICY IF EXISTS "public_read_business_settings" ON public.business_settings;
CREATE POLICY "public_read_business_settings" ON public.business_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "admin_write_business_settings" ON public.business_settings;
CREATE POLICY "admin_write_business_settings" ON public.business_settings
  FOR ALL TO authenticated
  USING (public.is_atlas_admin())
  WITH CHECK (public.is_atlas_admin());

DROP POLICY IF EXISTS "public_read_wholesale_stores" ON public.wholesale_stores;
CREATE POLICY "public_read_wholesale_stores" ON public.wholesale_stores FOR SELECT USING (true);

DROP POLICY IF EXISTS "admin_write_wholesale_stores" ON public.wholesale_stores;
CREATE POLICY "admin_write_wholesale_stores" ON public.wholesale_stores
  FOR ALL TO authenticated
  USING (public.is_atlas_admin())
  WITH CHECK (public.is_atlas_admin());

-- 8. Guest checkout & inquiry submission (INSERT allowed; SELECT restricted to staff/admins)
DROP POLICY IF EXISTS "guest_insert_orders" ON public.orders;
CREATE POLICY "guest_insert_orders" ON public.orders FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "staff_manage_orders" ON public.orders;
CREATE POLICY "staff_manage_orders" ON public.orders
  FOR ALL TO authenticated
  USING (public.is_atlas_staff())
  WITH CHECK (public.is_atlas_staff());

DROP POLICY IF EXISTS "guest_insert_order_items" ON public.order_items;
CREATE POLICY "guest_insert_order_items" ON public.order_items FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "staff_manage_order_items" ON public.order_items;
CREATE POLICY "staff_manage_order_items" ON public.order_items
  FOR ALL TO authenticated
  USING (public.is_atlas_staff())
  WITH CHECK (public.is_atlas_staff());

DROP POLICY IF EXISTS "guest_insert_inquiries" ON public.inquiries;
CREATE POLICY "guest_insert_inquiries" ON public.inquiries FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "staff_manage_inquiries" ON public.inquiries;
CREATE POLICY "staff_manage_inquiries" ON public.inquiries
  FOR ALL TO authenticated
  USING (public.is_atlas_staff())
  WITH CHECK (public.is_atlas_staff());

DROP POLICY IF EXISTS "guest_insert_customers" ON public.customers;
CREATE POLICY "guest_insert_customers" ON public.customers FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "staff_manage_customers" ON public.customers;
CREATE POLICY "staff_manage_customers" ON public.customers
  FOR ALL TO authenticated
  USING (public.is_atlas_staff())
  WITH CHECK (public.is_atlas_staff());

DROP POLICY IF EXISTS "guest_insert_cart_notifications" ON public.cart_notifications;
CREATE POLICY "guest_insert_cart_notifications" ON public.cart_notifications FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "staff_manage_cart_notifications" ON public.cart_notifications;
CREATE POLICY "staff_manage_cart_notifications" ON public.cart_notifications
  FOR ALL TO authenticated
  USING (public.is_atlas_staff())
  WITH CHECK (public.is_atlas_staff());

DROP POLICY IF EXISTS "guest_insert_order_notifications" ON public.order_notifications;
CREATE POLICY "guest_insert_order_notifications" ON public.order_notifications FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "staff_manage_order_notifications" ON public.order_notifications;
CREATE POLICY "staff_manage_order_notifications" ON public.order_notifications
  FOR ALL TO authenticated
  USING (public.is_atlas_staff())
  WITH CHECK (public.is_atlas_staff());

DROP POLICY IF EXISTS "guest_insert_page_views" ON public.page_views;
CREATE POLICY "guest_insert_page_views" ON public.page_views FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "staff_read_page_views" ON public.page_views;
CREATE POLICY "staff_read_page_views" ON public.page_views
  FOR SELECT TO authenticated
  USING (public.is_atlas_staff());

-- 9. Internal operations restricted strictly to verified staff/admins
DROP POLICY IF EXISTS "staff_manage_suppliers" ON public.suppliers;
CREATE POLICY "staff_manage_suppliers" ON public.suppliers
  FOR ALL TO authenticated
  USING (public.is_atlas_staff())
  WITH CHECK (public.is_atlas_staff());

DROP POLICY IF EXISTS "staff_manage_purchase_orders" ON public.purchase_orders;
CREATE POLICY "staff_manage_purchase_orders" ON public.purchase_orders
  FOR ALL TO authenticated
  USING (public.is_atlas_staff())
  WITH CHECK (public.is_atlas_staff());

DROP POLICY IF EXISTS "staff_manage_inventory_movements" ON public.inventory_movements;
CREATE POLICY "staff_manage_inventory_movements" ON public.inventory_movements
  FOR ALL TO authenticated
  USING (public.is_atlas_staff())
  WITH CHECK (public.is_atlas_staff());

DROP POLICY IF EXISTS "staff_read_audit_logs" ON public.audit_logs;
CREATE POLICY "staff_read_audit_logs" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.is_atlas_admin());

DROP POLICY IF EXISTS "staff_insert_audit_logs" ON public.audit_logs;
CREATE POLICY "staff_insert_audit_logs" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_atlas_staff());

DROP POLICY IF EXISTS "user_read_own_profile_or_admin" ON public.users;
CREATE POLICY "user_read_own_profile_or_admin" ON public.users
  FOR SELECT TO authenticated
  USING (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) OR public.is_atlas_admin());

DROP POLICY IF EXISTS "admin_manage_users" ON public.users;
CREATE POLICY "admin_manage_users" ON public.users
  FOR ALL TO authenticated
  USING (public.is_atlas_admin())
  WITH CHECK (public.is_atlas_admin());

-- 10. Storage RLS policies for product-images bucket
DROP POLICY IF EXISTS "public_read_product_images" ON storage.objects;
CREATE POLICY "public_read_product_images" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "staff_upload_product_images" ON storage.objects;
CREATE POLICY "staff_upload_product_images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND public.is_atlas_staff());

DROP POLICY IF EXISTS "staff_update_product_images" ON storage.objects;
CREATE POLICY "staff_update_product_images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images' AND public.is_atlas_staff())
  WITH CHECK (bucket_id = 'product-images' AND public.is_atlas_staff());

DROP POLICY IF EXISTS "admin_delete_product_images" ON storage.objects;
CREATE POLICY "admin_delete_product_images" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'product-images' AND public.is_atlas_admin());

-- 11. Safely add tables to Supabase Realtime publication
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'products',
    'categories',
    'orders',
    'business_settings',
    'wholesale_stores',
    'cart_notifications',
    'order_notifications'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;
