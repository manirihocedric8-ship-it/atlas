import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

interface SupabaseConfigFile {
  projectName?: string;
  projectId?: string;
  url?: string;
  restUrl?: string;
  publishableKey?: string;
}

function normalizeSupabaseUrl(rawUrl: string): string {
  return rawUrl
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

function loadSupabaseFileConfig(): SupabaseConfigFile {
  try {
    const configPath = path.resolve(process.cwd(), 'supabase-config.json');
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf8');
      return JSON.parse(raw) as SupabaseConfigFile;
    }
  } catch {
    // Ignore file config read errors
  }
  return {};
}

const fileConfig = loadSupabaseFileConfig();

const rawUrl = process.env.SUPABASE_URL || fileConfig.url || fileConfig.restUrl || '';
const SUPABASE_URL = normalizeSupabaseUrl(rawUrl);
const SUPABASE_KEY = (
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  fileConfig.publishableKey ||
  ''
).trim();

let serverSupabase: SupabaseClient | null = null;

export function getServerSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  if (!serverSupabase) {
    serverSupabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }
  return serverSupabase;
}

export interface SupabaseOrderRecord {
  id: string;
  order_number: string;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  delivery_address: string | null;
  district: string | null;
  order_type: string;
  payment_method: string;
  payment_status: string;
  order_status: string;
  subtotal: number;
  discount_amount: number;
  delivery_fee: number;
  tax_amount: number;
  total_amount: number;
  amount_paid: number;
  notes: string;
  tracking_stage?: string;
  tracking_notes?: string | null;
  tracking_updated_at?: string | null;
  created_by: string;
  checkout_date?: string;
  created_at: string;
}

export interface SupabaseOrderItemRecord {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  product_sku: string;
  quantity: number;
  unit_price: number;
  unit_cost: number;
  total_price: number;
}

export interface SupabaseCustomerRecord {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  district: string | null;
  total_spent: number;
  order_count: number;
  loyalty_points: number;
  notes?: string | null;
  created_at: string;
}

export interface SupabaseSyncResult {
  synced: boolean;
  error?: string;
  code?: string;
}

export async function syncCheckoutToSupabase(payload: {
  order: SupabaseOrderRecord;
  items: SupabaseOrderItemRecord[];
  customer?: SupabaseCustomerRecord | null;
}): Promise<SupabaseSyncResult> {
  const client = getServerSupabase();
  if (!client) {
    return { synced: false, error: 'Supabase client is not configured' };
  }

  try {
    if (payload.customer) {
      const { error: custErr } = await client
        .from('customers')
        .upsert(
          {
            id: payload.customer.id,
            name: payload.customer.name,
            phone: payload.customer.phone,
            email: payload.customer.email,
            address: payload.customer.address,
            district: payload.customer.district,
            total_spent: payload.customer.total_spent,
            order_count: payload.customer.order_count,
            loyalty_points: payload.customer.loyalty_points,
            notes: payload.customer.notes || 'Registered via order checkout',
            created_at: payload.customer.created_at,
            updated_at: new Date().toISOString()
          },
          { onConflict: 'phone' }
        );

      if (custErr) {
        console.warn('Supabase customer sync warning:', custErr.code, custErr.message);
      }
    }

    const checkoutTimestamp = payload.order.checkout_date || payload.order.created_at;
    const productSummary = payload.items
      .map((item) => (item.quantity > 1 ? `${item.product_name} (x${item.quantity})` : item.product_name))
      .join(', ');
    const totalQuantity = payload.items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
    const primaryPrice = payload.items.length === 1 ? payload.items[0].unit_price : payload.order.subtotal;

    const { error: orderErr } = await client.from('orders').upsert(
      {
        id: payload.order.id,
        order_number: payload.order.order_number,
        customer_id: payload.order.customer_id,
        customer_name: payload.order.customer_name,
        customer_phone: payload.order.customer_phone,
        customer_email: payload.order.customer_email,
        delivery_address: payload.order.delivery_address,
        district: payload.order.district,
        product_name: productSummary || null,
        quantity: totalQuantity || 1,
        price: primaryPrice,
        order_type: payload.order.order_type,
        payment_method: payload.order.payment_method,
        payment_status: payload.order.payment_status,
        order_status: payload.order.order_status,
        subtotal: payload.order.subtotal,
        discount_amount: payload.order.discount_amount,
        delivery_fee: payload.order.delivery_fee,
        tax_amount: payload.order.tax_amount,
        total_amount: payload.order.total_amount,
        amount_paid: payload.order.amount_paid,
        items: payload.items,
        notes: payload.order.notes,
        tracking_stage: payload.order.tracking_stage || 'order_placed',
        tracking_notes: payload.order.tracking_notes || null,
        tracking_updated_at: payload.order.tracking_updated_at || checkoutTimestamp,
        created_by: payload.order.created_by,
        checkout_date: checkoutTimestamp,
        created_at: payload.order.created_at,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'id' }
    );

    if (orderErr) {
      console.warn('Supabase order sync warning:', orderErr.code, orderErr.message);
      return { synced: false, error: orderErr.message, code: orderErr.code };
    }

    if (payload.items.length > 0) {
      const { error: itemsErr } = await client.from('order_items').upsert(
        payload.items.map((item) => ({
          id: item.id,
          order_id: item.order_id,
          product_id: item.product_id,
          product_name: item.product_name,
          product_sku: item.product_sku,
          quantity: item.quantity,
          unit_price: item.unit_price,
          unit_cost: item.unit_cost,
          total_price: item.total_price,
          created_at: payload.order.created_at
        })),
        { onConflict: 'id' }
      );

      if (itemsErr) {
        console.warn('Supabase order_items sync warning:', itemsErr.code, itemsErr.message);
      }
    }

    return { synced: true };
  } catch (err: any) {
    console.warn('Supabase checkout sync exception:', err?.message || err);
    return { synced: false, error: err?.message || 'Supabase sync error' };
  }
}

