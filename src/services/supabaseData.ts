import { supabase } from '../lib/supabase.ts';
import { uploadDataUrlIfNeeded } from './supabaseStorage.ts';
import { saveAdminSettingsViaServer } from './authService.ts';
import { triggerOrderWhatsAppNotifications } from './whatsappApi.ts';
import {
  Product,
  Category,
  WholesaleStore,
  CartNotification,
  Order,
  OrderItem,
  OrderNotification,
  BusinessSettings,
  AuditLog,
  Customer,
  Supplier,
  InventoryMovement,
  PurchaseOrder,
  PurchaseOrderItem,
  Promotion,
  Inquiry,
  User,
  Role
} from '../types/index.ts';
import { buildGoogleMapsPinLink } from '../data/rwandaLocations.ts';
import {
  calculateCartDelivery,
  getCheckoutDeliveryConfig,
  validateRwandanMobile
} from '../utils/deliveryCalculator.ts';

function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const seq = Math.floor(10000 + Math.random() * 90000);
  return `ATL-${year}-${seq}`;
}

// Guaranteed columns present on the live Supabase `products` table (NO gallery_images blob!)
const PRODUCT_BASE_META_COLUMNS =
  'id,sku,name,description,category_id,category_name,selling_price,image_url,store_id,store_name,created_at,updated_at';

// Extended columns used automatically after the additive SQL migration runs
const PRODUCT_EXT_META_COLUMNS =
  'id,sku,barcode,name,brand,description,category_id,category_name,purchase_cost,selling_price,stock_quantity,min_stock_level,is_featured,is_active,image_url,store_id,store_name,weight_kg,delivery_category,delivery_vehicle_override,created_at,updated_at';

const PRODUCTS_CACHE_KEY = 'atlas_supabase_products_meta_v2';
const CATEGORIES_CACHE_KEY = 'atlas_supabase_categories_v2';

let hasExtendedProductCols: boolean | null = null;
const missingTablesCache = new Set<string>();

function isMissingTableError(error: any): boolean {
  const code = String(error?.code || '');
  const msg = String(error?.message || '');
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('Could not find the table') ||
    msg.includes('does not exist')
  );
}

function isMissingColumnError(error: any): boolean {
  const code = String(error?.code || '');
  const msg = String(error?.message || '');
  return code === '42703' || code === 'PGRST204' || msg.includes('column') && msg.includes('does not exist');
}

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function parseGalleryArray(raw: any): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x || '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((x) => String(x || '').trim()).filter(Boolean);
      }
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeProductRow(row: any, categoryNameMap?: Map<string, string>): Product {
  const catId = String(row?.category_id || '').trim();
  // Always prefer live category name matched by category_id so renames appear on every product
  const resolvedCatName =
    (catId && categoryNameMap?.get(catId)) ||
    (row?.category_name ? String(row.category_name).trim() : undefined);

  return {
    id: String(row.id),
    name: String(row.name || ''),
    sku: String(row.sku || row.id || '').toUpperCase(),
    barcode: row.barcode || undefined,
    category_id: catId,
    category_name: resolvedCatName,
    store_id: row.store_id || undefined,
    store_name: row.store_name || undefined,
    brand: String(row.brand || 'Atlas'),
    description: String(row.description || ''),
    purchase_cost: Math.max(0, Math.round(Number(row.purchase_cost) || 0)),
    selling_price: Math.max(0, Math.round(Number(row.selling_price) || 0)),
    stock_quantity:
      row.stock_quantity === undefined || row.stock_quantity === null
        ? 10
        : Math.max(0, Math.round(Number(row.stock_quantity) || 0)),
    min_stock_level:
      row.min_stock_level === undefined || row.min_stock_level === null
        ? 5
        : Math.max(0, Math.round(Number(row.min_stock_level) || 5)),
    is_featured: row.is_featured ? 1 : 0,
    is_active:
      row.is_active === undefined || row.is_active === null
        ? 1
        : row.is_active === false || Number(row.is_active) === 0
        ? 0
        : 1,
    image_url: String(row.image_url || ''),
    gallery_images: parseGalleryArray(row.gallery_images),
    weight_kg: Math.max(0.1, Number(row.weight_kg ?? 1) || 1),
    delivery_category: row.delivery_category || 'auto',
    delivery_vehicle_override: row.delivery_vehicle_override || null,
    created_at: row.created_at || new Date().toISOString(),
    updated_at: row.updated_at || row.created_at || new Date().toISOString()
  };
}

function normalizeCategoryRow(row: any): Category {
  return {
    id: String(row.id),
    name: String(row.name || '').trim(),
    slug: String(row.slug || row.id || ''),
    description: String(row.description || ''),
    parent_id: row.parent_id || null,
    created_at: row.created_at || new Date().toISOString()
  };
}

