import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  runTransaction,
  increment,
  QueryDocumentSnapshot,
  DocumentData
} from 'firebase/firestore';
import {
  auth,
  db,
  OperationType,
  handleFirestoreError,
  logFirestoreWarning
} from '../firebase.ts';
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
import {
  calculateCartDelivery,
  getCheckoutDeliveryConfig,
  isDeliveryDateSelectable,
  validateRwandanMobile
} from '../utils/deliveryCalculator.ts';
import { buildGoogleMapsPinLink } from '../data/rwandaLocations.ts';
import { uploadDataUrlIfNeeded } from './firebaseStorage.ts';

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function normalizeProductDoc(id: string, data: DocumentData): Product {
  const now = new Date().toISOString();
  const gallery = Array.isArray(data.gallery_images)
    ? data.gallery_images.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
    : [];
  const imageUrl = typeof data.image_url === 'string' ? data.image_url : gallery[0] || '';
  return {
    id,
    name: String(data.name || 'Untitled Product'),
    sku: String(data.sku || id.toUpperCase()),
    barcode: data.barcode ? String(data.barcode) : undefined,
    category_id: String(data.category_id || 'cat-kitchen'),
    category_name: data.category_name ? String(data.category_name) : undefined,
    store_id: data.store_id ? String(data.store_id) : undefined,
    store_name: data.store_name ? String(data.store_name) : undefined,
    brand: String(data.brand || 'Atlas'),
    description: String(data.description || ''),
    purchase_cost: Number(data.purchase_cost) || 0,
    selling_price: Number(data.selling_price) || 0,
    stock_quantity: Number(data.stock_quantity ?? 0) || 0,
    min_stock_level: Number(data.min_stock_level ?? 5) || 5,
    is_featured: data.is_featured === true || Number(data.is_featured) === 1 ? 1 : 0,
    is_active: data.is_active === false || Number(data.is_active) === 0 ? 0 : 1,
    image_url: imageUrl,
    gallery_images: gallery.length > 0 ? gallery : imageUrl ? [imageUrl] : [],
    weight_kg: Number(data.weight_kg ?? 1) || 1,
    delivery_category: (data.delivery_category as any) || 'auto',
    delivery_vehicle_override: data.delivery_vehicle_override || null,
    created_at: String(data.created_at || now),
    updated_at: String(data.updated_at || now)
  };
}

function normalizeOrderDoc(id: string, data: DocumentData): Order {
  const now = new Date().toISOString();
  return {
    ...(data as any),
    id,
    order_number: String(data.order_number || id),
    customer_name: String(data.customer_name || data.full_name || 'Customer'),
    customer_phone: String(data.customer_phone || data.phone || ''),
    delivery_address: String(data.delivery_address || data.address || ''),
    district: String(data.district || 'Nyarugenge'),
    order_type: data.order_type === 'in_store' ? 'in_store' : 'online_delivery',
    payment_method: data.payment_method || 'cash',
    payment_status: data.payment_status || 'pending',
    order_status: data.order_status || 'pending',
    subtotal: Number(data.subtotal) || 0,
    discount_amount: Number(data.discount_amount) || 0,
    delivery_fee: Number(data.delivery_fee) || 0,
    heavy_fee: Number(data.heavy_fee) || 0,
    tax_amount: Number(data.tax_amount) || 0,
    total_amount: Number(data.total_amount) || 0,
    amount_paid: Number(data.amount_paid) || 0,
    items: Array.isArray(data.items) ? data.items : [],
    shipment_plan: Array.isArray(data.shipment_plan) ? data.shipment_plan : [],
    created_at: String(data.created_at || now)
  };
}

// ============================================================
// PRODUCTS (CRUD + Pagination + Realtime onSnapshot)
// ============================================================
export async function getFirestoreProducts(options?: {
  activeOnly?: boolean;
  maxLimit?: number;
}): Promise<Product[]> {
  const maxLimit = options?.maxLimit ?? 500;
  try {
    const q = query(collection(db, 'products'), orderBy('created_at', 'desc'), limit(maxLimit));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => normalizeProductDoc(d.id, d.data()));
    return options?.activeOnly ? items.filter((p) => p.is_active !== 0) : items;
  } catch (error) {
    // Fallback without orderBy in case created_at index is missing
    try {
      const snap = await getDocs(query(collection(db, 'products'), limit(maxLimit)));
      const items = snap.docs.map((d) => normalizeProductDoc(d.id, d.data()));
      return options?.activeOnly ? items.filter((p) => p.is_active !== 0) : items;
    } catch (innerErr) {
      logFirestoreWarning(innerErr, OperationType.LIST, 'products');
      return [];
    }
  }
}