export async function updateOrderStatusInSupabase(
  orderId: string,
  updates: {
    order_status?: string;
    payment_status?: string;
    notes?: string;
    tracking_stage?: string;
    tracking_notes?: string;
    tracking_updated_at?: string;
  }
): Promise<SupabaseSyncResult> {
  const client = getServerSupabase();
  if (!client) return { synced: false, error: 'Supabase not configured' };

  try {
    const patch: Record<string, any> = { updated_at: new Date().toISOString() };
    if (updates.order_status !== undefined) patch.order_status = updates.order_status;
    if (updates.payment_status !== undefined) patch.payment_status = updates.payment_status;
    if (updates.notes !== undefined) patch.notes = updates.notes;
    if (updates.tracking_stage !== undefined) patch.tracking_stage = updates.tracking_stage;
    if (updates.tracking_notes !== undefined) patch.tracking_notes = updates.tracking_notes;
    if (updates.tracking_updated_at !== undefined) patch.tracking_updated_at = updates.tracking_updated_at;

    const { error } = await client.from('orders').update(patch).eq('id', orderId);
    if (error) {
      return { synced: false, error: error.message, code: error.code };
    }
    return { synced: true };
  } catch (err: any) {
    return { synced: false, error: err?.message || 'Update failed' };
  }
}

export async function fetchOrdersFromSupabase(filters?: {
  status?: string;
  type?: string;
}): Promise<SupabaseOrderRecord[]> {
  const client = getServerSupabase();
  if (!client) return [];

  try {
    let query = client.from('orders').select('*').order('created_at', { ascending: false }).limit(250);
    if (filters?.status && filters.status !== 'all') {
      query = query.eq('order_status', filters.status);
    }
    if (filters?.type && filters.type !== 'all') {
      query = query.eq('order_type', filters.type);
    }

    const { data, error } = await query;
    if (error || !Array.isArray(data)) {
      return [];
    }
    return data as SupabaseOrderRecord[];
  } catch {
    return [];
  }
}