function normalizeOrderRow(row: any, items?: OrderItem[]): Order {
  const orderItems: OrderItem[] = Array.isArray(items)
    ? items
    : Array.isArray(row.items)
    ? row.items
    : Array.isArray(row.order_items)
    ? row.order_items
    : [];

  return {
    id: String(row.id),
    order_number: String(row.order_number || row.id),
    customer_id: row.customer_id || undefined,
    customer_name: String(row.customer_name || row.full_name || 'Customer'),
    customer_phone: String(row.customer_phone || row.phone || ''),
    customer_email: row.customer_email || undefined,
    delivery_address: String(row.delivery_address || row.address || row.street || ''),
    full_name: row.full_name || row.customer_name || undefined,
    phone: row.phone || row.customer_phone || undefined,
    address: row.address || row.delivery_address || undefined,
    street: row.street || undefined,
    landmark: row.landmark || undefined,
    city: row.city || 'Kigali',
    district: row.district || 'Nyarugenge',
    sector: row.sector || undefined,
    cell: row.cell || undefined,
    village: row.village || undefined,
    delivery_lat: typeof row.delivery_lat === 'number' ? row.delivery_lat : undefined,
    delivery_lng: typeof row.delivery_lng === 'number' ? row.delivery_lng : undefined,
    latitude: typeof row.latitude === 'number' ? row.latitude : row.delivery_lat ?? null,
    longitude: typeof row.longitude === 'number' ? row.longitude : row.delivery_lng ?? null,
    maps_link: row.maps_link || buildGoogleMapsPinLink(row.latitude ?? row.delivery_lat, row.longitude ?? row.delivery_lng),
    order_type: row.order_type || 'online',
    delivery_method:
      row.delivery_method === 'pickup' ||
      (typeof row.notes === 'string' && /Delivery Method:\s*Shop Pickup/i.test(row.notes)) ||
      String(row.district || '').toLowerCase() === 'shop pickup'
        ? 'pickup'
        : 'delivery',
    delivery_fee_status:
      row.delivery_fee_status ||
      (typeof row.notes === 'string'
        ? (row.notes.match(/(?:^|\|\s*)Fee Status:\s*([^|]+)/i)?.[1]?.trim() as any)
        : undefined) ||
      undefined,
    payment_method: row.payment_method || 'momo',
    payment_mode: row.payment_mode || 'manual',
    payment_phone: row.payment_phone || undefined,
    transaction_id:
      row.transaction_id ||
      (typeof row.notes === 'string' ? row.notes.match(/(?:^|\|\s*)Paid by:\s*([^|]+)/i)?.[1]?.trim() : undefined) ||
      undefined,
    payment_message:
      row.payment_message ||
      (typeof row.notes === 'string' ? row.notes.match(/(?:^|\|\s*)Payment Msg:\s*([^|]+)/i)?.[1]?.trim() : undefined) ||
      undefined,
    payment_screenshot_url:
      row.payment_screenshot_url ||
      (typeof row.notes === 'string' ? row.notes.match(/(?:^|\|\s*)Proof Screenshot:\s*(https?:\/\/[^|\s]+)/i)?.[1]?.trim() : undefined) ||
      undefined,
    payment_reference: row.payment_reference || null,
    payment_status: row.payment_status || 'pending',
    order_status: row.order_status || 'pending',
    status: row.status || 'PENDING_CONFIRMATION',
    delivery_status: row.delivery_status || 'pending',
    subtotal: Number(row.subtotal) || 0,
    discount_amount: Number(row.discount_amount) || 0,
    delivery_fee: Number(row.delivery_fee) || 0,
    heavy_fee: Number(row.heavy_fee) || 0,
    tax_amount: Number(row.tax_amount) || 0,
    total_amount: Number(row.total_amount) || 0,
    amount_paid: Number(row.amount_paid) || 0,
    delivery_vehicle:
      row.delivery_vehicle ||
      (typeof row.notes === 'string' ? row.notes.match(/(?:^|\|\s*)Vehicle:\s*([^|]+)/i)?.[1]?.trim() : undefined) ||
      undefined,
    delivery_date: row.delivery_date || null,
    shipment_plan: Array.isArray(row.shipment_plan) ? row.shipment_plan : undefined,
    idempotency_key: row.idempotency_key || null,
    notes: row.notes || undefined,
    tracking_stage: row.tracking_stage || 'order_placed',
    tracking_notes: row.tracking_notes || undefined,
    tracking_updated_at: row.tracking_updated_at || undefined,
    created_by: row.created_by || undefined,
    checkout_date: row.checkout_date || row.created_at || undefined,
    created_at: row.created_at || new Date().toISOString(),
    items: orderItems
  };
}

// ============================================================
// FAST LOCAL METADATA CACHE (NO LARGE BASE64 BLOBS STORED)
// ============================================================

export function readCachedCategories(): Category[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CATEGORIES_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeCachedCategories(categories: Category[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CATEGORIES_CACHE_KEY, JSON.stringify(categories.slice(0, 200)));
  } catch {
    // Ignore quota errors
  }
}

export function readCachedProductsMeta(): Product[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PRODUCTS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeCachedProductsMeta(products: Product[]): void {
  if (typeof window === 'undefined') return;
  try {
    // Never cache inline base64 strings in localStorage (keeps cache < 40KB!)
    const light = products.slice(0, 250).map((p) => ({
      ...p,
      image_url: p.image_url && !p.image_url.startsWith('data:') ? p.image_url : '',
      gallery_images: []
    }));
    localStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify(light));
  } catch {
    // Ignore quota errors
  }
}

// ============================================================
// CATEGORIES
// ============================================================

export async function getSupabaseCategories(): Promise<Category[]> {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('id,name,slug,description,parent_id,created_at')
      .order('name', { ascending: true })
      .limit(250);

    if (error) {
      // Fallback without parent_id if older schema
      if (isMissingColumnError(error)) {
        const retry = await supabase
          .from('categories')
          .select('id,name,slug,description,created_at')
          .limit(250);
        if (!retry.error && Array.isArray(retry.data)) {
          const list = retry.data.map(normalizeCategoryRow);
          writeCachedCategories(list);
          return list;
        }
      }
      console.warn('[Supabase categories] fetch failed:', error.message);
      return readCachedCategories();
    }

    const list = (data || []).map(normalizeCategoryRow);
    writeCachedCategories(list);
    return list;
  } catch (err) {
    console.warn('[Supabase categories] unexpected error:', err);
    return readCachedCategories();
  }
}

export async function saveCategoryToSupabase(category: Category): Promise<void> {
  const slug =
    category.slug ||
    category.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const fullRow: Record<string, any> = stripUndefined({
    id: category.id,
    name: category.name.trim(),
    slug,
    description: category.description || '',
    parent_id: category.parent_id || null,
    created_at: category.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString()
  });

  const { error } = await supabase.from('categories').upsert(fullRow, { onConflict: 'id' });
  if (error) {
    if (isMissingColumnError(error)) {
      const baseRow = {
        id: category.id,
        name: category.name.trim(),
        slug,
        description: category.description || ''
      };
      const retry = await supabase.from('categories').upsert(baseRow, { onConflict: 'id' });
      if (retry.error) throw new Error(retry.error.message);
    } else {
      throw new Error(error.message);
    }
  }
}

export async function deleteCategoryFromSupabase(categoryId: string): Promise<void> {
  const { error } = await supabase.from('categories').delete().eq('id', categoryId);
  if (error) throw new Error(error.message);
}

