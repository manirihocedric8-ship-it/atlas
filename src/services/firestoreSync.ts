import { 
  collection, 
  doc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  limit 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import { Product, WholesaleStore, CartNotification, Order } from '../types/index.ts';

const PRODUCTS_COLLECTION = 'products';
const STORES_COLLECTION = 'wholesale_stores';
const NOTIFICATIONS_COLLECTION = 'cart_notifications';
const ORDERS_COLLECTION = 'orders';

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
 * Seed initial equipment and appliance products to Firestore if empty
 */
export async function seedProductsToFirestoreIfEmpty(catalog: Product[]): Promise<void> {
  try {
    const existing = await getFirestoreProducts();
    if (existing.length === 0 && catalog.length > 0) {
      console.log(`Seeding ${catalog.length} equipment products to Firebase Firestore...`);
      for (const prod of catalog) {
        await saveProductToFirestore(prod);
      }
      console.log('Seeding to Firestore complete.');
    }
  } catch (err) {
    console.warn('Firestore seeding notice:', err);
  }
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

