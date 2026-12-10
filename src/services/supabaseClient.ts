import { createClient, SupabaseClient } from '@supabase/supabase-js';
import supabaseConfig from '../../supabase-config.json';
import { Order } from '../types/index.ts';

let browserSupabase: SupabaseClient | null = null;

function normalizeSupabaseUrl(rawUrl: string): string {
  return rawUrl
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

export function getBrowserSupabase(): SupabaseClient | null {
  const url = normalizeSupabaseUrl(supabaseConfig.url || supabaseConfig.restUrl || '');
  const key = (supabaseConfig.publishableKey || '').trim();
  if (!url || !key) return null;

  if (!browserSupabase) {
    browserSupabase = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }
  return browserSupabase;
}

export async function syncCheckoutToBrowserSupabase(order: Order): Promise<{ ok: boolean; error?: string }> {
  const supabase = getBrowserSupabase();
  if (!supabase) return { ok: false, error: 'Supabase not configured' };

  try {
    const productSummary =
      (order.items || [])
        .map((i) => (i.quantity > 1 ? `${i.product_name} (x${i.quantity})` : i.product_name))
        .join(', ') || 'Store Purchase';

    const { error: orderErr } = await supabase.from('orders').upsert(
      {
        id: order.id,
        order_number: order.order_number,
        customer_id: order.customer_id || null,
        customer_name: order.customer_name,
        customer_phone: order.customer_phone,
        customer_email: order.customer_email || null,
        delivery_address: order.delivery_address || null,
        district: order.district || null,
        product_name: productSummary,
        order_type: order.order_type,
        payment_method: order.payment_method,
        payment_status: order.payment_status,
        order_status: order.order_status,
        subtotal: order.subtotal,
        discount_amount: order.discount_amount || 0,
        delivery_fee: order.delivery_fee || 0,
        tax_amount: order.tax_amount || 0,
        total_amount: order.total_amount,
        amount_paid: order.amount_paid || 0,
        checkout_date: order.checkout_date || order.created_at,
        tracking_stage: order.tracking_stage || 'order_placed',
        tracking_notes: order.tracking_notes || null,
        tracking_updated_at: order.tracking_updated_at || order.created_at,
        notes: order.notes || null,
        created_by: order.created_by || 'online_checkout',
        created_at: order.created_at
      },
      { onConflict: 'id' }
    );

    if (orderErr) {
      console.warn('Browser Supabase order sync notice:', orderErr.message);
      return { ok: false, error: orderErr.message };
    }

    if (order.items && order.items.length > 0) {
      await supabase
        .from('order_items')
        .upsert(
          order.items.map((item) => ({
            id: item.id,
            order_id: order.id,
            product_id: item.product_id,
            product_name: item.product_name,
            product_sku: item.product_sku,
            quantity: item.quantity,
            unit_price: item.unit_price,
            unit_cost: item.unit_cost,
            total_price: item.total_price
          })),
          { onConflict: 'id' }
        );
    }

    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Supabase checkout sync failed' };
  }
}

export async function updateOrderStatusInBrowserSupabase(
  orderId: string,
  updates: {
    order_status?: string;
    payment_status?: string;
    tracking_stage?: string;
    tracking_notes?: string;
  }
): Promise<void> {
  const supabase = getBrowserSupabase();
  if (!supabase) return;
  try {
    const patch: Record<string, any> = {};
    if (updates.order_status) patch.order_status = updates.order_status;
    if (updates.payment_status) patch.payment_status = updates.payment_status;
    if (updates.tracking_stage) {
      patch.tracking_stage = updates.tracking_stage;
      patch.tracking_updated_at = new Date().toISOString();
    }
    if (updates.tracking_notes !== undefined) {
      patch.tracking_notes = updates.tracking_notes;
      patch.tracking_updated_at = new Date().toISOString();
    }
    if (Object.keys(patch).length > 0) {
      await supabase.from('orders').update(patch).eq('id', orderId);
    }
  } catch (err) {
    console.warn('Browser Supabase status update notice:', err);
  }
}

export async function fetchOrdersFromBrowserSupabase(): Promise<Order[]> {
  const supabase = getBrowserSupabase();
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150);
    if (error || !data) return [];
    return data as Order[];
  } catch {
    return [];
  }
}