export function subscribeToSupabaseCategories(onUpdate: (categories: Category[]) => void): () => void {
  const channel = supabase
    .channel(`atlas-categories-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, async () => {
      const latest = await getSupabaseCategories();
      onUpdate(latest);
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

// ============================================================
// PRODUCTS (LIGHTWEIGHT LIST + LAZY GALLERY LOAD)
// ============================================================

export async function getSupabaseProducts(options?: {
  limit?: number;
  categoryMap?: Map<string, string>;
  includeInactive?: boolean;
}): Promise<Product[]> {
  const maxLimit = options?.limit ?? 500;
  let catMap = options?.categoryMap;
  if (!catMap) {
    const cached = readCachedCategories();
    if (cached.length > 0) {
      catMap = new Map(cached.map((c) => [c.id, c.name]));
    }
  }

  try {
    let rows: any[] | null = null;
    if (hasExtendedProductCols !== false) {
      const extRes = await supabase
        .from('products')
        .select(PRODUCT_EXT_META_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(maxLimit);

      if (!extRes.error && Array.isArray(extRes.data)) {
        hasExtendedProductCols = true;
        rows = extRes.data;
      } else if (isMissingColumnError(extRes.error)) {
        hasExtendedProductCols = false;
      } else if (extRes.error) {
        console.warn('[Supabase products] ext fetch error:', extRes.error.message);
      }
    }

    if (rows === null) {
      const baseRes = await supabase
        .from('products')
        .select(PRODUCT_BASE_META_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(maxLimit);

      if (baseRes.error) {
        console.warn('[Supabase products] base fetch error:', baseRes.error.message);
        return readCachedProductsMeta();
      }
      rows = baseRes.data || [];
    }

    const list = rows
      .map((r) => normalizeProductRow(r, catMap))
      .filter((p) => (options?.includeInactive ? true : p.is_active !== 0));

    writeCachedProductsMeta(list);
    return list;
  } catch (err) {
    console.warn('[Supabase products] unexpected error:', err);
    return readCachedProductsMeta();
  }
}

export async function getSupabaseProductsAndCategories(): Promise<{
  products: Product[];
  categories: Category[];
}> {
  // Fetch categories + lightweight product metadata in parallel!
  const [categories, rawProducts] = await Promise.all([
    getSupabaseCategories(),
    getSupabaseProducts({ limit: 500, includeInactive: false })
  ]);

  // Re-normalize every product's category_name strictly by category_id
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const products = rawProducts.map((p) => ({
    ...p,
    category_name: catMap.get(p.category_id) || p.category_name
  }));

  writeCachedProductsMeta(products);
  return { products, categories };
}

/**
 * Lazy-load product gallery images ONLY when a customer opens ProductDetailModal
 * or an admin opens EditProductModal — saves > 7.24 MB on storefront load!
 */
export async function fetchProductGalleryById(productId: string): Promise<string[]> {
  if (!productId) return [];
  try {
    const { data, error } = await supabase
      .from('products')
      .select('image_url,gallery_images')
      .eq('id', productId)
      .maybeSingle();

    if (error || !data) return [];
    const main = String(data.image_url || '').trim();
    const gallery = parseGalleryArray(data.gallery_images);
    const merged = [main, ...gallery].filter(Boolean);
    return Array.from(new Set(merged));
  } catch {
    return [];
  }
}

export async function saveProductToSupabase(
  product: Partial<Product> & { id?: string; name: string }
): Promise<Product> {
  const now = new Date().toISOString();
  const id =
    product.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  let imageUrl = (product.image_url || '').trim();
  if (imageUrl.startsWith('data:image/')) {
    imageUrl = await uploadDataUrlIfNeeded(imageUrl, 'products', id);
  }

  let gallery: string[] = [];
  if (Array.isArray(product.gallery_images)) {
    for (let i = 0; i < product.gallery_images.length; i++) {
      const g = String(product.gallery_images[i] || '').trim();
      if (!g) continue;
      if (g.startsWith('data:image/')) {
        gallery.push(await uploadDataUrlIfNeeded(g, 'gallery', `${id}-${i}`));
      } else {
        gallery.push(g);
      }
    }
  }
  if (imageUrl && !gallery.includes(imageUrl)) {
    gallery = [imageUrl, ...gallery];
  }

  // Always resolve authoritative category_name from categories table by category_id
  let resolvedCatName = product.category_name || '';
  if (product.category_id) {
    const cachedCats = readCachedCategories();
    const found = cachedCats.find((c) => c.id === product.category_id);
    if (found) resolvedCatName = found.name;
  }

  const normalized: Product = {
    id,
    name: product.name.trim(),
    sku: (product.sku || `SKU-${id.slice(-6)}`).trim().toUpperCase(),
    barcode: product.barcode || undefined,
    category_id: product.category_id || '',
    category_name: resolvedCatName || undefined,
    store_id: product.store_id || undefined,
    store_name: product.store_name || undefined,
    brand: (product.brand || 'Atlas').trim(),
    description: product.description || '',
    purchase_cost: Math.max(0, Math.round(Number(product.purchase_cost) || 0)),
    selling_price: Math.max(0, Math.round(Number(product.selling_price) || 0)),
    stock_quantity: Math.max(0, Math.round(Number(product.stock_quantity ?? 1) || 0)),
    min_stock_level: Math.max(0, Math.round(Number(product.min_stock_level ?? 5) || 5)),
    is_featured: product.is_featured ? 1 : 0,
    is_active: product.is_active === 0 ? 0 : 1,
    image_url: imageUrl,
    gallery_images: gallery,
    weight_kg: Math.max(0.1, Number(product.weight_kg ?? 1) || 1),
    delivery_category: product.delivery_category || 'auto',
    delivery_vehicle_override: product.delivery_vehicle_override || null,
    created_at: product.created_at || now,
    updated_at: now
  };

  const baseRow = stripUndefined({
    id: normalized.id,
    sku: normalized.sku,
    name: normalized.name,
    description: normalized.description,
    category_id: normalized.category_id,
    category_name: normalized.category_name || '',
    selling_price: normalized.selling_price,
    image_url: normalized.image_url,
    gallery_images: normalized.gallery_images,
    store_id: normalized.store_id || null,
    store_name: normalized.store_name || null,
    created_at: normalized.created_at,
    updated_at: normalized.updated_at
  });

  if (hasExtendedProductCols !== false) {
    const extRow = stripUndefined({
      ...baseRow,
      barcode: normalized.barcode || null,
      brand: normalized.brand,
      purchase_cost: normalized.purchase_cost,
      stock_quantity: normalized.stock_quantity,
      min_stock_level: normalized.min_stock_level,
      is_featured: normalized.is_featured,
      is_active: normalized.is_active,
      weight_kg: normalized.weight_kg,
      delivery_category: normalized.delivery_category,
      delivery_vehicle_override: normalized.delivery_vehicle_override
    });
    const extRes = await supabase.from('products').upsert(extRow, { onConflict: 'id' });
    if (!extRes.error) {
      hasExtendedProductCols = true;
      return normalized;
    }
    if (!isMissingColumnError(extRes.error)) {
      throw new Error(extRes.error.message);
    }
    hasExtendedProductCols = false;
  }

  const baseRes = await supabase.from('products').upsert(baseRow, { onConflict: 'id' });
  if (baseRes.error) {
    throw new Error(baseRes.error.message);
  }
  return normalized;
}

export async function updateProductInSupabase(
  productId: string,
  updates: Partial<Product>
): Promise<void> {
  const clean: Record<string, any> = { ...updates, updated_at: new Date().toISOString() };
  if (typeof clean.image_url === 'string' && clean.image_url.startsWith('data:image/')) {
    clean.image_url = await uploadDataUrlIfNeeded(clean.image_url, 'products', productId);
  }
  if (Array.isArray(clean.gallery_images)) {
    const out: string[] = [];
    for (let i = 0; i < clean.gallery_images.length; i++) {
      const g = String(clean.gallery_images[i] || '').trim();
      if (!g) continue;
      out.push(g.startsWith('data:image/') ? await uploadDataUrlIfNeeded(g, 'gallery', `${productId}-${i}`) : g);
    }
    clean.gallery_images = out;
  }
  if (clean.category_id && !clean.category_name) {
    const found = readCachedCategories().find((c) => c.id === clean.category_id);
    if (found) clean.category_name = found.name;
  }

  const safeBaseKeys = new Set([
    'sku', 'name', 'description', 'category_id', 'category_name',
    'selling_price', 'image_url', 'gallery_images', 'store_id', 'store_name', 'updated_at'
  ]);

  if (hasExtendedProductCols !== false) {
    const res = await supabase.from('products').update(stripUndefined(clean)).eq('id', productId);
    if (!res.error) return;
    if (!isMissingColumnError(res.error)) throw new Error(res.error.message);
    hasExtendedProductCols = false;
  }

  const basePatch: Record<string, any> = {};
  for (const [k, v] of Object.entries(clean)) {
    if (safeBaseKeys.has(k) && v !== undefined) basePatch[k] = v;
  }
  const retry = await supabase.from('products').update(basePatch).eq('id', productId);
  if (retry.error) throw new Error(retry.error.message);
}

export async function deleteProductFromSupabase(productId: string): Promise<void> {
  const { error } = await supabase.from('products').delete().eq('id', productId);
  if (error) throw new Error(error.message);
}

export function subscribeToSupabaseProducts(onUpdate: (products: Product[]) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const triggerRefresh = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(async () => {
      const latest = await getSupabaseProducts({ limit: 500, includeInactive: false });
      onUpdate(latest);
    }, 250);
  };

  const channel = supabase
    .channel(`atlas-products-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, triggerRefresh)
    .subscribe();

  return () => {
    if (timer) clearTimeout(timer);
    supabase.removeChannel(channel);
  };
}

