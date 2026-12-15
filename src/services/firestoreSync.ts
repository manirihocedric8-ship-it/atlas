import { 
  collection, 
  doc, 
  getDoc,
  getDocs, 
  setDoc, 
  updateDoc, 
  deleteDoc,
  onSnapshot, 
  query, 
  orderBy, 
  limit,
  where
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import { Product, Category, WholesaleStore, CartNotification, Order, OrderNotification, BusinessSettings, AuditLog } from '../types/index.ts';

const PRODUCTS_COLLECTION = 'products';
const CATEGORIES_COLLECTION = 'categories';
const STORES_COLLECTION = 'wholesale_stores';
const NOTIFICATIONS_COLLECTION = 'cart_notifications';
const ORDER_NOTIFICATIONS_COLLECTION = 'order_notifications';
const ORDERS_COLLECTION = 'orders';
const SETTINGS_COLLECTION = 'settings';
const AUDIT_LOGS_COLLECTION = 'audit_logs';

/**
 * Fetch products directly from Firestore
 */
export async function getFirestoreProducts(): Promise<Product[]> {
  try {
    const snap = await getDocs(collection(db, PRODUCTS_COLLECTION));
    const items: Product[] = [];
    snap.forEach((d) => {
      items.push({ id: d.id, ...d.data() } as Product);
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, PRODUCTS_COLLECTION);
    return [];
  }
}

/**
 * Save or update a product in Firestore
 */
export async function saveProductToFirestore(product: Product): Promise<void> {
  try {
    const docRef = doc(db, PRODUCTS_COLLECTION, product.id);
    await setDoc(docRef, {
      ...product,
      updated_at: new Date().toISOString()
    }, { merge: true });
    console.log(`Product ${product.name} saved to Firebase Firestore.`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${PRODUCTS_COLLECTION}/${product.id}`);
  }
}

/**
 * Auto-seeding disabled: store starts with clean empty inventory for real admin uploads.
 */
export async function seedProductsToFirestoreIfEmpty(_catalog: Product[]): Promise<void> {
  return;
}

/**
 * Save wholesale partner store to Firestore
 */
export async function saveWholesaleStoreToFirestore(store: WholesaleStore): Promise<void> {
  try {
    const docRef = doc(db, STORES_COLLECTION, store.id);
    await setDoc(docRef, {
      ...store,
      created_at: store.created_at || new Date().toISOString()
    }, { merge: true });
    console.log(`Wholesale store ${store.store_name} saved to Firebase Firestore.`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${STORES_COLLECTION}/${store.id}`);
  }
}

/**
 * Fetch wholesale stores from Firestore
 */
export async function getFirestoreWholesaleStores(): Promise<WholesaleStore[]> {
  try {
    const snap = await getDocs(collection(db, STORES_COLLECTION));
    const list: WholesaleStore[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as WholesaleStore);
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, STORES_COLLECTION);
    return [];
  }
}

/**
 * Save real-time cart notification to Firestore when customer adds to cart
 */
export async function saveCartNotificationToFirestore(notif: CartNotification): Promise<void> {
  try {
    const docRef = doc(db, NOTIFICATIONS_COLLECTION, notif.id);
    await setDoc(docRef, {
      ...notif,
      created_at: notif.created_at || new Date().toISOString()
    }, { merge: true });
    console.log('Cart notification dispatched to Firebase Firestore.');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${NOTIFICATIONS_COLLECTION}/${notif.id}`);
  }
}

/**
 * Listen in real-time to cart notifications from Firestore
 */
export function subscribeToFirestoreCartNotifications(
  onUpdate: (notifications: CartNotification[]) => void
): () => void {
  try {
    const q = query(
      collection(db, NOTIFICATIONS_COLLECTION),
      orderBy('created_at', 'desc'),
      limit(25)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: CartNotification[] = [];
      snapshot.forEach((d) => {
        items.push({ id: d.id, ...d.data() } as CartNotification);
      });
      onUpdate(items);
    }, (error) => {
      handleFirestoreError(error, OperationType.READ, NOTIFICATIONS_COLLECTION);
    });
    return unsubscribe;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, NOTIFICATIONS_COLLECTION);
    return () => {};
  }
}

/**
 * Mark notification read in Firestore
 */
export async function markCartNotificationReadInFirestore(id: string): Promise<void> {
  try {
    const docRef = doc(db, NOTIFICATIONS_COLLECTION, id);
    await updateDoc(docRef, { is_read: 1 });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${NOTIFICATIONS_COLLECTION}/${id}`);
  }
}