export async function fetchOrderWithItemsFromSupabase(idOrNumber: string): Promise<any | null> {
  const client = getServerSupabase();
  if (!client) return null;

  try {
    let { data: order, error } = await client
      .from('orders')
      .select('*')
      .eq('id', idOrNumber)
      .maybeSingle();

    if (!order && !error) {
      const byNumber = await client
        .from('orders')
        .select('*')
        .eq('order_number', idOrNumber)
        .maybeSingle();
      order = byNumber.data;
      error = byNumber.error;
    }

    if (error || !order) return null;

    const { data: items } = await client
      .from('order_items')
      .select('*')
      .eq('order_id', order.id);

    const resolvedItems = Array.isArray(items) && items.length > 0 ? items : Array.isArray(order.items) ? order.items : [];
    return { ...order, items: resolvedItems };
  } catch {
    return null;
  }
}

export async function checkSupabaseCheckoutStatus(): Promise<{
  connected: boolean;
  projectId: string;
  url: string;
  tablesReady: boolean;
  message: string;
}> {
  const client = getServerSupabase();
  const projectId = fileConfig.projectId || 'xoigslxtypoxpvgxvocr';
  if (!client) {
    return {
      connected: false,
      projectId,
      url: SUPABASE_URL,
      tablesReady: false,
      message: 'Supabase URL or API key missing'
    };
  }

  try {
    const { error } = await client.from('orders').select('id').limit(1);
    if (!error) {
      return {
        connected: true,
        projectId,
        url: SUPABASE_URL,
        tablesReady: true,
        message: 'Connected to Supabase orders table'
      };
    }

    return {
      connected: true,
      projectId,
      url: SUPABASE_URL,
      tablesReady: false,
      message: error.message
    };
  } catch (err: any) {
    return {
      connected: false,
      projectId,
      url: SUPABASE_URL,
      tablesReady: false,
      message: err?.message || 'Failed to reach Supabase'
    };
  }
}

export async function syncCategoryToServerSupabase(category: {
  id: string;
  name: string;
  slug: string;
  description?: string;
  created_at?: string;
}): Promise<void> {
  const client = getServerSupabase();
  if (!client) return;
  try {
    await client.from('categories').upsert(
      {
        id: category.id,
        name: category.name,
        slug: category.slug,
        description: category.description || '',
        created_at: category.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      },
      { onConflict: 'id' }
    );
  } catch {
    // Non-blocking sync
  }
}

export async function deleteCategoryInServerSupabase(categoryId: string): Promise<void> {
  const client = getServerSupabase();
  if (!client) return;
  try {
    await client.from('categories').delete().eq('id', categoryId);
  } catch {
    // Non-blocking sync
  }
}

export async function syncProductToServerSupabase(product: Record<string, any>): Promise<void> {
  const client = getServerSupabase();
  if (!client || !product?.id) return;
  try {
    await client.from('products').upsert(
      {
        id: product.id,
        sku: product.sku,
        barcode: product.barcode || null,
        name: product.name,
        description: product.description || '',
        category_id: product.category_id,
        category_name: product.category_name || null,
        brand: product.brand || 'Atlas',
        purchase_cost: Number(product.purchase_cost) || 0,
        selling_price: Number(product.selling_price) || 0,
        stock_quantity: Number(product.stock_quantity) || 0,
        min_stock_level: Number(product.min_stock_level) || 5,
        image_url: product.image_url || '',
        gallery_images: Array.isArray(product.gallery_images)
          ? product.gallery_images
          : product.image_url
          ? [product.image_url]
          : [],
        is_featured: product.is_featured ? 1 : 0,
        is_active: product.is_active === 0 ? 0 : 1,
        store_id: product.store_id || null,
        store_name: product.store_name || null,
        created_at: product.created_at || new Date().toISOString(),
        updated_at: product.updated_at || new Date().toISOString()
      },
      { onConflict: 'id' }
    );
  } catch {
    // Non-blocking sync
  }
}

export async function deleteProductInServerSupabase(productId: string): Promise<void> {
  const client = getServerSupabase();
  if (!client) return;
  try {
    await client.from('products').delete().eq('id', productId);
  } catch {
    // Non-blocking sync
  }
}