// ============================================================
// WHOLESALE STORES (GRACEFUL IF TABLE PENDING MIGRATION)
// ============================================================

export async function getSupabaseWholesaleStores(): Promise<WholesaleStore[]> {
  if (missingTablesCache.has('wholesale_stores')) return [];
  const { data, error } = await supabase.from('wholesale_stores').select('*').limit(200);
  if (error) {
    if (isMissingTableError(error)) {
      missingTablesCache.add('wholesale_stores');
      return [];
    }
    return [];
  }
  return (data || []) as WholesaleStore[];
}

export async function saveWholesaleStoreToSupabase(store: WholesaleStore): Promise<void> {
  if (missingTablesCache.has('wholesale_stores')) return;
  const { error } = await supabase
    .from('wholesale_stores')
    .upsert(stripUndefined(store as any), { onConflict: 'id' });
  if (error && isMissingTableError(error)) {
    missingTablesCache.add('wholesale_stores');
    return;
  }
  if (error) throw new Error(error.message);
}

export function subscribeToSupabaseWholesaleStores(
  onUpdate: (stores: WholesaleStore[]) => void
): () => void {
  if (missingTablesCache.has('wholesale_stores')) return () => {};
  const channel = supabase
    .channel(`atlas-stores-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'wholesale_stores' }, async () => {
      onUpdate(await getSupabaseWholesaleStores());
    })
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// ============================================================
// CART & ORDER NOTIFICATIONS (GRACEFUL IF TABLES PENDING)
// ============================================================

export async function saveCartNotificationToSupabase(notif: CartNotification): Promise<void> {
  if (missingTablesCache.has('cart_notifications')) return;
  const { error } = await supabase.from('cart_notifications').upsert(stripUndefined(notif as any), { onConflict: 'id' });
  if (error && isMissingTableError(error)) missingTablesCache.add('cart_notifications');
}

export async function getSupabaseCartNotifications(): Promise<CartNotification[]> {
  if (missingTablesCache.has('cart_notifications')) return [];
  const { data, error } = await supabase
    .from('cart_notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    if (isMissingTableError(error)) missingTablesCache.add('cart_notifications');
    return [];
  }
  return (data || []) as CartNotification[];
}

export async function markCartNotificationReadInSupabase(id: string): Promise<void> {
  if (missingTablesCache.has('cart_notifications')) return;
  await supabase.from('cart_notifications').update({ is_read: 1 }).eq('id', id);
}

export function subscribeToSupabaseCartNotifications(
  onUpdate: (list: CartNotification[], unread: number) => void
): () => void {
  if (missingTablesCache.has('cart_notifications')) return () => {};
  const channel = supabase
    .channel(`atlas-cart-notifs-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cart_notifications' }, async () => {
      const list = await getSupabaseCartNotifications();
      onUpdate(list, list.filter((n) => !n.is_read).length);
    })
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export async function saveOrderNotificationToSupabase(notif: OrderNotification): Promise<void> {
  if (missingTablesCache.has('order_notifications')) return;
  const { error } = await supabase.from('order_notifications').upsert(stripUndefined(notif as any), { onConflict: 'id' });
  if (error && isMissingTableError(error)) missingTablesCache.add('order_notifications');
}

export async function getSupabaseOrderNotifications(): Promise<OrderNotification[]> {
  if (missingTablesCache.has('order_notifications')) return [];
  const { data, error } = await supabase
    .from('order_notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    if (isMissingTableError(error)) missingTablesCache.add('order_notifications');
    return [];
  }
  return (data || []) as OrderNotification[];
}

export async function markOrderNotificationReadInSupabase(id: string): Promise<void> {
  if (missingTablesCache.has('order_notifications')) return;
  await supabase.from('order_notifications').update({ is_read: 1 }).eq('id', id);
}