export async function getFirestoreProductsPage(options: {
  pageSize?: number;
  lastDoc?: QueryDocumentSnapshot<DocumentData> | null;
  categoryId?: string;
}): Promise<{
  products: Product[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}> {
  const pageSize = options.pageSize ?? 24;
  try {
    const constraints: any[] = [];
    if (options.categoryId && options.categoryId !== 'all') {
      constraints.push(where('category_id', '==', options.categoryId));
    }
    constraints.push(orderBy('created_at', 'desc'));
    if (options.lastDoc) {
      constraints.push(startAfter(options.lastDoc));
    }
    constraints.push(limit(pageSize));
    const snap = await getDocs(query(collection(db, 'products'), ...constraints));
    const products = snap.docs.map((d) => normalizeProductDoc(d.id, d.data()));
    const nextCursor = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return {
      products,
      lastDoc: nextCursor,
      hasMore: snap.docs.length === pageSize
    };
  } catch (err) {
    logFirestoreWarning(err, OperationType.LIST, 'products');
    return { products: [], lastDoc: null, hasMore: false };
  }
}

export async function saveProductToFirestore(product: Partial<Product> & { id?: string; name: string }): Promise<Product> {
  const now = new Date().toISOString();
  const id = (product.id && product.id.trim()) || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  let imageUrl = (product.image_url || '').trim();
  if (imageUrl.startsWith('data:image/')) {
    imageUrl = await uploadDataUrlIfNeeded(imageUrl, 'products', id);
  }

  let gallery: string[] = [];
  if (Array.isArray(product.gallery_images)) {
    const processed: string[] = [];
    for (let i = 0; i < product.gallery_images.length; i++) {
      const raw = String(product.gallery_images[i] || '').trim();
      if (!raw) continue;
      if (raw.startsWith('data:image/')) {
        const uploaded = await uploadDataUrlIfNeeded(raw, 'gallery', `${id}-${i}`);
        processed.push(uploaded);
      } else {
        processed.push(raw);
      }
    }
    gallery = processed;
  }
  if (!imageUrl && gallery.length > 0) imageUrl = gallery[0];
  if (imageUrl && !gallery.includes(imageUrl)) gallery = [imageUrl, ...gallery];

  const payload: Product = {
    id,
    name: product.name.trim(),
    sku: (product.sku || `SKU-${id.slice(-6)}`).trim().toUpperCase(),
    barcode: product.barcode || undefined,
    category_id: product.category_id || 'cat-kitchen',
    category_name: product.category_name || undefined,
    store_id: product.store_id || undefined,
    store_name: product.store_name || undefined,
    brand: (product.brand || 'Atlas').trim(),
    description: product.description || '',
    purchase_cost: Math.max(0, Math.round(Number(product.purchase_cost) || 0)),
    selling_price: Math.max(0, Math.round(Number(product.selling_price) || 0)),
    stock_quantity: Math.max(0, Math.round(Number(product.stock_quantity) || 0)),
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

  try {
    await setDoc(doc(db, 'products', id), stripUndefined(payload), { merge: true });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${id}`);
  }
}

export async function updateProductInFirestore(productId: string, updates: Partial<Product>): Promise<void> {
  const cleanUpdates: Record<string, any> = { ...updates, updated_at: new Date().toISOString() };
  if (typeof cleanUpdates.image_url === 'string' && cleanUpdates.image_url.startsWith('data:image/')) {
    cleanUpdates.image_url = await uploadDataUrlIfNeeded(cleanUpdates.image_url, 'products', productId);
  }
  if (Array.isArray(cleanUpdates.gallery_images)) {
    const out: string[] = [];
    for (let i = 0; i < cleanUpdates.gallery_images.length; i++) {
      const g = String(cleanUpdates.gallery_images[i] || '').trim();
      if (!g) continue;
      out.push(g.startsWith('data:image/') ? await uploadDataUrlIfNeeded(g, 'gallery', `${productId}-${i}`) : g);
    }
    cleanUpdates.gallery_images = out;
  }
  try {
    await updateDoc(doc(db, 'products', productId), stripUndefined(cleanUpdates));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function seedProductsToFirestoreIfEmpty(_catalog: Product[]): Promise<void> {
  // Seeding disabled in runtime; migration runs via scripts/migrate-to-firebase.ts
}

export function subscribeToFirestoreProducts(onUpdate: (products: Product[]) => void): () => void {
  const q = query(collection(db, 'products'), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => normalizeProductDoc(d.id, d.data()))
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
      onUpdate(list);
    },
    (error) => {
      logFirestoreWarning(error, OperationType.LIST, 'products');
    }
  );
}

// ============================================================
// CATEGORIES (CRUD + Realtime onSnapshot)
// ============================================================
export async function getFirestoreCategories(): Promise<Category[]> {
  try {
    const snap = await getDocs(query(collection(db, 'categories'), limit(200)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || d.id),
          slug: String(data.slug || d.id),
          description: String(data.description || ''),
          parent_id: data.parent_id ? String(data.parent_id) : undefined,
          created_at: data.created_at ? String(data.created_at) : undefined
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'categories');
    return [];
  }
}

export async function saveCategoryToFirestore(category: Category): Promise<void> {
  const id = category.id || `cat-${Date.now()}`;
  const slug =
    category.slug ||
    category.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') ||
    id;
  try {
    await setDoc(
      doc(db, 'categories', id),
      stripUndefined({
        ...category,
        id,
        slug,
        description: category.description || '',
        created_at: category.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      }),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${id}`);
  }
}

export async function deleteCategoryFromFirestore(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function seedCategoriesToFirestoreIfEmpty(_categories: Category[]): Promise<void> {
  // Handled via migration script
}

export function subscribeToFirestoreCategories(onUpdate: (categories: Category[]) => void): () => void {
  const q = query(collection(db, 'categories'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || d.id),
            slug: String(data.slug || d.id),
            description: String(data.description || ''),
            parent_id: data.parent_id ? String(data.parent_id) : undefined,
            created_at: data.created_at ? String(data.created_at) : undefined
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
      onUpdate(list);
    },
    (error) => {
      logFirestoreWarning(error, OperationType.LIST, 'categories');
    }
  );
}

// ============================================================
// WHOLESALE STORES
// ============================================================
export async function saveWholesaleStoreToFirestore(store: WholesaleStore): Promise<void> {
  const id = store.id || `store-${Date.now()}`;
  try {
    await setDoc(
      doc(db, 'wholesale_stores', id),
      stripUndefined({
        ...store,
        id,
        created_at: store.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      }),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `wholesale_stores/${id}`);
  }
}

export async function getFirestoreWholesaleStores(): Promise<WholesaleStore[]> {
  try {
    const snap = await getDocs(query(collection(db, 'wholesale_stores'), limit(200)));
    return snap.docs.map((d) => ({ ...(d.data() as WholesaleStore), id: d.id }));
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'wholesale_stores');
    return [];
  }
}

