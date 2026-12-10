import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import {
  Product,
  Category,
  CartItem,
  User,
  Order,
  BusinessSettings,
  Promotion,
  Role,
  WholesaleStore,
  CartNotification,
  AuditLog,
  OrderNotification
} from '../types/index.ts';
import { Language, translations } from '../utils/formatters.ts';
import { initialProducts, initialCategories, initialSettings } from '../data/initialCatalog.ts';
import {
  seedProductsToFirestoreIfEmpty,
  saveProductToFirestore,
  deleteProductFromFirestore,
  saveCartNotificationToFirestore,
  subscribeToFirestoreCartNotifications,
  markCartNotificationReadInFirestore,
  saveOrderNotificationToFirestore,
  subscribeToFirestoreOrderNotifications,
  markOrderNotificationReadInFirestore,
  saveWholesaleStoreToFirestore,
  getFirestoreCategories,
  saveCategoryToFirestore,
  deleteCategoryFromFirestore,
  seedCategoriesToFirestoreIfEmpty,
  updateOrderStatusInFirestore,
  saveSettingsToFirestore,
  getFirestoreSettings,
  saveAuditLogToFirestore
} from '../services/firestoreSync.ts';
import {
  trackPageView,
  playCartAlertChime,
  playOrderAlertChime,
  triggerWebBrowserNotification
} from '../services/visitorTracking.ts';