/**
 * Save completed Order to Firestore
 */
export async function saveOrderToFirestore(order: Order): Promise<void> {
  try {
    const docRef = doc(db, ORDERS_COLLECTION, order.id);
    await setDoc(docRef, {
      ...order,
      created_at: order.created_at || new Date().toISOString()
    }, { merge: true });
    console.log(`Order ${order.order_number} saved to Firebase Firestore.`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${ORDERS_COLLECTION}/${order.id}`);
  }
}

export async function saveOrderNotificationToFirestore(notif: OrderNotification): Promise<void> {
  try {
    const docRef = doc(db, ORDER_NOTIFICATIONS_COLLECTION, notif.id);
    await setDoc(docRef, {
      ...notif,
      created_at: notif.created_at || new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${ORDER_NOTIFICATIONS_COLLECTION}/${notif.id}`);
  }
}

export function subscribeToFirestoreOrderNotifications(
  onUpdate: (notifications: OrderNotification[]) => void
): () => void {
  try {
    const q = query(
      collection(db, ORDER_NOTIFICATIONS_COLLECTION),
      orderBy('created_at', 'desc'),
      limit(30)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: OrderNotification[] = [];
      snapshot.forEach((d) => {
        items.push({ id: d.id, ...d.data() } as OrderNotification);
      });
      onUpdate(items);
    }, (error) => {
      handleFirestoreError(error, OperationType.READ, ORDER_NOTIFICATIONS_COLLECTION);
    });
    return unsubscribe;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, ORDER_NOTIFICATIONS_COLLECTION);
    return () => {};
  }
}

export async function markOrderNotificationReadInFirestore(id: string): Promise<void> {
  try {
    const docRef = doc(db, ORDER_NOTIFICATIONS_COLLECTION, id);
    await updateDoc(docRef, { is_read: 1 });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${ORDER_NOTIFICATIONS_COLLECTION}/${id}`);
  }
}

/**
 * Save customer inquiry to Firestore
 */
export async function saveInquiryToFirestore(inquiry: {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  subject: string;
  message: string;
  created_at?: string;
}): Promise<void> {
  try {
    const docRef = doc(db, 'inquiries', inquiry.id);
    await setDoc(docRef, {
      ...inquiry,
      created_at: inquiry.created_at || new Date().toISOString()
    }, { merge: true });
    console.log(`Inquiry from ${inquiry.name} saved to Firebase Firestore.`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `inquiries/${inquiry.id}`);
  }
}

/**
 * Fetch categories from Firestore
 */
export async function getFirestoreCategories(): Promise<Category[]> {
  try {
    const snap = await getDocs(collection(db, CATEGORIES_COLLECTION));
    const items: Category[] = [];
    snap.forEach((d) => {
      items.push({ id: d.id, ...d.data() } as Category);
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, CATEGORIES_COLLECTION);
    return [];
  }
}

/**
 * Save or update a category in Firestore
 */
export async function saveCategoryToFirestore(category: Category): Promise<void> {
  try {
    const docRef = doc(db, CATEGORIES_COLLECTION, category.id);
    const payload: Record<string, any> = {
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description || '',
      created_at: category.created_at || new Date().toISOString()
    };
    if (category.parent_id) {
      payload.parent_id = category.parent_id;
    }
    await setDoc(docRef, payload, { merge: true });
    console.log(`Category ${category.name} saved to Firebase Firestore.`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${CATEGORIES_COLLECTION}/${category.id}`);
  }
}