export function subscribeToFirestoreWholesaleStores(onUpdate: (stores: WholesaleStore[]) => void): () => void {
  const q = query(collection(db, 'wholesale_stores'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => ({ ...(d.data() as WholesaleStore), id: d.id })));
    },
    (error) => logFirestoreWarning(error, OperationType.LIST, 'wholesale_stores')
  );
}

// ============================================================
// CART & ORDER NOTIFICATIONS (Realtime onSnapshot)
// ============================================================
export async function saveCartNotificationToFirestore(notif: CartNotification): Promise<void> {
  const id = notif.id || `cnotif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(
      doc(db, 'cart_notifications', id),
      stripUndefined({
        ...notif,
        id,
        is_read: notif.is_read ? 1 : 0,
        created_at: notif.created_at || new Date().toISOString()
      }),
      { merge: true }
    );
  } catch (error) {
    logFirestoreWarning(error, OperationType.CREATE, `cart_notifications/${id}`);
  }
}

export function subscribeToFirestoreCartNotifications(
  onUpdate: (notifications: CartNotification[]) => void
): () => void {
  const q = query(collection(db, 'cart_notifications'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ ...(d.data() as CartNotification), id: d.id }))
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
      onUpdate(list);
    },
    (error) => logFirestoreWarning(error, OperationType.LIST, 'cart_notifications')
  );
}

export async function markCartNotificationReadInFirestore(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'cart_notifications', id), { is_read: 1 });
  } catch (error) {
    logFirestoreWarning(error, OperationType.UPDATE, `cart_notifications/${id}`);
  }
}

export async function getFirestoreCartNotifications(): Promise<CartNotification[]> {
  try {
    const snap = await getDocs(query(collection(db, 'cart_notifications'), limit(50)));
    return snap.docs
      .map((d) => ({ ...(d.data() as CartNotification), id: d.id }))
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'cart_notifications');
    return [];
  }
}

export async function saveOrderNotificationToFirestore(notif: OrderNotification): Promise<void> {
  const id = notif.id || `onotif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(
      doc(db, 'order_notifications', id),
      stripUndefined({
        ...notif,
        id,
        is_read: notif.is_read ? 1 : 0,
        created_at: notif.created_at || new Date().toISOString()
      }),
      { merge: true }
    );
  } catch (error) {
    logFirestoreWarning(error, OperationType.CREATE, `order_notifications/${id}`);
  }
}

export function subscribeToFirestoreOrderNotifications(
  onUpdate: (notifications: OrderNotification[]) => void
): () => void {
  const q = query(collection(db, 'order_notifications'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ ...(d.data() as OrderNotification), id: d.id }))
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
      onUpdate(list);
    },
    (error) => logFirestoreWarning(error, OperationType.LIST, 'order_notifications')
  );
}

export async function markOrderNotificationReadInFirestore(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'order_notifications', id), { is_read: 1 });
  } catch (error) {
    logFirestoreWarning(error, OperationType.UPDATE, `order_notifications/${id}`);
  }
}

export async function getFirestoreOrderNotifications(): Promise<OrderNotification[]> {
  try {
    const snap = await getDocs(query(collection(db, 'order_notifications'), limit(50)));
    return snap.docs
      .map((d) => ({ ...(d.data() as OrderNotification), id: d.id }))
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'order_notifications');
    return [];
  }
}

// ============================================================
// ORDERS (Atomic creation with stock deduction, returns, payment verification)
// ============================================================
function generateOrderNumber(): string {
  return `ORD-${Math.floor(1000 + Math.random() * 9000)}`;
}

export interface CreateOrderPayload {
  customer_id?: string;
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
  cell?: string;
  village?: string;
  latitude?: number | null;
  longitude?: number | null;
  delivery_lat?: number | null;
  delivery_lng?: number | null;
  geocode_metadata?: any;
  order_type: 'in_store' | 'online_delivery';
  payment_method: 'cash' | 'momo' | 'airtel' | 'bank_transfer' | 'card';
  payment_mode?: string;
  payment_phone?: string | null;
  transaction_id?: string | null;
  payment_reference?: string | null;
  delivery_date?: string | null;
  idempotency_key?: string | null;
  discount_amount?: number;
  delivery_fee?: number;
  notes?: string;
  created_by?: string;
  items: Array<{ product_id: string; product_name?: string; quantity: number }>;
}