export function subscribeToSupabaseOrderNotifications(
  onUpdate: (list: OrderNotification[], unread: number) => void
): () => void {
  if (missingTablesCache.has('order_notifications')) return () => {};
  const channel = supabase
    .channel(`atlas-order-notifs-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'order_notifications' }, async () => {
      const list = await getSupabaseOrderNotifications();
      onUpdate(list, list.filter((n) => !n.is_read).length);
    })
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// ============================================================
// ORDERS & CHECKOUT
// ============================================================

export interface CreateOrderPayload {
  customer_name?: string;
  full_name?: string;
  customer_phone?: string;
  phone?: string;
  customer_email?: string;
  delivery_address?: string;
  address?: string;
  street?: string;
  landmark?: string;
  city?: string;
  district?: string;
  sector?: string;
  custom_location?: string;
  delivery_method?: 'pickup' | 'delivery';
  cell?: string;
  village?: string;
  delivery_lat?: number | null;
  delivery_lng?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  geocode_metadata?: Record<string, any> | null;
  order_type: 'online' | 'online_delivery' | 'pos' | 'in_store' | 'whatsapp_quote';
  payment_method: string;
  payment_mode?: 'gateway' | 'manual' | 'cod' | 'whatsapp' | 'whatsapp_quote';
  payment_phone?: string;
  transaction_id?: string;
  payment_message?: string;
  payment_screenshot_data_url?: string;
  payment_reference?: string | null;
  delivery_date?: string | null;
  discount_amount?: number;
  delivery_fee?: number;
  notes?: string;
  created_by?: string;
  idempotency_key?: string;
  notifyWhatsApp?: boolean;
  items: Array<{ product_id: string; product_name?: string; quantity: number }>;
}

export async function createOrderInSupabase(
  payload: CreateOrderPayload
): Promise<{ success: boolean; deduplicated?: boolean; order: Order }> {
  const isPos = payload.order_type === 'pos' || payload.order_type === 'in_store';
  const resolvedFullName = String(payload.full_name || payload.customer_name || '').trim();
  const rawPhone = String(payload.phone || payload.customer_phone || '').trim();

  if (!resolvedFullName || !rawPhone || !Array.isArray(payload.items) || payload.items.length === 0) {
    throw new Error('Customer name, phone, and order items are required.');
  }

  const phoneCheck = validateRwandanMobile(rawPhone);
  if (!isPos && !phoneCheck.valid) {
    throw new Error(phoneCheck.error || 'Enter a valid Rwandan mobile number.');
  }
  const normalizedPhone = isPos ? rawPhone : phoneCheck.local;

  const settings = (await getSupabaseSettings()) || {};
  const checkoutConfig = getCheckoutDeliveryConfig(settings as Record<string, string>);

  const resolvedLat =
    typeof payload.latitude === 'number' && Number.isFinite(payload.latitude)
      ? payload.latitude
      : typeof payload.delivery_lat === 'number' && Number.isFinite(payload.delivery_lat)
      ? payload.delivery_lat
      : null;
  const resolvedLng =
    typeof payload.longitude === 'number' && Number.isFinite(payload.longitude)
      ? payload.longitude
      : typeof payload.delivery_lng === 'number' && Number.isFinite(payload.delivery_lng)
      ? payload.delivery_lng
      : null;

  const deliveryMethod = isPos
    ? 'pickup'
    : payload.delivery_method === 'pickup'
    ? 'pickup'
    : 'delivery';

  const resolvedDistrict = isPos
    ? 'Nyarugenge'
    : deliveryMethod === 'pickup'
    ? 'Shop Pickup'
    : String(payload.district || '').trim();
  const resolvedSector = deliveryMethod === 'pickup' ? '' : String(payload.sector || '').trim();
  const resolvedCustomLocation = deliveryMethod === 'pickup' ? '' : String(payload.custom_location || '').trim();

  const productIds = payload.items.map((i) => i.product_id);
  const { data: prodRows, error: prodErr } = await supabase
    .from('products')
    .select(PRODUCT_BASE_META_COLUMNS)
    .in('id', productIds);

  if (prodErr) throw new Error(`Could not verify product prices: ${prodErr.message}`);
  const prodMap = new Map<string, Product>((prodRows || []).map((r) => [String(r.id), normalizeProductRow(r)]));

  let subtotal = 0;
  const resolvedItems: Array<{ product: Product; qty: number; lineTotal: number }> = [];
  for (const item of payload.items) {
    const prod = prodMap.get(item.product_id);
    if (!prod) throw new Error('One or more selected products are no longer available.');
    const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
    const lineTotal = prod.selling_price * qty;
    subtotal += lineTotal;
    resolvedItems.push({ product: prod, qty, lineTotal });
  }

  let deliveryFee = 0;
  let heavyFee = 0;
  let deliveryVehicle = isPos ? 'In-Store Pickup' : deliveryMethod === 'pickup' ? 'Shop Pickup (Customer Collects)' : 'Motorcycle';
  let deliveryFeeStatus: string = isPos || deliveryMethod === 'pickup' ? 'free_pickup' : 'no_fee';
  let shipmentPlan: any[] = [];
  let isOutsideKigali = false;

  if (!isPos) {
    const calc = calculateCartDelivery({
      items: resolvedItems.map((r) => ({ product: r.product, quantity: r.qty })),
      deliveryMethod,
      district: resolvedDistrict === 'Flexible' ? '' : resolvedDistrict,
      sector: resolvedSector,
      customLocation: resolvedCustomLocation,
      latitude: resolvedLat,
      longitude: resolvedLng,
      config: checkoutConfig
    });
    isOutsideKigali = calc.isOutsideKigali;
    deliveryFee = calc.totalDeliveryFee;
    heavyFee = calc.weightFee;
    deliveryVehicle = calc.assignedVehicle;
    deliveryFeeStatus = calc.deliveryFeeStatus;
    shipmentPlan = calc.shipments || [];
  }

  const discount = Math.max(0, Math.round(Number(payload.discount_amount) || 0));
  const totalAmount = Math.max(0, subtotal - discount + deliveryFee);
  const now = new Date().toISOString();
  const orderId = `ord-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
  const orderNumber = isPos
    ? `ATL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
    : generateOrderNumber();

  const resolvedPaymentMethod = String(payload.payment_method || (isPos ? 'cash' : 'momo')).toLowerCase();
  const resolvedPaymentMode =
    payload.payment_mode ||
    (payload.order_type === 'whatsapp_quote'
      ? 'whatsapp'
      : resolvedPaymentMethod === 'cod' || resolvedPaymentMethod === 'cash'
      ? 'cod'
      : 'manual');

  const paymentStatus = isPos ? 'paid' : 'pending';
  const orderStatus = isPos ? 'completed' : 'pending';
  const fallbackAddr =
    deliveryMethod === 'pickup'
      ? `Shop Pickup — ${checkoutConfig.pickupAddress || 'Lambert Wamamaye Shop'}`
      : [resolvedCustomLocation, resolvedSector, resolvedDistrict].filter(Boolean).join(', ') ||
        'Home Delivery (Location to be confirmed)';
  const resolvedAddress = String(
    payload.delivery_address || payload.address || payload.street || fallbackAddr
  ).trim();

  const orderItems: OrderItem[] = resolvedItems.map((r, idx) => ({
    id: `oi-${Date.now()}-${idx}`,
    order_id: orderId,
    product_id: r.product.id,
    product_name: r.product.name,
    product_sku: r.product.sku,
    quantity: r.qty,
    unit_price: r.product.selling_price,
    unit_cost: r.product.purchase_cost,
    total_price: r.lineTotal
  }));

  let uploadedScreenshotUrl = '';
  let previewScreenshotUrl = '';
  if (resolvedPaymentMode === 'manual' && payload.payment_screenshot_data_url) {
    previewScreenshotUrl = payload.payment_screenshot_data_url;
    try {
      const maybeUrl = await uploadDataUrlIfNeeded(
        payload.payment_screenshot_data_url,
        'uploads',
        `payment-${orderNumber}`
      );
      if (/^https?:\/\//i.test(maybeUrl)) {
        uploadedScreenshotUrl = maybeUrl;
        previewScreenshotUrl = maybeUrl;
      }
    } catch {
      // Keep local preview on receipt even if storage bucket upload fails
    }
  }
  const cleanPaymentMessage = (payload.payment_message || '')
    .replace(/\s+/g, ' ')
    .replace(/\|/g, '/')
    .trim()
    .slice(0, 500);

  const newOrderRow = stripUndefined({
    id: orderId,
    order_number: orderNumber,
    customer_name: resolvedFullName,
    customer_phone: normalizedPhone,
    customer_email: payload.customer_email || null,
    delivery_address: resolvedAddress,
    district: resolvedDistrict,
    order_type: payload.order_type,
    payment_method: resolvedPaymentMethod,
    payment_status: paymentStatus,
    order_status: orderStatus,
    subtotal,
    discount_amount: discount,
    delivery_fee: deliveryFee,
    tax_amount: 0,
    total_amount: totalAmount,
    amount_paid: isPos ? totalAmount : 0,
    notes: [
      payload.notes || '',
      `Delivery Method: ${deliveryMethod === 'pickup' ? 'Shop Pickup' : 'Home Delivery'}`,
      `Fee Status: ${deliveryFeeStatus}`,
      deliveryVehicle ? `Vehicle: ${deliveryVehicle}` : '',
      resolvedCustomLocation ? `Custom Location: ${resolvedCustomLocation}` : '',
      resolvedPaymentMode === 'manual' && payload.transaction_id ? `Paid by: ${payload.transaction_id}` : '',
      resolvedPaymentMode === 'manual' && cleanPaymentMessage ? `Payment Msg: ${cleanPaymentMessage}` : '',
      resolvedPaymentMode === 'manual' && uploadedScreenshotUrl ? `Proof Screenshot: ${uploadedScreenshotUrl}` : '',
      resolvedLat && resolvedLng ? `Maps: ${buildGoogleMapsPinLink(resolvedLat, resolvedLng)}` : '',
      resolvedSector ? `Sector: ${resolvedSector}` : '',
      isOutsideKigali ? 'Area: Outside Configured Zones' : ''
    ]
      .filter(Boolean)
      .join(' | '),
    created_by: payload.created_by || (isPos ? 'POS Cashier' : 'Customer Self-Checkout'),
    created_at: now
  });

  const { error: orderErr } = await supabase.from('orders').insert(newOrderRow);
  if (orderErr) throw new Error(orderErr.message);

  // Insert order line items
  if (orderItems.length > 0) {
    await supabase.from('order_items').insert(orderItems.map((oi) => stripUndefined(oi as any)));
  }

  // Upsert customer record (best effort under RLS)
  const custId = `cust-${normalizedPhone.replace(/[^0-9]/g, '')}`;
  await supabase.from('customers').upsert(
    {
      id: custId,
      name: resolvedFullName,
      phone: normalizedPhone,
      email: payload.customer_email || '',
      address: resolvedAddress,
      district: resolvedDistrict || 'Flexible',
      created_at: now
    },
    { onConflict: 'id' }
  );

  const createdOrder = normalizeOrderRow(
    {
      ...newOrderRow,
      delivery_method: deliveryMethod,
      delivery_fee_status: deliveryFeeStatus,
      sector: resolvedSector,
      street: payload.street,
      landmark: payload.landmark,
      city: payload.city || 'Kigali',
      latitude: resolvedLat,
      longitude: resolvedLng,
      heavy_fee: heavyFee,
      delivery_vehicle: deliveryVehicle,
      delivery_date: payload.delivery_date || null,
      shipment_plan: shipmentPlan,
      payment_mode: resolvedPaymentMode,
      payment_phone: payload.payment_phone || normalizedPhone,
      transaction_id: payload.transaction_id || undefined,
      payment_message: cleanPaymentMessage || undefined,
      payment_screenshot_url: previewScreenshotUrl || undefined,
      tracking_stage: isPos ? 'delivered' : 'order_placed',
      tracking_updated_at: now
    },
    orderItems
  );

  // Emit admin notification if table exists
  saveOrderNotificationToSupabase({
    id: `onotif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    order_id: createdOrder.id,
    order_number: createdOrder.order_number,
    customer_name: createdOrder.customer_name,
    customer_phone: createdOrder.customer_phone,
    customer_email: createdOrder.customer_email,
    delivery_address: createdOrder.delivery_address,
    district: createdOrder.district,
    product_summary: orderItems.map((i) => `${i.quantity}x ${i.product_name}`).join(', '),
    total_amount: createdOrder.total_amount,
    payment_method: createdOrder.payment_method,
    order_status: createdOrder.order_status,
    created_at: now,
    is_read: 0
  }).catch(() => {});

  // Trigger automated WhatsApp Business Cloud API alerts ONLY after order & items are saved to Supabase
  const shouldNotifyWhatsApp = payload.notifyWhatsApp ?? !isPos;
  if (shouldNotifyWhatsApp) {
    triggerOrderWhatsAppNotifications(createdOrder.id, createdOrder.order_number).catch(() => {});
  }

  return { success: true, order: createdOrder };
}