export type StorePage = 'home' | 'guarantee' | 'feedback' | 'about' | 'contact';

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
  loginWithCredentials: (username: string, password: string) => Promise<{ success: boolean; user?: User; token?: string; error?: string }>;
  loginWithGmail: (email: string, fullName?: string) => Promise<{ success: boolean; user?: User; token?: string; error?: string }>;
  logoutStaff: () => void;
  switchStaffRole: (role: Role) => Promise<{ success: boolean; error?: string }>;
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
  orderNotifications: OrderNotification[];
  unreadOrderNotifCount: number;
  markOrderNotificationsRead: () => Promise<void>;
  latestOrderAlert: OrderNotification | null;
  setLatestOrderAlert: (alert: OrderNotification | null) => void;
  triggerNewOrderAlert: (order: Order, customNotifId?: string) => void;
  requestedAdminTab: string | null;
  setRequestedAdminTab: (tab: string | null) => void;
  isWholesaleModalOpen: boolean;
  setIsWholesaleModalOpen: (open: boolean) => void;
  isAddProductModalOpen: boolean;
  setIsAddProductModalOpen: (open: boolean) => void;
  isAddCategoryModalOpen: boolean;
  setIsAddCategoryModalOpen: (open: boolean) => void;
  uploadImage: (dataUrl: string, folder?: 'products' | 'logos' | 'banners') => Promise<{ success: boolean; url?: string; error?: string }>;
  addCategory: (data: { name: string; description?: string }) => Promise<{ success: boolean; category?: Category; error?: string }>;
  updateCategory: (categoryId: string, data: { name: string; description?: string }) => Promise<{ success: boolean; category?: Category; error?: string }>;
  deleteCategory: (categoryId: string) => Promise<{ success: boolean; error?: string }>;
  updateProduct: (productId: string, data: Partial<Product>) => Promise<{ success: boolean; product?: Product; error?: string }>;
  deleteProduct: (productId: string) => Promise<{ success: boolean; archived?: boolean; deleted?: boolean; error?: string }>;
  updateOrderStatus: (orderId: string, updates: { order_status?: string; payment_status?: string; tracking_stage?: string; tracking_notes?: string }) => Promise<{ success: boolean; error?: string }>;
  saveSettings: (newSettings: BusinessSettings) => Promise<{ success: boolean; error?: string }>;
  addAuditLog: (data: { action: string; entity_type: string; details: string }) => Promise<{ success: boolean; log?: AuditLog; error?: string }>;
  addWholesaleStore: (storeData: Partial<WholesaleStore>) => Promise<boolean>;
  isFirebaseConnected: boolean;
  latestCartAlert: { product: Product; quantity: number } | null;
  setLatestCartAlert: (alert: { product: Product; quantity: number } | null) => void;
  activePage: StorePage;
  navigateToPage: (page: StorePage) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<Language>('en');
  const [activePage, setActivePage] = useState<StorePage>('home');
  const navigateToPage = (page: StorePage) => {
    setActivePage(page);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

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
  // Keep verified server bearer token strictly in memory (not localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [wholesaleStores, setWholesaleStores] = useState<WholesaleStore[]>([]);
  const [cartNotifications, setCartNotifications] = useState<CartNotification[]>([]);
  const [unreadCartNotifCount, setUnreadCartNotifCount] = useState(0);
  const [orderNotifications, setOrderNotifications] = useState<OrderNotification[]>([]);
  const [unreadOrderNotifCount, setUnreadOrderNotifCount] = useState(0);
  const [latestOrderAlert, setLatestOrderAlert] = useState<OrderNotification | null>(null);
  const [requestedAdminTab, setRequestedAdminTab] = useState<string | null>(null);
  const seenOrderNotifIdsRef = React.useRef<Set<string>>(new Set());
  const orderListenerPrimedRef = React.useRef<boolean>(false);
  const [isWholesaleModalOpen, setIsWholesaleModalOpen] = useState(false);
  const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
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

  const loginStaff = useCallback((user: User, token: string) => {
    setCurrentUser(user);
    setAuthToken(token || null);
    try {
      localStorage.setItem('atlas_staff_user', JSON.stringify(user));
    } catch {
      // Ignore storage failure
    }
  }, []);

  const logoutStaff = useCallback(() => {
    setCurrentUser(null);
    setAuthToken(null);
    try {
      localStorage.removeItem('atlas_staff_user');
      localStorage.removeItem('atlas_staff_token');
    } catch {
      // Ignore storage failure
    }
  }, []);

  const loginWithCredentials = useCallback(
    async (
      username: string,
      password: string
    ): Promise<{ success: boolean; user?: User; token?: string; error?: string }> => {
      try {
        const payload = JSON.stringify({ username: username.trim(), password: password.trim() });
        const endpoints = ['/api/auth/login', '/api/auth/admin-login', '/api/admin/login'];
        let res = await fetch(endpoints[0], {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload
        });
        for (let i = 1; i < endpoints.length && res.status === 404; i++) {
          res = await fetch(endpoints[i], {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload
          });
        }
        const rawText = await res.text();
        let data: any = {};
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          data = {};
        }
        if (!res.ok) {
          if (res.status === 404) {
            return {
              success: false,
              error: data.error || 'Login API endpoint was not found (404). Please reload the page or restart/republish the app server.'
            };
          }
          return { success: false, error: data.error || `Authentication failed (${res.status})` };
        }
        loginStaff(data.user, data.token);
        return { success: true, user: data.user, token: data.token };
      } catch (err: any) {
        return { success: false, error: err.message || 'Network error during login' };
      }
    },
    [loginStaff]
  );

  const loginWithGmail = useCallback(
    async (
      _email: string,
      _fullName?: string
    ): Promise<{ success: boolean; user?: User; token?: string; error?: string }> => {
      return { success: false, error: 'Admin login requires username and password.' };
    },
    []
  );

  // Fetch initial data
  const refreshData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [prodRes, catRes, promoRes, setRes, storeRes, fsSettings] = await Promise.all([
        fetch('/api/products?activeOnly=true'),
        fetch('/api/categories'),
        fetch('/api/marketing/promotions'),
        fetch('/api/settings'),
        fetch('/api/wholesale/stores'),
        getFirestoreSettings().catch(() => null)
      ]);

      if (prodRes.ok) {
        const loadedProducts = await prodRes.json();
        setProducts(loadedProducts);
        seedProductsToFirestoreIfEmpty(loadedProducts || initialProducts);
      }
      if (catRes.ok) {
        const loadedCategories: Category[] = await catRes.json();
        setCategories(loadedCategories);
        seedCategoriesToFirestoreIfEmpty(loadedCategories.length > 0 ? loadedCategories : initialCategories);

        getFirestoreCategories()
          .then((fsCats) => {
            if (fsCats.length === 0) return;
            const localIds = new Set(loadedCategories.map((c) => c.id));
            const missing = fsCats.filter((c) => !localIds.has(c.id));
            if (missing.length > 0) {
              const merged = [...loadedCategories, ...missing].sort((a, b) => a.name.localeCompare(b.name));
              setCategories(merged);
            }
          })
          .catch(() => {});
      }
      if (promoRes.ok) setPromotions(await promoRes.json());
      if (setRes.ok) {
        const apiSettings = await setRes.json();
        setSettings({ ...initialSettings, ...(fsSettings || {}), ...apiSettings });
      } else if (fsSettings) {
        setSettings({ ...initialSettings, ...fsSettings });
      }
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
        const unreadCount = firestoreNotifs.filter((n) => !n.is_read).length;
        setUnreadCartNotifCount(unreadCount);

        if (unreadCount > prevCount && prevCount > 0) {
          playCartAlertChime();
        }
        prevCount = unreadCount;
      }
    });
    return () => unsubscribe();
  }, []);

  // Real-time Firestore order notification listener
  useEffect(() => {
    const unsubscribe = subscribeToFirestoreOrderNotifications((fsOrderNotifs) => {
      if (!fsOrderNotifs || fsOrderNotifs.length === 0) return;
      setOrderNotifications((prev) => {
        const map = new Map<string, OrderNotification>();
        for (const item of prev) map.set(item.id, item);
        for (const item of fsOrderNotifs) map.set(item.id, item);
        return Array.from(map.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });

      const unread = fsOrderNotifs.filter((n) => !n.is_read);
      setUnreadOrderNotifCount(unread.length);

      if (!orderListenerPrimedRef.current) {
        fsOrderNotifs.forEach((n) => seenOrderNotifIdsRef.current.add(n.id));
        orderListenerPrimedRef.current = true;
        return;
      }

      const freshUnread = unread.find((n) => !seenOrderNotifIdsRef.current.has(n.id));
      fsOrderNotifs.forEach((n) => seenOrderNotifIdsRef.current.add(n.id));
      if (freshUnread) {
        playOrderAlertChime();
        setLatestOrderAlert(freshUnread);
        triggerWebBrowserNotification(
          `New Order ${freshUnread.order_number} · ${freshUnread.customer_name}`,
          `${freshUnread.product_summary} — ${freshUnread.total_amount.toLocaleString()} RWF`
        );
      }
    });
    return () => unsubscribe();
  }, []);

  // Poll authenticated backend for cart & order notifications when signed in
  const fetchCartNotifications = useCallback(async () => {
    if (!authToken) return;
    try {
      const [cartRes, orderRes] = await Promise.all([
        fetch('/api/notifications/cart', {
          headers: { Authorization: `Bearer ${authToken}` }
        }),
        fetch('/api/notifications/orders', {
          headers: { Authorization: `Bearer ${authToken}` }
        })
      ]);

      if (cartRes.ok) {
        const data = await cartRes.json();
        if (data.notifications && data.notifications.length > 0) {
          setCartNotifications(data.notifications);
          setUnreadCartNotifCount(data.unread_count || 0);
        }
      }

      if (orderRes.ok) {
        const oData = await orderRes.json();
        const serverNotifs: OrderNotification[] = oData.notifications || [];
        if (serverNotifs.length > 0) {
          setOrderNotifications((prev) => {
            const map = new Map<string, OrderNotification>();
            for (const item of prev) map.set(item.id, item);
            for (const item of serverNotifs) map.set(item.id, item);
            return Array.from(map.values()).sort(
              (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            );
          });
          setUnreadOrderNotifCount(oData.unread_count || 0);

          if (!orderListenerPrimedRef.current) {
            serverNotifs.forEach((n) => seenOrderNotifIdsRef.current.add(n.id));
            orderListenerPrimedRef.current = true;
          } else {
            const fresh = serverNotifs.find((n) => !n.is_read && !seenOrderNotifIdsRef.current.has(n.id));
            serverNotifs.forEach((n) => seenOrderNotifIdsRef.current.add(n.id));
            if (fresh) {
              playOrderAlertChime();
              setLatestOrderAlert(fresh);
              triggerWebBrowserNotification(
                `New Order ${fresh.order_number} · ${fresh.customer_name}`,
                `${fresh.product_summary} — ${fresh.total_amount.toLocaleString()} RWF`
              );
            }
          }
        }
      }
    } catch {
      // Ignore polling errors
    }
  }, [authToken]);

  useEffect(() => {
    if (!authToken) return;
    fetchCartNotifications();
    const timer = setInterval(fetchCartNotifications, 6000);
    return () => clearInterval(timer);
  }, [authToken, fetchCartNotifications]);

  const markNotificationsRead = async () => {
    try {
      for (const n of cartNotifications) {
        if (!n.is_read) {
          markCartNotificationReadInFirestore(n.id).catch(() => {});
        }
      }

      if (authToken) {
        await fetch('/api/notifications/cart/mark-read', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          }
        });
      }
      setUnreadCartNotifCount(0);
      setCartNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    } catch (err) {
      console.error('Failed to mark notifications read:', err);
    }
  };

  const markOrderNotificationsRead = async () => {
    try {
      for (const n of orderNotifications) {
        if (!n.is_read) {
          markOrderNotificationReadInFirestore(n.id).catch(() => {});
        }
      }

      if (authToken) {
        await fetch('/api/notifications/orders/mark-read', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          }
        });
      }
      setUnreadOrderNotifCount(0);
      setOrderNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    } catch (err) {
      console.error('Failed to mark order notifications read:', err);
    }
  };

  const triggerNewOrderAlert = (order: Order, customNotifId?: string) => {
    const productSummary =
      order.items && order.items.length > 0
        ? order.items.map((i) => (i.quantity > 1 ? `${i.product_name} (x${i.quantity})` : i.product_name)).join(', ')
        : 'New Store Order';

    const notif: OrderNotification = {
      id: customNotifId || `onotif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      order_id: order.id,
      order_number: order.order_number,
      customer_name: order.customer_name,
      customer_phone: order.customer_phone,
      customer_email: order.customer_email,
      delivery_address: order.delivery_address,
      district: order.district,
      product_summary: productSummary,
      total_amount: order.total_amount,
      payment_method: order.payment_method,
      order_status: order.order_status,
      created_at: order.created_at || new Date().toISOString(),
      is_read: 0
    };

    seenOrderNotifIdsRef.current.add(notif.id);
    setOrderNotifications((prev) => [notif, ...prev.filter((x) => x.id !== notif.id)]);
    setUnreadOrderNotifCount((c) => c + 1);
    setLatestOrderAlert(notif);
    playOrderAlertChime();
    triggerWebBrowserNotification(
      `New Order ${notif.order_number} · ${notif.customer_name}`,
      `${notif.product_summary} — ${notif.total_amount.toLocaleString()} RWF`
    );
    saveOrderNotificationToFirestore(notif).catch(() => {});
    if (authToken) {
      fetchCartNotifications();
    }
  };

  const uploadImage = async (
    dataUrl: string,
    folder: 'products' | 'logos' | 'banners' = 'products'
  ): Promise<{ success: boolean; url?: string; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Please sign in with your Admin Gmail to upload images.' };
    }
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({ dataUrl, folder })
      });
      const result = await res.json();
      if (!res.ok) {
        return { success: false, error: result.error || 'Image upload failed' };
      }
      return { success: true, url: result.url };
    } catch (err: any) {
      return { success: false, error: err.message || 'Image upload failed' };
    }
  };

  const addCategory = async (data: {
    name: string;
    description?: string;
  }): Promise<{ success: boolean; category?: Category; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin Gmail sign-in is required to create categories.' };
    }
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          name: data.name.trim(),
          description: data.description?.trim() || ''
        })
      });

      const result = await res.json();
      if (!res.ok) {
        return { success: false, error: result.error || 'Failed to add category' };
      }

      const createdCategory: Category = result.category || {
        id: result.id,
        name: result.name,
        slug: result.slug,
        description: result.description || '',
        product_count: 0,
        created_at: result.created_at || new Date().toISOString()
      };

      saveCategoryToFirestore(createdCategory).catch(() => {});
      await refreshData();
      return { success: true, category: createdCategory };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to add category' };
    }
  };

  const updateCategory = async (
    categoryId: string,
    data: { name: string; description?: string }
  ): Promise<{ success: boolean; category?: Category; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin Gmail sign-in is required to edit categories.' };
    }
    try {
      const res = await fetch(`/api/categories/${categoryId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          name: data.name.trim(),
          description: data.description?.trim() || ''
        })
      });
      const result = await res.json();
      if (!res.ok) {
        return { success: false, error: result.error || 'Failed to update category' };
      }
      if (result.category) {
        saveCategoryToFirestore(result.category).catch(() => {});
      }
      await refreshData();
      return { success: true, category: result.category };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to update category' };
    }
  };

  const deleteCategory = async (categoryId: string): Promise<{ success: boolean; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin Gmail sign-in is required to delete categories.' };
    }
    try {
      const res = await fetch(`/api/categories/${categoryId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        }
      });
      const result = await res.json();
      if (!res.ok) {
        return { success: false, error: result.error || 'Failed to delete category' };
      }

      deleteCategoryFromFirestore(categoryId).catch(() => {});
      await refreshData();
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to delete category' };
    }
  };

  const updateProduct = async (
    productId: string,
    data: Partial<Product>
  ): Promise<{ success: boolean; product?: Product; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin Gmail sign-in is required to edit products.' };
    }
    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(data)
      });
      const result = await res.json();
      if (!res.ok) {
        return { success: false, error: result.error || 'Failed to update product' };
      }
      if (result.product) {
        saveProductToFirestore(result.product).catch(() => {});
      }
      await refreshData();
      return { success: true, product: result.product };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to update product' };
    }
  };

  const deleteProduct = async (
    productId: string
  ): Promise<{ success: boolean; archived?: boolean; deleted?: boolean; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin Gmail sign-in is required to remove products.' };
    }
    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        }
      });
      const result = await res.json();
      if (!res.ok) {
        return { success: false, error: result.error || 'Failed to delete product' };
      }
      if (result.archived) {
        const existing = products.find((p) => p.id === productId);
        if (existing) {
          saveProductToFirestore({ ...existing, is_active: 0 }).catch(() => {});
        }
      } else {
        deleteProductFromFirestore(productId).catch(() => {});
      }
      await refreshData();
      return { success: true, archived: result.archived, deleted: result.deleted };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to delete product' };
    }
  };

  const updateOrderStatus = async (
    orderId: string,
    updates: { order_status?: string; payment_status?: string; tracking_stage?: string; tracking_notes?: string }
  ): Promise<{ success: boolean; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin Gmail sign-in is required to update orders.' };
    }
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(updates)
      });
      const result = await res.json();
      if (!res.ok) {
        return { success: false, error: result.error || 'Failed to update order status' };
      }
      updateOrderStatusInFirestore(orderId, updates).catch(() => {});
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to update order status' };
    }
  };

  const saveSettings = async (newSettings: BusinessSettings): Promise<{ success: boolean; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin Gmail sign-in is required to save settings.' };
    }
    try {
      const cleanPayload: Record<string, string> = {};
      for (const [k, v] of Object.entries(newSettings)) {
        if (v !== undefined && v !== null) {
          cleanPayload[k] = String(v);
        }
      }
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(cleanPayload)
      });
      const result = await res.json();
      if (!res.ok) {
        return { success: false, error: result.error || 'Failed to save settings' };
      }
      const merged = { ...settings, ...cleanPayload };
      setSettings(merged);
      saveSettingsToFirestore(merged).catch(() => {});
      await refreshData();
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to save settings' };
    }
  };

  const addAuditLog = async (data: {
    action: string;
    entity_type: string;
    details: string;
  }): Promise<{ success: boolean; log?: AuditLog; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin Gmail sign-in is required to add log entries.' };
    }
    try {
      const res = await fetch('/api/reports/audit-logs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(data)
      });
      const result = await res.json();
      if (!res.ok) {
        return { success: false, error: result.error || 'Failed to add log entry' };
      }
      if (result.log) {
        saveAuditLogToFirestore(result.log).catch(() => {});
      }
      return { success: true, log: result.log };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to add log entry' };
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

    playCartAlertChime();
    setLatestCartAlert({ product, quantity });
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
      })
        .then(() => {
          fetchCartNotifications();
        })
        .catch((e) => console.error('Cart notification failed:', e));
    } catch {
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

  const switchStaffRole = async (role: Role): Promise<{ success: boolean; error?: string }> => {
    if (role === 'admin') {
      return { success: false, error: 'Admin login requires Gmail authentication.' };
    }
    try {
      const res = await fetch('/api/auth/switch-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role })
      });
      const data = await res.json();
      if (res.ok) {
        loginStaff(data.user, data.token);
        return { success: true };
      }
      return { success: false, error: data.error || 'Role switch failed' };
    } catch (e: any) {
      return { success: false, error: e.message || 'Role switch failed' };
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
        loginWithCredentials,
        loginWithGmail,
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
        orderNotifications,
        unreadOrderNotifCount,
        markOrderNotificationsRead,
        latestOrderAlert,
        setLatestOrderAlert,
        triggerNewOrderAlert,
        requestedAdminTab,
        setRequestedAdminTab,
        isWholesaleModalOpen,
        setIsWholesaleModalOpen,
        isAddProductModalOpen,
        setIsAddProductModalOpen,
        isAddCategoryModalOpen,
        setIsAddCategoryModalOpen,
        uploadImage,
        addCategory,
        updateCategory,
        deleteCategory,
        updateProduct,
        deleteProduct,
        updateOrderStatus,
        saveSettings,
        addAuditLog,
        addWholesaleStore,
        isFirebaseConnected: true,
        latestCartAlert,
        setLatestCartAlert,
        activePage,
        navigateToPage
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