/**
 * Delete a category from Firestore
 */
export async function deleteCategoryFromFirestore(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, CATEGORIES_COLLECTION, categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${CATEGORIES_COLLECTION}/${categoryId}`);
  }
}

/**
 * Seed initial categories to Firestore if empty
 */
export async function seedCategoriesToFirestoreIfEmpty(categories: Category[]): Promise<void> {
  try {
    const existing = await getFirestoreCategories();
    if (existing.length === 0 && categories.length > 0) {
      for (const cat of categories) {
        await saveCategoryToFirestore(cat);
      }
    }
  } catch (err) {
    console.warn('Firestore category seeding notice:', err);
  }
}

/**
 * Delete product from Firestore
 */
export async function deleteProductFromFirestore(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, PRODUCTS_COLLECTION, productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${PRODUCTS_COLLECTION}/${productId}`);
  }
}

/**
 * Update order status in Firestore
 */
export async function updateOrderStatusInFirestore(
  orderId: string,
  updates: { order_status?: string; payment_status?: string; tracking_stage?: string; tracking_notes?: string }
): Promise<void> {
  try {
    const docRef = doc(db, ORDERS_COLLECTION, orderId);
    await setDoc(docRef, { ...updates, updated_at: new Date().toISOString() }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${ORDERS_COLLECTION}/${orderId}`);
  }
}

/**
 * Save Storefront & Business Settings to Firestore
 */
export async function saveSettingsToFirestore(settingsData: BusinessSettings): Promise<void> {
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, 'storefront');
    await setDoc(docRef, {
      ...settingsData,
      updated_at: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SETTINGS_COLLECTION}/storefront`);
  }
}

/**
 * Load Storefront & Business Settings from Firestore
 */
export async function getFirestoreSettings(): Promise<BusinessSettings | null> {
  try {
    const snap = await getDoc(doc(db, SETTINGS_COLLECTION, 'storefront'));
    if (snap.exists()) {
      return snap.data() as BusinessSettings;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, `${SETTINGS_COLLECTION}/storefront`);
    return null;
  }
}

/**
 * Save Audit Log Entry to Firestore
 */