export async function getSupabaseOrders(maxLimit = 250): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .order('created_at', { ascending: false })
    .limit(maxLimit);

  if (error) {
    // Fallback without join if FK missing
    const retry = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(maxLimit);
    if (retry.error) return [];
    return (retry.data || []).map((r) => normalizeOrderRow(r));
  }
  return (data || []).map((r) => normalizeOrderRow(r, r.order_items));
}

export async function getSupabaseOrderById(orderId: string): Promise<Order | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('id', orderId)
    .maybeSingle();
  if (error || !data) return null;
  return normalizeOrderRow(data, data.order_items);
}

export async function updateOrderStatusInSupabase(
  orderId: string,
  updates: {
    order_status?: string;
    payment_status?: string;
    tracking_stage?: string;
    tracking_notes?: string;
    delivery_status?: string;
  }
): Promise<void> {
  const patch = stripUndefined({
    order_status: updates.order_status,
    payment_status: updates.payment_status,
    tracking_stage: updates.tracking_stage,
    tracking_notes: updates.tracking_notes
  });
  const { error } = await supabase.from('orders').update(patch).eq('id', orderId);
  if (error) throw new Error(error.message);
}

export async function verifyManualPaymentInSupabase(
  orderId: string,
  decision: 'approve' | 'reject',
  notes?: string
): Promise<void> {
  const order = await getSupabaseOrderById(orderId);
  if (!order) throw new Error('Order not found');
  const patch =
    decision === 'approve'
      ? {
          payment_status: 'paid',
          order_status: 'processing',
          amount_paid: order.total_amount,
          notes: notes || order.notes || 'Manual MoMo payment verified.'
        }
      : {
          payment_status: 'pending',
          order_status: 'pending',
          notes: notes || 'Manual MoMo transaction could not be verified.'
        };
  const { error } = await supabase.from('orders').update(patch).eq('id', orderId);
  if (error) throw new Error(error.message);
}

