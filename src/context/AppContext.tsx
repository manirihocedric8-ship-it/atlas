import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { Product, Category, CartItem, User, Order, BusinessSettings, Promotion, Role, WholesaleStore, CartNotification } from '../types/index.ts';
import { Language, translations } from '../utils/formatters.ts';
import { initialProducts, initialCategories, initialSettings } from '../data/initialCatalog.ts';
import { 
  seedProductsToFirestoreIfEmpty, 
  saveCartNotificationToFirestore, 
  subscribeToFirestoreCartNotifications, 
  markCartNotificationReadInFirestore,
  saveWholesaleStoreToFirestore
} from '../services/firestoreSync.ts';
import { trackPageView, playCartAlertChime } from '../services/visitorTracking.ts';

interface AppContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: typeof translations['en'];
  products: Product[];
  categories: Category[];
  wholesaleStores: WholesaleStore[];
  promotions: Promotion[];
  settings: BusinessSettings;
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartTotal: number;
  currentUser: User | null;
  authToken: string | null;
  loginStaff: (user: User, token: string) => void;
  logoutStaff: () => void;
  switchStaffRole: (role: Role) => Promise<void>;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isStaffModalOpen: boolean;
  setIsStaffModalOpen: (open: boolean) => void;
  viewingProduct: Product | null;
  setViewingProduct: (product: Product | null) => void;
  completedOrder: Order | null;
  setCompletedOrder: (order: Order | null) => void;
  refreshData: () => Promise<void>;
  isLoading: boolean;
  cartNotifications: CartNotification[];
  unreadCartNotifCount: number;
  markNotificationsRead: () => Promise<void>;
  isWholesaleModalOpen: boolean;
  setIsWholesaleModalOpen: (open: boolean) => void;
  isAddProductModalOpen: boolean;
  setIsAddProductModalOpen: (open: boolean) => void;
  addWholesaleStore: (storeData: Partial<WholesaleStore>) => Promise<boolean>;
  isFirebaseConnected: boolean;
  latestCartAlert: { product: Product; quantity: number } | null;
  setLatestCartAlert: (alert: { product: Product; quantity: number } | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<Language>('en');
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [settings, setSettings] = useState<BusinessSettings>(initialSettings);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('atlas_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem('atlas_staff_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [authToken, setAuthToken] = useState<string | null>(() => {
    return localStorage.getItem('atlas_staff_token') || null;
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [wholesaleStores, setWholesaleStores] = useState<WholesaleStore[]>([]);
  const [cartNotifications, setCartNotifications] = useState<CartNotification[]>([]);
  const [unreadCartNotifCount, setUnreadCartNotifCount] = useState(0);
  const [isWholesaleModalOpen, setIsWholesaleModalOpen] = useState(false);
  const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);
  const [latestCartAlert, setLatestCartAlert] = useState<{ product: Product; quantity: number } | null>(null);

  // Automatically track page visit on website open
  useEffect(() => {
    trackPageView();
  }, []);

  // Sync cart to local storage
  useEffect(() => {
    try {
      localStorage.setItem('atlas_cart', JSON.stringify(cart));
    } catch (e) {
      console.error(e);
    }
  }, [cart]);

  // Fetch initial data
  const refreshData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [prodRes, catRes, promoRes, setRes, storeRes] = await Promise.all([
        fetch('/api/products?activeOnly=true'),
        fetch('/api/categories'),
        fetch('/api/marketing/promotions'),
        fetch('/api/settings'),
        fetch('/api/wholesale/stores')
      ]);

      if (prodRes.ok) {
        const loadedProducts = await prodRes.json();
        setProducts(loadedProducts);
        // Sync catalog to Firebase Firestore
        seedProductsToFirestoreIfEmpty(loadedProducts || initialProducts);
      }
      if (catRes.ok) setCategories(await catRes.json());
      if (promoRes.ok) setPromotions(await promoRes.json());
      if (setRes.ok) setSettings(await setRes.json());
      if (storeRes.ok) setWholesaleStores(await storeRes.json());
    } catch (err) {
      console.error('Failed to load initial store data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Real-time Firestore cart notification listener
  useEffect(() => {
    let prevCount = 0;
    const unsubscribe = subscribeToFirestoreCartNotifications((firestoreNotifs) => {
      if (firestoreNotifs && firestoreNotifs.length > 0) {
        setCartNotifications(firestoreNotifs);
        const unreadCount = firestoreNotifs.filter(n => !n.is_read).length;
        setUnreadCartNotifCount(unreadCount);

        // Sound alert chime if new cart notification arrives
        if (unreadCount > prevCount && prevCount > 0) {
          playCartAlertChime();
        }
        prevCount = unreadCount;
      }
    });
    return () => unsubscribe();
  }, []);

  // Poll backend for cart notifications as redundancy
  const fetchCartNotifications = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      headers['x-staff-role'] = currentUser?.role || 'admin';

      const res = await fetch('/api/notifications/cart', { headers });
      if (res.ok) {
        const data = await res.json();
        if (data.notifications && data.notifications.length > 0) {
          setCartNotifications(data.notifications);
          setUnreadCartNotifCount(data.unread_count || 0);
        }
      }
    } catch (_err) {
      // Ignore polling errors
    }
  }, [authToken, currentUser]);

  useEffect(() => {
    fetchCartNotifications();
    const timer = setInterval(fetchCartNotifications, 8000);
    return () => clearInterval(timer);
  }, [fetchCartNotifications]);

  const markNotificationsRead = async () => {
    try {
      // Mark in Firestore
      for (const n of cartNotifications) {
        if (!n.is_read) {
          markCartNotificationReadInFirestore(n.id).catch(() => {});
        }
      }

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      headers['x-staff-role'] = currentUser?.role || 'admin';

      await fetch('/api/notifications/cart/mark-read', {
        method: 'POST',
        headers
      });
      setUnreadCartNotifCount(0);
      setCartNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    } catch (err) {
      console.error('Failed to mark notifications read:', err);
    }
  };

  const addWholesaleStore = async (storeData: Partial<WholesaleStore>): Promise<boolean> => {
    try {
      const res = await fetch('/api/wholesale/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(storeData)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.store) {
          // Persist to Firestore
          saveWholesaleStoreToFirestore(data.store).catch(() => {});
        }
        await refreshData();
        return true;
      }
      return false;
    } catch (e) {
      console.error('Failed to register wholesale store:', e);
      return false;
    }
  };

  const addToCart = (product: Product, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock_quantity, existing.quantity + quantity);
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: nextQty } : item
        );
      } else {
        const initialQty = Math.min(product.stock_quantity, quantity);
        if (initialQty <= 0) return prev;
        return [...prev, { product, quantity: initialQty }];
      }
    });

    // Notify Admin in real-time in both Backend & Firebase Firestore!
    const notifItem: CartNotification = {
      id: `cart-notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      product_id: product.id,
      product_name: product.name,
      product_sku: product.sku,
      product_price: product.selling_price,
      quantity,
      customer_session: `Shopper from Kigali (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
      customer_name: 'Online Shopper',
      customer_phone: 'Kigali Web Visitor',
      items_summary: `${quantity}x ${product.name} (${(product.selling_price * quantity).toLocaleString()} RWF)`,
      item_count: quantity,
      total_amount: product.selling_price * quantity,
      is_read: 0,
      created_at: new Date().toISOString()
    };

    // Play Web Audio chime & set live floating toast notification
    playCartAlertChime();
    setLatestCartAlert({ product, quantity });

    // Save to Firestore
    saveCartNotificationToFirestore(notifItem).catch((e) => console.warn('Firestore cart notif:', e));

    try {
      fetch('/api/notifications/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: product.id,
          quantity,
          customer_session: notifItem.customer_session
        })
      }).then(() => {
        fetchCartNotifications();
      }).catch((e) => console.error('Cart notification failed:', e));
    } catch (_e) {
      // Non-blocking notification
    }

    setIsCartOpen(true);
  };

  const updateCartQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id === productId) {
          const clamped = Math.min(item.product.stock_quantity, quantity);
          return { ...item, quantity: clamped };
        }
        return item;
      })
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.product.selling_price * item.quantity, 0);

  const loginStaff = (user: User, token: string) => {
    setCurrentUser(user);
    setAuthToken(token);
    localStorage.setItem('atlas_staff_user', JSON.stringify(user));
    localStorage.setItem('atlas_staff_token', token);
  };

  const logoutStaff = () => {
    setCurrentUser(null);
    setAuthToken(null);
    localStorage.removeItem('atlas_staff_user');
    localStorage.removeItem('atlas_staff_token');
  };

  const switchStaffRole = async (role: Role) => {
    try {
      const res = await fetch('/api/auth/switch-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role })
      });
      if (res.ok) {
        const data = await res.json();
        loginStaff(data.user, data.token);
      }
    } catch (e) {
      console.error('Failed to switch staff role:', e);
    }
  };

  const t = translations[language];

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        t,
        products,
        categories,
        wholesaleStores,
        promotions,
        settings,
        cart,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        cartCount,
        cartTotal,
        currentUser,
        authToken,
        loginStaff,
        logoutStaff,
        switchStaffRole,
        isCartOpen,
        setIsCartOpen,
        isStaffModalOpen,
        setIsStaffModalOpen,
        viewingProduct,
        setViewingProduct,
        completedOrder,
        setCompletedOrder,
        refreshData,
        isLoading,
        cartNotifications,
        unreadCartNotifCount,
        markNotificationsRead,
        isWholesaleModalOpen,
        setIsWholesaleModalOpen,
        isAddProductModalOpen,
        setIsAddProductModalOpen,
        addWholesaleStore,
        isFirebaseConnected: true,
        latestCartAlert,
        setLatestCartAlert
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