export async function createOrderInFirestore(
  payload: CreateOrderPayload
): Promise<{ success: boolean; order: Order; deduplicated?: boolean }> {
  const isPos = payload.order_type === 'in_store';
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

  // Idempotency check (soft-fail for unauthenticated guest shoppers whose rules restrict listing orders)
  if (payload.idempotency_key?.trim() && auth.currentUser) {
    try {
      const existingSnap = await getDocs(
        query(collection(db, 'orders'), where('idempotency_key', '==', payload.idempotency_key.trim()), limit(1))
      );
      if (!existingSnap.empty) {
        const existingDoc = existingSnap.docs[0];
        return {
          success: true,
          deduplicated: true,
          order: normalizeOrderDoc(existingDoc.id, existingDoc.data())
        };
      }
    } catch (err) {
      logFirestoreWarning(err, OperationType.LIST, 'orders');
    }
  }

  const settings = (await getFirestoreSettings()) || {};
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

  const resolvedDistrict = String(payload.district || (isPos ? 'Nyarugenge' : '')).trim() || 'Nyarugenge';
  const resolvedSector = String(payload.sector || '').trim();

  if (!isPos && ['Nyarugenge', 'Gasabo', 'Kicukiro'].includes(resolvedDistrict)) {
    const allowedSectors = checkoutConfig.locations[resolvedDistrict] || [];
    if (!resolvedSector || !allowedSectors.some((s) => s.toLowerCase() === resolvedSector.toLowerCase())) {
      throw new Error(`Invalid sector "${resolvedSector}" for district ${resolvedDistrict}.`);
    }
  }

  const now = new Date().toISOString();
  const orderId = `ord-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
  const orderNumber = isPos
    ? `ATL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
    : generateOrderNumber();

  let productSummary = '';

  const createdOrder: Order = await runTransaction(db, async (tx) => {
    const resolvedItems: Array<{
      product: Product;
      qty: number;
      lineTotal: number;
    }> = [];
    let subtotal = 0;

    for (const item of payload.items) {
      const prodRef = doc(db, 'products', item.product_id);
      const prodSnap = await tx.get(prodRef);
      if (!prodSnap.exists()) {
        throw new Error(`Product "${item.product_name || item.product_id}" is no longer available.`);
      }
      const prod = normalizeProductDoc(prodSnap.id, prodSnap.data());
      if (prod.is_active === 0) {
        throw new Error(`Product "${prod.name}" is inactive.`);
      }
      const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
      if (prod.stock_quantity < qty) {
        throw new Error(`Insufficient stock for "${prod.name}". Available: ${prod.stock_quantity}, Requested: ${qty}.`);
      }
      const lineTotal = Math.round(prod.selling_price) * qty;
      subtotal += lineTotal;
      resolvedItems.push({ product: prod, qty, lineTotal });
    }

    const discount = Math.max(0, Math.round(Number(payload.discount_amount) || 0));
    let deliveryFee = 0;
    let heavyFee = 0;
    let deliveryVehicle = isPos ? 'In-Store Pickup' : 'Motorcycle';
    let shipmentPlan: any[] = [];
    let deliveryDate: string | null = payload.delivery_date?.trim() || null;
    let workflowStatus = 'PAID';
    let paymentStatus: 'pending' | 'partial' | 'paid' | 'refunded' = 'paid';
    let orderStatus: 'pending' | 'processing' | 'completed' | 'cancelled' | 'returned' = isPos ? 'completed' : 'processing';
    let deliveryStatus = isPos ? 'delivered' : 'pending';
    let resolvedPaymentMethod = payload.payment_method || 'cash';
    let resolvedPaymentMode = isPos ? 'pos' : String(payload.payment_mode || (resolvedPaymentMethod === 'cash' ? 'cod' : 'manual'));
    let resolvedPaymentPhone: string | null = payload.payment_phone || null;
    let resolvedTxId: string | null = null;

    if (!isPos) {
      const calc = calculateCartDelivery({
        items: resolvedItems.map((r) => ({ product: r.product, quantity: r.qty })),
        district: resolvedDistrict,
        sector: resolvedSector,
        latitude: resolvedLat,
        longitude: resolvedLng,
        geocodeMetadata: payload.geocode_metadata,
        config: checkoutConfig
      });

      if (calc.isOutsideKigali) {
        if (resolvedPaymentMode !== 'whatsapp_quote') {
          throw new Error('Delivery outside Kigali requires WhatsApp quotation.');
        }
        deliveryFee = 0;
        heavyFee = 0;
        deliveryVehicle = 'WhatsApp Custom Quote';
        workflowStatus = 'WAITING_FOR_WHATSAPP_CONFIRMATION';
        paymentStatus = 'pending';
        orderStatus = 'pending';
        deliveryStatus = 'awaiting_whatsapp_quote';
      } else {
        deliveryFee = calc.totalDeliveryFee;
        heavyFee = calc.weightFee;
        deliveryVehicle = calc.assignedVehicle;
        shipmentPlan = calc.shipments;

        if (calc.requiresDateBooking && !deliveryDate) {
          throw new Error('Please book an available delivery date for Very Heavy items.');
        }
        if (deliveryDate && calc.showDateCalendar) {
          const check = isDeliveryDateSelectable(deliveryDate, checkoutConfig);
          if (!check.valid) throw new Error(check.error || 'Selected delivery date is unavailable.');
        }

        if (resolvedPaymentMethod === 'cash' || resolvedPaymentMode === 'cod') {
          if (!checkoutConfig.codEnabled) {
            throw new Error('Cash on Delivery is currently disabled by administrator.');
          }
          resolvedPaymentMethod = 'cash';
          resolvedPaymentMode = 'cod';
          workflowStatus = 'COD_PENDING';
          paymentStatus = 'pending';
          orderStatus = 'processing';
        } else if (resolvedPaymentMode === 'manual') {
          const cleanTx = String(payload.transaction_id || '').trim();
          if (cleanTx.length < 4) {
            throw new Error('Please enter your Mobile Money Transaction ID for verification.');
          }
          resolvedTxId = cleanTx;
          workflowStatus = 'PENDING_VERIFICATION';
          paymentStatus = 'pending';
          orderStatus = 'pending';
        } else {
          workflowStatus = 'PAID';
          paymentStatus = 'paid';
          orderStatus = 'processing';
        }
      }
    } else {
      deliveryFee = Math.round(Number(payload.delivery_fee) || 0);
    }

    const totalAmount = Math.max(0, subtotal - discount + deliveryFee);
    const amountPaid = paymentStatus === 'paid' ? totalAmount : 0;
    const resolvedAddress =
      payload.address ||
      payload.delivery_address ||
      [payload.street, payload.landmark, resolvedSector, resolvedDistrict, payload.city || 'Kigali']
        .filter(Boolean)
        .join(', ') ||
      (isPos ? 'In-Store Walk-in' : 'Kigali, Rwanda');

    const orderItems: OrderItem[] = resolvedItems.map((r, idx) => ({
      id: `item-${Date.now()}-${idx}`,
      order_id: orderId,
      product_id: r.product.id,
      product_name: r.product.name,
      product_sku: r.product.sku,
      quantity: r.qty,
      unit_price: Math.round(r.product.selling_price),
      unit_cost: Math.round(r.product.purchase_cost),
      total_price: r.lineTotal
    }));

    productSummary = orderItems.map((i) => (i.quantity > 1 ? `${i.product_name} (x${i.quantity})` : i.product_name)).join(', ');

    const newOrder: Order = {
      id: orderId,
      order_number: orderNumber,
      customer_id: payload.customer_id || undefined,
      full_name: resolvedFullName,
      phone: normalizedPhone,
      customer_name: resolvedFullName,
      customer_phone: normalizedPhone,
      customer_email: payload.customer_email || undefined,
      address: resolvedAddress,
      street: payload.street || undefined,
      landmark: payload.landmark || undefined,
      city: ['Nyarugenge', 'Gasabo', 'Kicukiro'].includes(resolvedDistrict) ? 'Kigali' : payload.city || 'Rwanda',
      delivery_address: resolvedAddress,
      district: resolvedDistrict,
      sector: resolvedSector || undefined,
      cell: payload.cell || undefined,
      village: payload.village || undefined,
      delivery_lat: resolvedLat ?? undefined,
      delivery_lng: resolvedLng ?? undefined,
      latitude: resolvedLat,
      longitude: resolvedLng,
      maps_link: buildGoogleMapsPinLink(resolvedLat, resolvedLng),
      order_type: payload.order_type,
      payment_method: resolvedPaymentMethod,
      payment_mode: resolvedPaymentMode,
      payment_phone: resolvedPaymentPhone,
      transaction_id: resolvedTxId,
      payment_reference: payload.payment_reference || null,
      payment_status: paymentStatus,
      order_status: orderStatus,
      status: workflowStatus,
      delivery_status: deliveryStatus,
      subtotal,
      discount_amount: discount,
      delivery_fee: deliveryFee,
      heavy_fee: heavyFee,
      tax_amount: 0,
      total_amount: totalAmount,
      amount_paid: amountPaid,
      delivery_vehicle: deliveryVehicle,
      delivery_date: deliveryDate,
      shipment_plan: shipmentPlan,
      idempotency_key: payload.idempotency_key?.trim() || null,
      notes: payload.notes || '',
      tracking_stage: isPos ? 'delivered' : 'order_placed',
      tracking_updated_at: now,
      created_by: payload.created_by || (isPos ? 'POS Cashier' : 'Customer Self-Checkout'),
      checkout_date: now,
      created_at: now,
      items: orderItems
    };

    tx.set(
      doc(db, 'orders', orderId),
      stripUndefined({
        ...newOrder,
        customer_uid: auth.currentUser?.uid || null
      })
    );

    // Deduct stock & record inventory movements atomically
    for (const r of resolvedItems) {
      const nextStock = Math.max(0, r.product.stock_quantity - r.qty);
      tx.update(doc(db, 'products', r.product.id), {
        stock_quantity: nextStock,
        updated_at: now
      });
      const movId = `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      tx.set(
        doc(db, 'inventory_movements', movId),
        stripUndefined({
          id: movId,
          product_id: r.product.id,
          product_name: r.product.name,
          product_sku: r.product.sku,
          movement_type: 'sale_deduction',
          quantity_delta: -r.qty,
          previous_quantity: r.product.stock_quantity,
          new_quantity: nextStock,
          unit_cost: r.product.purchase_cost,
          reference_id: orderNumber,
          reason: isPos ? 'In-store POS Sale' : 'Online Checkout Order',
          notes: `Order ${orderNumber}`,
          user_name: payload.created_by || 'Customer',
          created_at: now
        })
      );
    }

    // Upsert customer record keyed by normalized phone
    const custId = `cust-${normalizedPhone.replace(/[^0-9]/g, '')}`;
    const custRef = doc(db, 'customers', custId);
    tx.set(
      custRef,
      stripUndefined({
        id: custId,
        name: resolvedFullName,
        phone: normalizedPhone,
        email: payload.customer_email || '',
        address: resolvedAddress,
        district: resolvedDistrict,
        total_spent: increment(totalAmount),
        order_count: increment(1),
        loyalty_points: increment(Math.floor(totalAmount / 10000)),
        created_at: now,
        updated_at: now
      }),
      { merge: true }
    );

    return newOrder;
  });

  // Trigger live admin order notification
  saveOrderNotificationToFirestore({
    id: `onotif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    order_id: createdOrder.id,
    order_number: createdOrder.order_number,
    customer_name: createdOrder.customer_name,
    customer_phone: createdOrder.customer_phone,
    customer_email: createdOrder.customer_email,
    delivery_address: createdOrder.delivery_address,
    district: createdOrder.district,
    product_summary: productSummary,
    total_amount: createdOrder.total_amount,
    payment_method: createdOrder.payment_method,
    order_status: createdOrder.status || createdOrder.order_status,
    created_at: now,
    is_read: 0
  }).catch(() => {});

  return { success: true, order: createdOrder };
}

export async function saveOrderToFirestore(order: Order): Promise<void> {
  try {
    await setDoc(doc(db, 'orders', order.id), stripUndefined(order), { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${order.id}`);
  }
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  updates: Record<string, any>
): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'orders', orderId),
      stripUndefined({
        ...updates,
        tracking_updated_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function verifyManualPaymentInFirestore(
  orderId: string,
  decision: 'approve' | 'reject',
  notes?: string
): Promise<void> {
  const now = new Date().toISOString();
  const orderSnap = await getDoc(doc(db, 'orders', orderId));
  if (!orderSnap.exists()) throw new Error('Order not found');
  const orderData = orderSnap.data();

  if (decision === 'approve') {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'PAID',
      payment_status: 'paid',
      order_status: 'processing',
      amount_paid: Number(orderData.total_amount) || 0,
      tracking_stage: 'confirmed',
      tracking_notes: notes || 'Manual MoMo payment verified by administrator.',
      tracking_updated_at: now,
      updated_at: now
    });
  } else {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'PAYMENT_REJECTED',
      payment_status: 'pending',
      order_status: 'pending',
      tracking_notes: notes || 'Manual MoMo transaction could not be verified.',
      tracking_updated_at: now,
      updated_at: now
    });
  }
}

export async function confirmCodPaymentInFirestore(orderId: string): Promise<void> {
  const now = new Date().toISOString();
  const orderSnap = await getDoc(doc(db, 'orders', orderId));
  if (!orderSnap.exists()) throw new Error('Order not found');
  const orderData = orderSnap.data();

  await updateDoc(doc(db, 'orders', orderId), {
    status: 'PAID',
    payment_status: 'paid',
    order_status: 'completed',
    delivery_status: 'delivered',
    amount_paid: Number(orderData.total_amount) || 0,
    tracking_stage: 'delivered',
    tracking_notes: 'Cash on Delivery payment collected and confirmed.',
    tracking_updated_at: now,
    updated_at: now
  });
}

export async function saveWhatsappQuoteInFirestore(
  orderId: string,
  deliveryFee: number,
  notes?: string
): Promise<void> {
  const now = new Date().toISOString();
  const orderSnap = await getDoc(doc(db, 'orders', orderId));
  if (!orderSnap.exists()) throw new Error('Order not found');
  const d = orderSnap.data();
  const fee = Math.max(0, Math.round(deliveryFee));
  const total = Math.max(0, (Number(d.subtotal) || 0) - (Number(d.discount_amount) || 0) + fee);
  await updateDoc(doc(db, 'orders', orderId), {
    delivery_fee: fee,
    total_amount: total,
    tracking_notes: notes || `WhatsApp delivery quote saved: FRW ${fee.toLocaleString()}`,
    tracking_updated_at: now,
    updated_at: now
  });
}

export async function processOrderReturnInFirestore(orderId: string, reason?: string): Promise<void> {
  const now = new Date().toISOString();
  await runTransaction(db, async (tx) => {
    const orderRef = doc(db, 'orders', orderId);
    const snap = await tx.get(orderRef);
    if (!snap.exists()) throw new Error('Order not found');
    const ord = normalizeOrderDoc(snap.id, snap.data());
    if (ord.order_status === 'returned' || ord.order_status === 'cancelled') {
      throw new Error('Order has already been returned or cancelled.');
    }

    for (const item of ord.items || []) {
      const prodRef = doc(db, 'products', item.product_id);
      const prodSnap = await tx.get(prodRef);
      if (prodSnap.exists()) {
        const curStock = Number(prodSnap.data().stock_quantity) || 0;
        const nextStock = curStock + Number(item.quantity || 0);
        tx.update(prodRef, { stock_quantity: nextStock, updated_at: now });
        const movId = `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        tx.set(doc(db, 'inventory_movements', movId), {
          id: movId,
          product_id: item.product_id,
          product_name: item.product_name,
          product_sku: item.product_sku,
          movement_type: 'return_restock',
          quantity_delta: Number(item.quantity || 0),
          previous_quantity: curStock,
          new_quantity: nextStock,
          reference_id: ord.order_number,
          reason: reason || 'Customer Order Return',
          created_at: now
        });
      }
    }

    tx.update(orderRef, {
      order_status: 'returned',
      payment_status: 'refunded',
      status: 'REFUNDED',
      tracking_stage: 'cancelled',
      tracking_notes: reason || 'Order returned and stock restored.',
      tracking_updated_at: now,
      updated_at: now
    });
  });
}