export async function confirmCodPaymentInSupabase(orderId: string): Promise<void> {
  const order = await getSupabaseOrderById(orderId);
  if (!order) throw new Error('Order not found');
  const { error } = await supabase
    .from('orders')
    .update({
      payment_status: 'paid',
      order_status: 'completed',
      amount_paid: order.total_amount
    })
    .eq('id', orderId);
  if (error) throw new Error(error.message);
}

export async function saveWhatsappQuoteInSupabase(
  orderId: string,
  deliveryFee: number,
  notes?: string
): Promise<void> {
  const order = await getSupabaseOrderById(orderId);
  if (!order) throw new Error('Order not found');
  const fee = Math.max(0, Math.round(deliveryFee));
  const total = Math.max(0, order.subtotal - order.discount_amount + fee);
  const { error } = await supabase
    .from('orders')
    .update({
      delivery_fee: fee,
      total_amount: total,
      notes: notes || `WhatsApp delivery quote saved: FRW ${fee.toLocaleString()}`
    })
    .eq('id', orderId);
  if (error) throw new Error(error.message);
}

export async function processOrderReturnInSupabase(orderId: string, reason?: string): Promise<void> {
  const order = await getSupabaseOrderById(orderId);
  if (!order) throw new Error('Order not found');
  const { error } = await supabase
    .from('orders')
    .update({
      order_status: 'returned',
      payment_status: 'refunded',
      notes: reason || 'Order returned and refunded.'
    })
    .eq('id', orderId);
  if (error) throw new Error(error.message);
}

export function subscribeToSupabaseOrders(onUpdate: (orders: Order[]) => void): () => void {
  const channel = supabase
    .channel(`atlas-orders-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, async () => {
      onUpdate(await getSupabaseOrders());
    })
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// ============================================================
// CUSTOMERS, SUPPLIERS, INVENTORY, PURCHASE ORDERS
// ============================================================

export async function getSupabaseCustomers(maxLimit = 250): Promise<Customer[]> {
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(maxLimit);
  if (error) return [];
  return (data || []) as Customer[];
}

export async function getSupabaseSuppliers(): Promise<Supplier[]> {
  const { data, error } = await supabase.from('suppliers').select('*').order('name').limit(200);
  if (error) return [];
  return (data || []) as Supplier[];
}

export async function saveSupplierToSupabase(
  supplier: Omit<Supplier, 'id' | 'created_at'> & { id?: string }
): Promise<Supplier> {
  const id = supplier.id || `sup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const full: Supplier = {
    ...supplier,
    id,
    balance_owed: Math.max(0, Math.round(Number(supplier.balance_owed) || 0)),
    created_at: new Date().toISOString()
  };
  const { error } = await supabase.from('suppliers').upsert(stripUndefined(full as any), { onConflict: 'id' });
  if (error) throw new Error(error.message);
  return full;
}

export async function paySupplierBalanceInSupabase(supplierId: string, amount: number): Promise<void> {
  const { data, error } = await supabase
    .from('suppliers')
    .select('balance_owed')
    .eq('id', supplierId)
    .maybeSingle();
  if (error || !data) throw new Error('Supplier not found');
  const nextBal = Math.max(0, (Number(data.balance_owed) || 0) - Math.max(0, Math.round(amount)));
  const upd = await supabase.from('suppliers').update({ balance_owed: nextBal }).eq('id', supplierId);
  if (upd.error) throw new Error(upd.error.message);
}

export async function getSupabaseInventoryMovements(maxLimit = 200): Promise<InventoryMovement[]> {
  const { data, error } = await supabase
    .from('inventory_movements')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(maxLimit);
  if (error) return [];
  return (data || []) as InventoryMovement[];
}

export async function adjustInventoryInSupabase(params: {
  product_id: string;
  quantity_delta: number;
  movement_type?: string;
  reason?: string;
  notes?: string;
  user_name?: string;
}): Promise<{ new_quantity: number }> {
  const prod = (await supabase.from('products').select('id,name,sku,stock_quantity').eq('id', params.product_id).maybeSingle()).data;
  const prevQty = Number(prod?.stock_quantity) || 0;
  const newQty = Math.max(0, prevQty + Math.round(params.quantity_delta));

  if (hasExtendedProductCols !== false) {
    const upd = await supabase.from('products').update({ stock_quantity: newQty, updated_at: new Date().toISOString() }).eq('id', params.product_id);
    if (upd.error && isMissingColumnError(upd.error)) {
      hasExtendedProductCols = false;
    }
  }

  const movId = `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await supabase.from('inventory_movements').insert({
    id: movId,
    product_id: params.product_id,
    product_name: prod?.name || '',
    product_sku: prod?.sku || '',
    movement_type: params.movement_type || 'adjustment',
    quantity_delta: Math.round(params.quantity_delta),
    previous_quantity: prevQty,
    new_quantity: newQty,
    reason: params.reason || 'Manual stock adjustment',
    notes: params.notes || '',
    user_name: params.user_name || 'Admin',
    created_at: new Date().toISOString()
  });

  return { new_quantity: newQty };
}

export async function getSupabasePurchaseOrders(): Promise<PurchaseOrder[]> {
  const { data, error } = await supabase
    .from('purchase_orders')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(150);
  if (error) return [];
  return (data || []) as PurchaseOrder[];
}

export async function createPurchaseOrderInSupabase(params: {
  supplier_id: string;
  supplier_name?: string;
  items: Array<{ product_id: string; product_name?: string; quantity: number; unit_cost: number }>;
  notes?: string;
  created_by?: string;
}): Promise<PurchaseOrder> {
  const id = `po-${Date.now()}`;
  const poNumber = `PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const items: PurchaseOrderItem[] = params.items.map((i, idx) => ({
    id: `poi-${Date.now()}-${idx}`,
    purchase_order_id: id,
    product_id: i.product_id,
    product_name: i.product_name || '',
    quantity: Math.max(1, Math.round(i.quantity)),
    unit_cost: Math.max(0, Math.round(i.unit_cost)),
    total_cost: Math.max(1, Math.round(i.quantity)) * Math.max(0, Math.round(i.unit_cost)),
    quantity_received: 0
  }));
  const totalAmount = items.reduce((s, x) => s + x.total_cost, 0);
  const po: PurchaseOrder = {
    id,
    po_number: poNumber,
    supplier_id: params.supplier_id,
    supplier_name: params.supplier_name || '',
    status: 'ordered',
    total_amount: totalAmount,
    amount_paid: 0,
    payment_status: 'unpaid',
    notes: params.notes || '',
    created_by: params.created_by || 'Admin',
    created_at: new Date().toISOString(),
    items
  };
  const { error } = await supabase.from('purchase_orders').insert(stripUndefined({
    id: po.id,
    po_number: po.po_number,
    supplier_id: po.supplier_id,
    status: po.status,
    total_amount: po.total_amount,
    amount_paid: po.amount_paid,
    payment_status: po.payment_status,
    notes: po.notes,
    created_by: po.created_by,
    created_at: po.created_at
  }));
  if (error) throw new Error(error.message);
  return po;
}

export async function receivePurchaseOrderInSupabase(poId: string): Promise<void> {
  const { error } = await supabase
    .from('purchase_orders')
    .update({ status: 'received', received_at: new Date().toISOString() })
    .eq('id', poId);
  if (error) throw new Error(error.message);
}

// ============================================================
// PROMOTIONS, INQUIRIES, USERS, SETTINGS, AUDIT LOGS
// ============================================================

export async function getSupabasePromotions(): Promise<Promotion[]> {
  const { data, error } = await supabase.from('promotions').select('*').limit(50);
  if (error) return [];
  return (data || []) as Promotion[];
}

export async function getSupabaseInquiries(): Promise<Inquiry[]> {
  const { data, error } = await supabase
    .from('inquiries')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) return [];
  return (data || []) as Inquiry[];
}