export async function saveAuditLogToFirestore(log: AuditLog): Promise<void> {
  try {
    const docRef = doc(db, AUDIT_LOGS_COLLECTION, log.id);
    await setDoc(docRef, {
      ...log,
      created_at: log.created_at || new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${AUDIT_LOGS_COLLECTION}/${log.id}`);
  }
}

/**
 * Fetch orders directly from Firestore
 */
export async function getFirestoreOrders(): Promise<Order[]> {
  try {
    const q = query(collection(db, ORDERS_COLLECTION), orderBy('created_at', 'desc'), limit(150));
    const snap = await getDocs(q);
    const list: Order[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as Order);
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, ORDERS_COLLECTION);
    return [];
  }
}

/**
 * Fetch single order from Firestore by ID
 */
export async function getFirestoreOrderById(orderId: string): Promise<Order | null> {
  try {
    const snap = await getDoc(doc(db, ORDERS_COLLECTION, orderId));
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() } as Order;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, `${ORDERS_COLLECTION}/${orderId}`);
    return null;
  }
}

export async function getFirestoreOrderByNumber(orderNumber: string): Promise<Order | null> {
  try {
    const q = query(
      collection(db, ORDERS_COLLECTION),
      where('order_number', '==', orderNumber.trim().toUpperCase()),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      return { id: d.id, ...d.data() } as Order;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, ORDERS_COLLECTION);
    return null;
  }
}

/**
 * Fetch customer inquiries directly from Firestore
 */
export async function getFirestoreInquiries(): Promise<any[]> {
  try {
    const q = query(collection(db, 'inquiries'), orderBy('created_at', 'desc'), limit(100));
    const snap = await getDocs(q);
    const list: any[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() });
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, 'inquiries');
    return [];
  }
}

/**
 * Update inquiry status in Firestore
 */
export async function updateInquiryStatusInFirestore(inquiryId: string, status: string): Promise<void> {
  try {
    await setDoc(doc(db, 'inquiries', inquiryId), { status }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `inquiries/${inquiryId}`);
  }
}

/**
 * Fetch audit logs directly from Firestore
 */
export async function getFirestoreAuditLogs(): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, AUDIT_LOGS_COLLECTION), orderBy('created_at', 'desc'), limit(200));
    const snap = await getDocs(q);
    const list: AuditLog[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as AuditLog);
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, AUDIT_LOGS_COLLECTION);
    return [];
  }
}

/**
 * Fetch recent cart notifications from Firestore
 */
export async function getFirestoreCartNotifications(): Promise<CartNotification[]> {
  try {
    const q = query(collection(db, NOTIFICATIONS_COLLECTION), orderBy('created_at', 'desc'), limit(30));
    const snap = await getDocs(q);
    const list: CartNotification[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as CartNotification);
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, NOTIFICATIONS_COLLECTION);
    return [];
  }
}

/**
 * Fetch recent order notifications from Firestore
 */
export async function getFirestoreOrderNotifications(): Promise<OrderNotification[]> {
  try {
    const q = query(collection(db, ORDER_NOTIFICATIONS_COLLECTION), orderBy('created_at', 'desc'), limit(30));
    const snap = await getDocs(q);
    const list: OrderNotification[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as OrderNotification);
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, ORDER_NOTIFICATIONS_COLLECTION);
    return [];
  }
}

/**
 * Listen in real-time to all products from Firestore
 */
export function subscribeToFirestoreProducts(
  onUpdate: (products: Product[]) => void
): () => void {
  try {
    const q = query(collection(db, PRODUCTS_COLLECTION), limit(500));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: Product[] = [];
        snapshot.forEach((d) => {
          items.push({ id: d.id, ...d.data() } as Product);
        });
        items.sort(
          (a, b) =>
            new Date(b.created_at || b.updated_at || 0).getTime() -
            new Date(a.created_at || a.updated_at || 0).getTime()
        );
        onUpdate(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.READ, PRODUCTS_COLLECTION);
      }
    );
    return unsubscribe;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, PRODUCTS_COLLECTION);
    return () => {};
  }
}

/**
 * Listen in real-time to categories (and nested subcategories) from Firestore
 */
export function subscribeToFirestoreCategories(
  onUpdate: (categories: Category[]) => void
): () => void {
  try {
    const unsubscribe = onSnapshot(
      collection(db, CATEGORIES_COLLECTION),
      (snapshot) => {
        const items: Category[] = [];
        snapshot.forEach((d) => {
          items.push({ id: d.id, ...d.data() } as Category);
        });
        onUpdate(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.READ, CATEGORIES_COLLECTION);
      }
    );
    return unsubscribe;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, CATEGORIES_COLLECTION);
    return () => {};
  }
}

/**
 * Listen in real-time to storefront & business settings from Firestore
 */
export function subscribeToFirestoreSettings(
  onUpdate: (settings: BusinessSettings) => void
): () => void {
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, 'storefront');
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          onUpdate(snap.data() as BusinessSettings);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.READ, `${SETTINGS_COLLECTION}/storefront`);
      }
    );
    return unsubscribe;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, `${SETTINGS_COLLECTION}/storefront`);
    return () => {};
  }
}

/**
 * Listen in real-time to orders from Firestore
 */
export function subscribeToFirestoreOrders(
  onUpdate: (orders: Order[]) => void
): () => void {
  try {
    const q = query(
      collection(db, ORDERS_COLLECTION),
      orderBy('created_at', 'desc'),
      limit(150)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: Order[] = [];
        snapshot.forEach((d) => {
          items.push({ id: d.id, ...d.data() } as Order);
        });
        onUpdate(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.READ, ORDERS_COLLECTION);
      }
    );
    return unsubscribe;
  } catch (error) {
    handleFirestoreError(error, OperationType.READ, ORDERS_COLLECTION);
    return () => {};
  }
}
