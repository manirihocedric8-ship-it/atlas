import { createClient, SupabaseClient } from '@supabase/supabase-js';
import supabaseConfig from '../../supabase-config.json';
import { Order, Product, Category } from '../types/index.ts';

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
      },
      realtime: {
        params: {
          eventsPerSecond: 10
        }
      }
    });
  }
  return browserSupabase;
}

function normalizeSupabaseProduct(row: any): Product {
  const now = new Date().toISOString();
  let gallery: string[] = [];
  if (Array.isArray(row?.gallery_images)) {
    gallery = row.gallery_images.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0);
  } else if (typeof row?.gallery_images === 'string' && row.gallery_images.trim()) {
    try {
      const parsed = JSON.parse(row.gallery_images);
      if (Array.isArray(parsed)) {
        gallery = parsed.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0);
      }
    } catch {
      gallery = [row.gallery_images.trim()];
    }
  }
  const rawImg = typeof row?.image_url === 'string' ? row.image_url.trim() : '';
  const imageUrl = rawImg || gallery[0] || '';
  if (imageUrl && !gallery.includes(imageUrl)) {
    gallery = [imageUrl, ...gallery];
  }

  return {
    id: String(row?.id || `sb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    name: String(row?.name || 'Untitled Product'),
    sku: String(row?.sku || `SKU-${String(row?.id || Date.now()).slice(0, 8)}`).toUpperCase(),
    barcode: row?.barcode ? String(row.barcode) : undefined,
    category_id: String(row?.category_id || 'cat-kitchen'),
    category_name: row?.category_name ? String(row.category_name) : undefined,
    store_id: row?.store_id ? String(row.store_id) : undefined,
    store_name: row?.store_name ? String(row.store_name) : undefined,
    brand: String(row?.brand || 'Atlas'),
    description: String(row?.description || ''),
    purchase_cost: Number(row?.purchase_cost) || 0,
    selling_price: Number(row?.selling_price ?? row?.price ?? 0) || 0,
    stock_quantity: Number(row?.stock_quantity ?? row?.quantity ?? 0) || 0,
    min_stock_level: Number(row?.min_stock_level) || 5,
    is_featured: row?.is_featured ? 1 : 0,
    is_active: row?.is_active === 0 || row?.is_active === false ? 0 : 1,
    image_url: imageUrl,
    gallery_images: gallery,
    created_at: row?.created_at ? String(row.created_at) : now,
    updated_at: row?.updated_at ? String(row.updated_at) : now
  };
}

export async function fetchProductsFromBrowserSupabase(activeOnly = false): Promise<Product[]> {
  const supabase = getBrowserSupabase();
  if (!supabase) return [];
  try {
    let query = supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1000);
    if (activeOnly) {
      query = query.neq('is_active', 0);
    }
    let { data, error } = await query;
    if (error) {
      // Fallback if table has no created_at column
      const retry = await supabase.from('products').select('*').limit(1000);
      data = retry.data;
      error = retry.error;
    }
    if (error || !data) return [];
    const normalized = data.map(normalizeSupabaseProduct);
    return activeOnly ? normalized.filter((p) => p.is_active !== 0) : normalized;
  } catch {
    return [];
  }
}

const PRODUCT_META_COLUMNS =
  'id,sku,barcode,name,description,category_id,category_name,brand,purchase_cost,selling_price,stock_quantity,min_stock_level,is_featured,is_active,store_id,store_name,created_at,updated_at';

export async function fetchProductMetadataFromSupabase(): Promise<{
  ok: boolean;
  products: Product[];
  categories: Category[];
  error?: string;
}> {
  const supabase = getBrowserSupabase();
  if (!supabase) {
    return {
      ok: false,
      products: [],
      categories: [],
      error: 'Supabase is not configured. Check supabase-config.json.'
    };
  }
  try {
    const [prodRes, catRes] = await Promise.all([
      supabase.from('products').select(PRODUCT_META_COLUMNS).limit(1000),
      supabase.from('categories').select('id,name,slug,description,parent_id,created_at').limit(200)
    ]);

    if (prodRes.error) {
      return {
        ok: false,
        products: [],
        categories: [],
        error: prodRes.error.message || 'Failed to read products table from Supabase.'
      };
    }

    const categories: Category[] = Array.isArray(catRes.data)
      ? catRes.data.map((c: any) => ({
          id: String(c.id),
          name: String(c.name || c.id),
          slug: String(c.slug || c.id),
          description: String(c.description || ''),
          parent_id: c.parent_id ? String(c.parent_id) : undefined,
          created_at: c.created_at ? String(c.created_at) : new Date().toISOString()
        }))
      : [];

    const products: Product[] = Array.isArray(prodRes.data)
      ? prodRes.data.map(normalizeSupabaseProduct)
      : [];

    return { ok: true, products, categories };
  } catch (err: any) {
    return {
      ok: false,
      products: [],
      categories: [],
      error: err?.message || 'Could not connect to Supabase.'
    };
  }
}

export async function fetchProductImagesBatchFromSupabase(
  productIds: string[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const supabase = getBrowserSupabase();
  if (!supabase || productIds.length === 0) return map;

  try {
    const { data, error } = await supabase
      .from('products')
      .select('id,image_url')
      .in('id', productIds);
    if (error || !Array.isArray(data)) return map;
    for (const row of data as any[]) {
      if (row?.id && typeof row?.image_url === 'string' && row.image_url.trim()) {
        map.set(String(row.id), row.image_url.trim());
      }
    }
  } catch {
    // Ignore transient image batch errors
  }
  return map;
}

export async function fetchProductGalleryByIdFromSupabase(
  productId: string
): Promise<string[]> {
  const supabase = getBrowserSupabase();
  if (!supabase || !productId) return [];

  try {
    const { data, error } = await supabase
      .from('products')
      .select('image_url,gallery_images')
      .eq('id', productId)
      .maybeSingle();
    if (error || !data) return [];
    const normalized = normalizeSupabaseProduct({ id: productId, ...(data as any) });
    return normalized.gallery_images || (normalized.image_url ? [normalized.image_url] : []);
  } catch {
    return [];
  }
}

export async function importProductsAndCategoriesFromSupabase(): Promise<{
  ok: boolean;
  products: Product[];
  categories: Category[];
  error?: string;
}> {
  const supabase = getBrowserSupabase();
  if (!supabase) {
    return {
      ok: false,
      products: [],
      categories: [],
      error: 'Supabase is not configured. Check supabase-config.json.'
    };
  }
  try {
    const [prodRes, catRes] = await Promise.all([
      supabase.from('products').select('*').limit(1000),
      supabase.from('categories').select('*').limit(200)
    ]);

    if (prodRes.error) {
      return {
        ok: false,
        products: [],
        categories: [],
        error: prodRes.error.message || 'Failed to read products table from Supabase.'
      };
    }

    const categories: Category[] = Array.isArray(catRes.data)
      ? catRes.data.map((c: any) => ({
          id: String(c.id),
          name: String(c.name || c.id),
          slug: String(c.slug || c.id),
          description: String(c.description || ''),
          parent_id: c.parent_id ? String(c.parent_id) : undefined,
          created_at: c.created_at ? String(c.created_at) : new Date().toISOString()
        }))
      : [];

    const products: Product[] = Array.isArray(prodRes.data)
      ? prodRes.data.map(normalizeSupabaseProduct)
      : [];

    return { ok: true, products, categories };
  } catch (err: any) {
    return {
      ok: false,
      products: [],
      categories: [],
      error: err?.message || 'Could not connect to Supabase.'
    };
  }
}

export async function syncProductToBrowserSupabase(product: Product): Promise<void> {
  const supabase = getBrowserSupabase();
  if (!supabase) return;
  try {
    await supabase.from('products').upsert(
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
    // Gracefully skip if Supabase products table has not been provisioned yet
  }
}

export async function deleteProductFromBrowserSupabase(productId: string): Promise<void> {
  const supabase = getBrowserSupabase();
  if (!supabase) return;
  try {
    await supabase.from('products').delete().eq('id', productId);
  } catch {
    // Ignore missing table
  }
}

export async function fetchCategoriesFromBrowserSupabase(): Promise<Category[]> {
  const supabase = getBrowserSupabase();
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('name', { ascending: true });
    if (error || !data) return [];
    return data as Category[];
  } catch {
    return [];
  }
}

export async function syncCategoryToBrowserSupabase(category: Category): Promise<void> {
  const supabase = getBrowserSupabase();
  if (!supabase) return;
  try {
    await supabase.from('categories').upsert(
      {
        id: category.id,
        name: category.name,
        slug: category.slug,
        description: category.description || '',
        ...(category.parent_id ? { parent_id: category.parent_id } : {}),
        created_at: category.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      },
      { onConflict: 'id' }
    );
  } catch {
    // Gracefully skip if Supabase categories table is missing
  }
}

export async function deleteCategoryFromBrowserSupabase(categoryId: string): Promise<void> {
  const supabase = getBrowserSupabase();
  if (!supabase) return;
  try {
    await supabase.from('categories').delete().eq('id', categoryId);
  } catch {
    // Ignore missing table
  }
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

/**
 * Subscribe to Supabase Realtime postgres_changes for products, categories, and orders.
 */
export function subscribeToSupabaseRealtime(handlers: {
  onProductsChange?: () => void;
  onCategoriesChange?: () => void;
  onOrdersChange?: () => void;
  onStatusChange?: (status: string) => void;
}): () => void {
  const supabase = getBrowserSupabase();
  if (!supabase) return () => {};

  try {
    const channel = supabase.channel(`atlas-realtime-${Date.now().toString(36)}`);

    if (handlers.onProductsChange) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        () => handlers.onProductsChange?.()
      );
    }
    if (handlers.onCategoriesChange) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'categories' },
        () => handlers.onCategoriesChange?.()
      );
    }
    if (handlers.onOrdersChange) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => handlers.onOrdersChange?.()
      );
    }

    channel.subscribe((status) => {
      handlers.onStatusChange?.(status);
    });

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch {
        // Ignore cleanup errors
      }
    };
  } catch {
    return () => {};
  }
}