export async function getFirestoreOrders(maxLimit = 250): Promise<Order[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(maxLimit)));
    return snap.docs
      .map((d) => normalizeOrderDoc(d.id, d.data()))
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'orders');
    return [];
  }
}

export async function getFirestoreOrderById(orderId: string): Promise<Order | null> {
  try {
    const snap = await getDoc(doc(db, 'orders', orderId));
    return snap.exists() ? normalizeOrderDoc(snap.id, snap.data()) : null;
  } catch (error) {
    logFirestoreWarning(error, OperationType.GET, `orders/${orderId}`);
    return null;
  }
}

export async function getFirestoreOrderByNumber(orderNumber: string): Promise<Order | null> {
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('order_number', '==', orderNumber.trim().toUpperCase()), limit(1))
    );
    if (snap.empty) return null;
    return normalizeOrderDoc(snap.docs[0].id, snap.docs[0].data());
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'orders');
    return null;
  }
}

export function subscribeToFirestoreOrders(onUpdate: (orders: Order[]) => void): () => void {
  const q = query(collection(db, 'orders'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => normalizeOrderDoc(d.id, d.data()))
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
      onUpdate(list);
    },
    (error) => logFirestoreWarning(error, OperationType.LIST, 'orders')
  );
}

// ============================================================
// CUSTOMERS, SUPPLIERS, INVENTORY MOVEMENTS, PURCHASE ORDERS
// ============================================================
export async function getFirestoreCustomers(maxLimit = 250): Promise<Customer[]> {
  try {
    const snap = await getDocs(query(collection(db, 'customers'), limit(maxLimit)));
    return snap.docs.map((d) => ({ ...(d.data() as Customer), id: d.id }));
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'customers');
    return [];
  }
}

