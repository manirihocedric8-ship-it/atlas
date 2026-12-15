import {
  Product,
  Category,
  WholesaleStore,
  CartNotification,
  Order,
  OrderNotification,
  BusinessSettings,
  AuditLog
} from '../types/index.ts';

// Firebase Firestore has been disconnected from this web app.
// Storefront data now persists via Express SQLite + Supabase (with Realtime)
// and lightweight browser localStorage fallbacks for notifications, settings, and logs.

const KEYS = {
  cartNotifs: 'atlas_local_cart_notifications',
  orderNotifs: 'atlas_local_order_notifications',
  settings: 'atlas_storefront_settings',
  auditLogs: 'atlas_local_audit_logs',
  inquiries: 'atlas_local_inquiries',
  stores: 'atlas_local_wholesale_stores'
};

function readList<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeList<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

// Products (handled by Express SQLite + Supabase Realtime)
export async function getFirestoreProducts(): Promise<Product[]> {
  return [];
}

export async function saveProductToFirestore(_product: Product): Promise<void> {}

export async function seedProductsToFirestoreIfEmpty(_catalog: Product[]): Promise<void> {}

export async function deleteProductFromFirestore(_productId: string): Promise<void> {}

export function subscribeToFirestoreProducts(_onUpdate: (products: Product[]) => void): () => void {
  return () => {};
}

// Wholesale Stores (local fallback)
export async function saveWholesaleStoreToFirestore(store: WholesaleStore): Promise<void> {
  const list = readList<WholesaleStore>(KEYS.stores);
  const idx = list.findIndex((s) => s.id === store.id);
  const entry = { ...store, created_at: store.created_at || new Date().toISOString() };
  if (idx >= 0) list[idx] = entry;
  else list.unshift(entry);
  writeList(KEYS.stores, list);
}

export async function getFirestoreWholesaleStores(): Promise<WholesaleStore[]> {
  return readList<WholesaleStore>(KEYS.stores);
}

// Cart Notifications (localStorage fallback)
export async function saveCartNotificationToFirestore(notif: CartNotification): Promise<void> {
  const list = readList<CartNotification>(KEYS.cartNotifs);
  const entry = { ...notif, created_at: notif.created_at || new Date().toISOString() };
  const next = [entry, ...list.filter((n) => n.id !== notif.id)].slice(0, 30);
  writeList(KEYS.cartNotifs, next);
}

export function subscribeToFirestoreCartNotifications(
  onUpdate: (notifications: CartNotification[]) => void
): () => void {
  const emit = () => onUpdate(readList<CartNotification>(KEYS.cartNotifs));
  emit();
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEYS.cartNotifs) emit();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

export async function markCartNotificationReadInFirestore(id: string): Promise<void> {
  const next = readList<CartNotification>(KEYS.cartNotifs).map((n) =>
    n.id === id ? { ...n, is_read: 1 } : n
  );
  writeList(KEYS.cartNotifs, next);
}

export async function getFirestoreCartNotifications(): Promise<CartNotification[]> {
  return readList<CartNotification>(KEYS.cartNotifs);
}

// Orders (handled by Express SQLite + Supabase Realtime)
export async function saveOrderToFirestore(_order: Order): Promise<void> {}

export async function updateOrderStatusInFirestore(
  _orderId: string,
  _updates: { order_status?: string; payment_status?: string; tracking_stage?: string; tracking_notes?: string }
): Promise<void> {}

export async function getFirestoreOrders(): Promise<Order[]> {
  return [];
}

export async function getFirestoreOrderById(_orderId: string): Promise<Order | null> {
  return null;
}

export async function getFirestoreOrderByNumber(_orderNumber: string): Promise<Order | null> {
  return null;
}

export function subscribeToFirestoreOrders(_onUpdate: (orders: Order[]) => void): () => void {
  return () => {};
}

// Order Notifications (localStorage fallback)
export async function saveOrderNotificationToFirestore(notif: OrderNotification): Promise<void> {
  const list = readList<OrderNotification>(KEYS.orderNotifs);
  const entry = { ...notif, created_at: notif.created_at || new Date().toISOString() };
  const next = [entry, ...list.filter((n) => n.id !== notif.id)].slice(0, 30);
  writeList(KEYS.orderNotifs, next);
}

export function subscribeToFirestoreOrderNotifications(
  onUpdate: (notifications: OrderNotification[]) => void
): () => void {
  const emit = () => onUpdate(readList<OrderNotification>(KEYS.orderNotifs));
  emit();
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEYS.orderNotifs) emit();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

export async function markOrderNotificationReadInFirestore(id: string): Promise<void> {
  const next = readList<OrderNotification>(KEYS.orderNotifs).map((n) =>
    n.id === id ? { ...n, is_read: 1 } : n
  );
  writeList(KEYS.orderNotifs, next);
}

export async function getFirestoreOrderNotifications(): Promise<OrderNotification[]> {
  return readList<OrderNotification>(KEYS.orderNotifs);
}

// Inquiries (localStorage fallback)
export async function saveInquiryToFirestore(inquiry: {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  subject: string;
  message: string;
  created_at?: string;
}): Promise<void> {
  const list = readList<any>(KEYS.inquiries);
  const entry = { ...inquiry, status: 'new', created_at: inquiry.created_at || new Date().toISOString() };
  writeList(KEYS.inquiries, [entry, ...list.filter((i) => i.id !== inquiry.id)].slice(0, 100));
}

export async function getFirestoreInquiries(): Promise<any[]> {
  return readList<any>(KEYS.inquiries);
}

export async function updateInquiryStatusInFirestore(inquiryId: string, status: string): Promise<void> {
  const next = readList<any>(KEYS.inquiries).map((i) =>
    i.id === inquiryId ? { ...i, status } : i
  );
  writeList(KEYS.inquiries, next);
}

// Categories (handled by Express SQLite + Supabase Realtime)
export async function getFirestoreCategories(): Promise<Category[]> {
  return [];
}

export async function saveCategoryToFirestore(_category: Category): Promise<void> {}

export async function deleteCategoryFromFirestore(_categoryId: string): Promise<void> {}

export async function seedCategoriesToFirestoreIfEmpty(_categories: Category[]): Promise<void> {}

export function subscribeToFirestoreCategories(_onUpdate: (categories: Category[]) => void): () => void {
  return () => {};
}

// Storefront Settings (localStorage fallback)
export async function saveSettingsToFirestore(settingsData: BusinessSettings): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const prev = await getFirestoreSettings();
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({ ...(prev || {}), ...settingsData, updated_at: new Date().toISOString() })
    );
  } catch {
    // Ignore storage error
  }
}

export async function getFirestoreSettings(): Promise<BusinessSettings | null> {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(KEYS.settings);
    return raw ? (JSON.parse(raw) as BusinessSettings) : null;
  } catch {
    return null;
  }
}

export function subscribeToFirestoreSettings(
  onUpdate: (settings: BusinessSettings) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEYS.settings && e.newValue) {
      try {
        onUpdate(JSON.parse(e.newValue) as BusinessSettings);
      } catch {
        // Ignore parse error
      }
    }
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

// Audit Logs (localStorage fallback)
export async function saveAuditLogToFirestore(log: AuditLog): Promise<void> {
  const list = readList<AuditLog>(KEYS.auditLogs);
  const entry = { ...log, created_at: log.created_at || new Date().toISOString() };
  writeList(KEYS.auditLogs, [entry, ...list.filter((l) => l.id !== log.id)].slice(0, 200));
}

export async function getFirestoreAuditLogs(): Promise<AuditLog[]> {
  return readList<AuditLog>(KEYS.auditLogs);
}