export async function saveInquiryToSupabase(inquiry: {
  full_name: string;
  email?: string;
  phone?: string;
  subject?: string;
  message: string;
}): Promise<Inquiry> {
  const now = new Date().toISOString();
  const full: Inquiry = {
    id: `inq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: inquiry.full_name,
    email: inquiry.email || '',
    phone: inquiry.phone || '',
    subject: inquiry.subject || 'General Inquiry',
    message: inquiry.message,
    status: 'new',
    created_at: now
  };
  const { error } = await supabase.from('inquiries').insert(stripUndefined(full as any));
  if (error) throw new Error(error.message);
  return full;
}

export async function updateInquiryStatusInSupabase(inquiryId: string, status: string): Promise<void> {
  const { error } = await supabase.from('inquiries').update({ status }).eq('id', inquiryId);
  if (error) throw new Error(error.message);
}

export async function getSupabaseUsers(): Promise<User[]> {
  const { data, error } = await supabase
    .from('users')
    .select('id,username,email,full_name,role,phone,is_active,created_at,last_login,store_id')
    .limit(200);
  if (error) return [];
  return (data || []).map((u: any) => ({
    id: String(u.id),
    username: String(u.username || u.email || ''),
    email: String(u.email || ''),
    fullName: String(u.full_name || u.fullName || u.username || 'User'),
    role: (u.role || 'customer') as Role,
    phone: u.phone ? String(u.phone) : undefined,
    isActive: u.is_active === undefined ? true : Boolean(Number(u.is_active)),
    store_id: u.store_id ? String(u.store_id) : undefined,
    created_at: u.created_at ? String(u.created_at) : undefined
  }));
}

export async function updateUserRoleInSupabase(userId: string, role: Role): Promise<void> {
  const { error } = await supabase.from('users').update({ role }).eq('id', userId);
  if (error) throw new Error(error.message);
}

export async function getSupabaseSettings(): Promise<BusinessSettings | null> {
  const { data, error } = await supabase.from('business_settings').select('key,value').limit(200);
  if (error || !data || data.length === 0) return null;
  const map: Record<string, string> = {};
  for (const row of data) {
    if (row && row.key) map[String(row.key)] = String(row.value ?? '');
  }
  return map as BusinessSettings;
}

export async function saveSettingsToSupabase(
  settingsData: BusinessSettings,
  adminToken?: string
): Promise<void> {
  const entries = Object.entries(settingsData || {}).filter(([, v]) => v !== undefined);
  const rows: Array<{ key: string; value: string }> = [];
  for (const [k, v] of entries) {
    let strVal = String(v ?? '');
    if (strVal.startsWith('data:image/')) {
      strVal = await uploadDataUrlIfNeeded(strVal, 'logos', k);
    }
    rows.push({ key: k, value: strVal });
  }
  if (rows.length === 0) return;

  if (adminToken) {
    const serverRes = await saveAdminSettingsViaServer(rows, adminToken);
    if (serverRes.success) return;
    if (!serverRes.apiUnavailable || (serverRes.reason !== 'not_found' && serverRes.reason !== 'html_fallback')) {
      throw new Error(serverRes.error || 'Could not save settings.');
    }
  }

  const { error } = await supabase.from('business_settings').upsert(rows, { onConflict: 'key' });
  if (error) {
    if (/row-level security/i.test(error.message)) {
      throw new Error(
        'Cannot save settings directly from the browser because database protection (RLS) is enabled. Open the admin panel on your Vercel or Netlify deployment with SUPABASE_SERVICE_ROLE_KEY configured.'
      );
    }
    throw new Error(error.message);
  }
}

export function subscribeToSupabaseSettings(onUpdate: (settings: BusinessSettings) => void): () => void {
  const channel = supabase
    .channel(`atlas-settings-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'business_settings' }, async () => {
      const latest = await getSupabaseSettings();
      if (latest) onUpdate(latest);
    })
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export async function saveAuditLogToSupabase(log: AuditLog): Promise<void> {
  const id = log.id || `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await supabase.from('audit_logs').insert(
    stripUndefined({
      id,
      user_id: log.user_id || null,
      user_name: log.user_name || 'User',
      action: log.action,
      entity_type: log.entity_type,
      entity_id: log.entity_id || null,
      details: log.details,
      created_at: log.created_at || new Date().toISOString()
    })
  );
}

export async function getSupabaseAuditLogs(maxLimit = 200): Promise<AuditLog[]> {
  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(maxLimit);
  if (error) return [];
  return (data || []) as AuditLog[];
}

export async function buildInventoryCsvFromSupabase(): Promise<string> {
  const products = await getSupabaseProducts({ limit: 1000, includeInactive: true });
  const headers = ['ID', 'SKU', 'Name', 'Brand', 'Category', 'Buying Price', 'Selling Price', 'Stock', 'Min Stock', 'Status'];
  const escapeCsv = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.join(',')];
  for (const p of products) {
    lines.push(
      [
        p.id,
        p.sku,
        p.name,
        p.brand,
        p.category_name || p.category_id,
        p.purchase_cost,
        p.selling_price,
        p.stock_quantity,
        p.min_stock_level,
        p.is_active ? 'active' : 'archived'
      ]
        .map(escapeCsv)
        .join(',')
    );
  }
  return lines.join('\n');
}