export async function getFirestoreSuppliers(): Promise<Supplier[]> {
  try {
    const snap = await getDocs(query(collection(db, 'suppliers'), limit(200)));
    return snap.docs.map((d) => ({ ...(d.data() as Supplier), id: d.id }));
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'suppliers');
    return [];
  }
}

export async function saveSupplierToFirestore(supplier: Omit<Supplier, 'id' | 'created_at'> & { id?: string }): Promise<Supplier> {
  const now = new Date().toISOString();
  const id = supplier.id || `sup-${Date.now()}`;
  const full: Supplier = {
    id,
    name: supplier.name,
    contact_person: supplier.contact_person || '',
    phone: supplier.phone || '',
    email: supplier.email || '',
    address: supplier.address || '',
    balance_owed: Math.max(0, Number(supplier.balance_owed) || 0),
    notes: supplier.notes || '',
    created_at: now
  };
  await setDoc(doc(db, 'suppliers', id), stripUndefined(full), { merge: true });
  return full;
}

export async function paySupplierBalanceInFirestore(supplierId: string, amount: number): Promise<void> {
  const payAmount = Math.max(0, Math.round(amount));
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'suppliers', supplierId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Supplier not found');
    const cur = Number(snap.data().balance_owed) || 0;
    tx.update(ref, { balance_owed: Math.max(0, cur - payAmount), updated_at: new Date().toISOString() });
  });
}

export async function getFirestoreInventoryMovements(maxLimit = 200): Promise<InventoryMovement[]> {
  try {
    const snap = await getDocs(query(collection(db, 'inventory_movements'), limit(maxLimit)));
    return snap.docs
      .map((d) => ({ ...(d.data() as InventoryMovement), id: d.id }))
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'inventory_movements');
    return [];
  }
}

export async function adjustInventoryInFirestore(params: {
  product_id: string;
  movement_type: InventoryMovement['movement_type'];
  quantity_delta: number;
  reason?: string;
  notes?: string;
  user_id?: string;
  user_name?: string;
}): Promise<{ newQuantity: number }> {
  const now = new Date().toISOString();
  let newQuantity = 0;

  await runTransaction(db, async (tx) => {
    const prodRef = doc(db, 'products', params.product_id);
    const snap = await tx.get(prodRef);
    if (!snap.exists()) throw new Error('Product not found');
    const prod = snap.data();
    const prev = Number(prod.stock_quantity) || 0;
    newQuantity = Math.max(0, prev + Math.round(params.quantity_delta));
    tx.update(prodRef, { stock_quantity: newQuantity, updated_at: now });

    const movId = `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    tx.set(
      doc(db, 'inventory_movements', movId),
      stripUndefined({
        id: movId,
        product_id: params.product_id,
        product_name: prod.name || '',
        product_sku: prod.sku || '',
        movement_type: params.movement_type,
        quantity_delta: newQuantity - prev,
        previous_quantity: prev,
        new_quantity: newQuantity,
        unit_cost: Number(prod.purchase_cost) || 0,
        reason: params.reason || params.movement_type,
        notes: params.notes || '',
        user_id: params.user_id || '',
        user_name: params.user_name || 'Admin',
        created_at: now
      })
    );
  });

  return { newQuantity };
}

export async function getFirestorePurchaseOrders(): Promise<PurchaseOrder[]> {
  try {
    const snap = await getDocs(query(collection(db, 'purchase_orders'), limit(150)));
    return snap.docs
      .map((d) => ({ ...(d.data() as PurchaseOrder), id: d.id }))
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'purchase_orders');
    return [];
  }
}

export async function createPurchaseOrderInFirestore(params: {
  supplier_id: string;
  supplier_name?: string;
  items: Array<{ product_id: string; product_name?: string; quantity: number; unit_cost: number }>;
  notes?: string;
  created_by: string;
}): Promise<PurchaseOrder> {
  const now = new Date().toISOString();
  const id = `po-${Date.now()}`;
  const poNumber = `PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const items: PurchaseOrderItem[] = params.items.map((it, idx) => ({
    id: `poi-${Date.now()}-${idx}`,
    purchase_order_id: id,
    product_id: it.product_id,
    product_name: it.product_name || '',
    quantity: Math.max(1, Math.round(it.quantity)),
    unit_cost: Math.max(0, Math.round(it.unit_cost)),
    total_cost: Math.max(1, Math.round(it.quantity)) * Math.max(0, Math.round(it.unit_cost)),
    quantity_received: 0
  }));
  const totalAmount = items.reduce((s, i) => s + i.total_cost, 0);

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
    created_by: params.created_by,
    created_at: now,
    items
  };
  await setDoc(doc(db, 'purchase_orders', id), stripUndefined(po));
  return po;
}

export async function receivePurchaseOrderInFirestore(poId: string, receivedBy?: string): Promise<void> {
  const now = new Date().toISOString();
  await runTransaction(db, async (tx) => {
    const poRef = doc(db, 'purchase_orders', poId);
    const poSnap = await tx.get(poRef);
    if (!poSnap.exists()) throw new Error('Purchase order not found');
    const po = poSnap.data() as PurchaseOrder;
    if (po.status === 'received') throw new Error('Purchase order already received');

    for (const item of po.items || []) {
      const prodRef = doc(db, 'products', item.product_id);
      const prodSnap = await tx.get(prodRef);
      if (prodSnap.exists()) {
        const prev = Number(prodSnap.data().stock_quantity) || 0;
        const next = prev + Number(item.quantity || 0);
        tx.update(prodRef, {
          stock_quantity: next,
          purchase_cost: Number(item.unit_cost) || Number(prodSnap.data().purchase_cost) || 0,
          updated_at: now
        });
        const movId = `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        tx.set(doc(db, 'inventory_movements', movId), {
          id: movId,
          product_id: item.product_id,
          product_name: item.product_name || '',
          movement_type: 'purchase_received',
          quantity_delta: Number(item.quantity || 0),
          previous_quantity: prev,
          new_quantity: next,
          unit_cost: Number(item.unit_cost) || 0,
          reference_id: po.po_number,
          reason: `Received PO ${po.po_number}`,
          user_name: receivedBy || 'Admin',
          created_at: now
        });
      }
    }

    if (po.supplier_id) {
      const supRef = doc(db, 'suppliers', po.supplier_id);
      const supSnap = await tx.get(supRef);
      if (supSnap.exists()) {
        const owed = Number(supSnap.data().balance_owed) || 0;
        tx.update(supRef, { balance_owed: owed + (Number(po.total_amount) || 0), updated_at: now });
      }
    }

    tx.update(poRef, { status: 'received', received_at: now, updated_at: now });
  });
}

// ============================================================
// PROMOTIONS, INQUIRIES, USERS/ROLES
// ============================================================
export async function getFirestorePromotions(): Promise<Promotion[]> {
  try {
    const snap = await getDocs(query(collection(db, 'promotions'), limit(50)));
    return snap.docs.map((d) => ({ ...(d.data() as Promotion), id: d.id }));
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'promotions');
    return [];
  }
}

export async function savePromotionToFirestore(promo: Promotion): Promise<void> {
  const id = promo.id || `promo-${Date.now()}`;
  let bannerImage = promo.banner_image || '';
  if (bannerImage.startsWith('data:image/')) {
    bannerImage = await uploadDataUrlIfNeeded(bannerImage, 'banners', id);
  }
  await setDoc(doc(db, 'promotions', id), stripUndefined({ ...promo, id, banner_image: bannerImage }), { merge: true });
}

export async function saveInquiryToFirestore(inquiry: {
  id?: string;
  name: string;
  email: string;
  phone?: string | null;
  subject: string;
  message: string;
  created_at?: string;
}): Promise<Inquiry> {
  const id = inquiry.id || `inq-${Date.now()}`;
  const full: Inquiry = {
    id,
    name: inquiry.name,
    email: inquiry.email,
    phone: inquiry.phone || undefined,
    subject: inquiry.subject,
    message: inquiry.message,
    status: 'new',
    created_at: inquiry.created_at || new Date().toISOString()
  };
  await setDoc(doc(db, 'inquiries', id), stripUndefined(full));
  return full;
}

export async function getFirestoreInquiries(): Promise<Inquiry[]> {
  try {
    const snap = await getDocs(query(collection(db, 'inquiries'), limit(200)));
    return snap.docs
      .map((d) => ({ ...(d.data() as Inquiry), id: d.id }))
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'inquiries');
    return [];
  }
}

export async function updateInquiryStatusInFirestore(inquiryId: string, status: string): Promise<void> {
  await updateDoc(doc(db, 'inquiries', inquiryId), { status, updated_at: new Date().toISOString() });
}

export async function getFirestoreUsers(): Promise<User[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    return snap.docs.map((d) => ({ ...(d.data() as User), id: d.id }));
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'users');
    return [];
  }
}

export async function updateUserRoleInFirestore(userId: string, role: Role): Promise<void> {
  await updateDoc(doc(db, 'users', userId), { role, updated_at: new Date().toISOString() });
}

// ============================================================
// STOREFRONT SETTINGS (Realtime onSnapshot)
// ============================================================
export async function saveSettingsToFirestore(settingsData: BusinessSettings): Promise<void> {
  const patch: Record<string, any> = { ...settingsData, updated_at: new Date().toISOString() };
  if (typeof patch.logo_url === 'string' && patch.logo_url.startsWith('data:image/')) {
    patch.logo_url = await uploadDataUrlIfNeeded(patch.logo_url, 'logos', 'atlas-logo');
  }
  if (typeof patch.showroom_image_url === 'string' && patch.showroom_image_url.startsWith('data:image/')) {
    patch.showroom_image_url = await uploadDataUrlIfNeeded(patch.showroom_image_url, 'banners', 'atlas-showroom');
  }
  try {
    await setDoc(doc(db, 'settings', 'storefront'), stripUndefined(patch), { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/storefront');
  }
}

export async function getFirestoreSettings(): Promise<BusinessSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'storefront'));
    return snap.exists() ? (snap.data() as BusinessSettings) : null;
  } catch (error) {
    logFirestoreWarning(error, OperationType.GET, 'settings/storefront');
    return null;
  }
}

export function subscribeToFirestoreSettings(onUpdate: (settings: BusinessSettings) => void): () => void {
  return onSnapshot(
    doc(db, 'settings', 'storefront'),
    (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data() as BusinessSettings);
      }
    },
    (error) => logFirestoreWarning(error, OperationType.GET, 'settings/storefront')
  );
}

// ============================================================
// AUDIT LOGS
// ============================================================
export async function saveAuditLogToFirestore(log: AuditLog): Promise<void> {
  const id = log.id || `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(
      doc(db, 'audit_logs', id),
      stripUndefined({
        ...log,
        id,
        created_at: log.created_at || new Date().toISOString()
      })
    );
  } catch (error) {
    logFirestoreWarning(error, OperationType.CREATE, `audit_logs/${id}`);
  }
}

export async function getFirestoreAuditLogs(maxLimit = 200): Promise<AuditLog[]> {
  try {
    const snap = await getDocs(query(collection(db, 'audit_logs'), limit(maxLimit)));
    return snap.docs
      .map((d) => ({ ...(d.data() as AuditLog), id: d.id }))
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  } catch (error) {
    logFirestoreWarning(error, OperationType.LIST, 'audit_logs');
    return [];
  }
}

// ============================================================
// EXPORT HELPER
// ============================================================
export async function buildInventoryCsvFromFirestore(): Promise<string> {
  const products = await getFirestoreProducts({ activeOnly: false, maxLimit: 1000 });
  const header = 'SKU,Name,Brand,Category,Purchase Cost (RWF),Selling Price (RWF),Stock,Min Stock,Inventory Value (RWF),Weight (kg),Delivery Category\n';
  const rows = products.map((p) => {
    const val = (Number(p.stock_quantity) || 0) * (Number(p.purchase_cost) || 0);
    return `"${(p.sku || '').replace(/"/g, '""')}","${(p.name || '').replace(/"/g, '""')}","${(p.brand || '').replace(/"/g, '""')}","${(p.category_name || p.category_id || '').replace(/"/g, '""')}",${p.purchase_cost},${p.selling_price},${p.stock_quantity},${p.min_stock_level},${val},${p.weight_kg ?? 1},"${p.delivery_category || 'auto'}"`;
  });
  return header + rows.join('\n');
}
