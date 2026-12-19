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
import { initialCategories, initialSettings } from '../data/initialCatalog.ts';
import {
  getSupabaseProductsAndCategories,
  readCachedProductsMeta,
  readCachedCategories,
  saveProductToSupabase,
  updateProductInSupabase,
  deleteProductFromSupabase,
  saveCartNotificationToSupabase,
  subscribeToSupabaseCartNotifications,
  markCartNotificationReadInSupabase,
  saveOrderNotificationToSupabase,
  subscribeToSupabaseOrderNotifications,
  markOrderNotificationReadInSupabase,
  saveWholesaleStoreToSupabase,
  getSupabaseWholesaleStores,
  subscribeToSupabaseWholesaleStores,
  saveCategoryToSupabase,
  deleteCategoryFromSupabase,
  updateOrderStatusInSupabase,
  saveSettingsToSupabase,
  getSupabaseSettings,
  getSupabasePromotions,
  saveAuditLogToSupabase,
  subscribeToSupabaseProducts,
  subscribeToSupabaseCategories,
  subscribeToSupabaseSettings
} from '../services/supabaseData.ts';
import { uploadImageToSupabaseStorage } from '../services/supabaseStorage.ts';
import {
  listenToAuthState,
  syncSupabaseUserProfile,
  signInUserWithEmail,
  signInWithGoogle,
  signOutCurrentUser,
  logoutServerAdminSession
} from '../services/authService.ts';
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
  isAuthLoading: boolean;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  loginStaff: (user: User, token: string) => void;
  loginWithCredentials: (username: string, password: string) => Promise<{ success: boolean; user?: User; token?: string; error?: string }>;
  loginWithGmail: (email: string, fullName?: string) => Promise<{ success: boolean; user?: User; token?: string; error?: string }>;
  logoutStaff: () => Promise<void>;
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
  isSupabaseConnected: boolean;
  latestCartAlert: { product: Product; quantity: number } | null;
  setLatestCartAlert: (alert: { product: Product; quantity: number } | null) => void;
  activePage: StorePage;
  navigateToPage: (page: StorePage) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('atlas_language');
      if (saved === 'rw' || saved === 'en' || saved === 'fr') return saved;
    } catch {
      // Ignore storage error
    }
    return 'en';
  });

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('atlas_language', lang);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = lang;
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  const [activePage, setActivePage] = useState<StorePage>('home');
  const navigateToPage = (page: StorePage) => {
    setActivePage(page);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const [products, setProducts] = useState<Product[]>(() => readCachedProductsMeta());
  const [categories, setCategories] = useState<Category[]>(() => {
    const cached = readCachedCategories();
    return cached.length > 0 ? cached : initialCategories;
  });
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
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(true);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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

  // Track page visit in Supabase
  useEffect(() => {
    trackPageView();
  }, []);

  // Keep cart in browser localStorage for shopper convenience
  useEffect(() => {
    try {
      localStorage.setItem('atlas_cart', JSON.stringify(cart));
    } catch {
      // Ignore storage error
    }
  }, [cart]);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const serverAdminTokenRef = React.useRef<string | null>(null);

  // Listen to Supabase Authentication state & persist real JWT sessions across refreshes
  useEffect(() => {
    const unsubscribe = listenToAuthState(async (authUser, accessToken, event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }

      if (!authUser || !accessToken) {
        if (serverAdminTokenRef.current) {
          setIsAuthLoading(false);
          return;
        }
        setCurrentUser(null);
        setAuthToken(null);
        setIsAuthLoading(false);
        return;
      }

      try {
        serverAdminTokenRef.current = null;
        const profile = await syncSupabaseUserProfile(authUser);
        setCurrentUser(profile);
        setAuthToken(accessToken);
      } catch {
        setCurrentUser(null);
        setAuthToken(null);
      } finally {
        setIsAuthLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const loginStaff = useCallback((user: User, token: string) => {
    if (user.email?.endsWith('@atlas-store.local')) {
      serverAdminTokenRef.current = token || null;
    } else {
      serverAdminTokenRef.current = null;
    }
    setCurrentUser(user);
    setAuthToken(token || null);
  }, []);

  const logoutStaff = useCallback(async () => {
    const activeServerToken = serverAdminTokenRef.current;
    serverAdminTokenRef.current = null;
    if (activeServerToken) {
      await logoutServerAdminSession(activeServerToken);
    }
    try {
      await signOutCurrentUser();
    } catch {
      // Clear local auth state even if network sign-out fails
    }
    setCurrentUser(null);
    setAuthToken(null);
    setIsPasswordRecovery(false);
    setCartNotifications([]);
    setUnreadCartNotifCount(0);
    setOrderNotifications([]);
    setUnreadOrderNotifCount(0);
    setLatestOrderAlert(null);
    seenOrderNotifIdsRef.current.clear();
    orderListenerPrimedRef.current = false;
  }, []);

  const loginWithCredentials = useCallback(
    async (
      emailOrUsername: string,
      password: string
    ): Promise<{ success: boolean; user?: User; token?: string; error?: string }> => {
      const clean = emailOrUsername.trim();
      if (!clean || !password) {
        return { success: false, error: 'Email and password are required.' };
      }
      const res = await signInUserWithEmail(clean, password);
      if (!res.success || !res.user || !res.token) {
        return { success: false, error: res.error || 'Invalid email or password.' };
      }
      loginStaff(res.user, res.token);
      return { success: true, user: res.user, token: res.token };
    },
    [loginStaff]
  );

  const loginWithGmail = useCallback(async () => {
    const res = await signInWithGoogle();
    if (!res.success) {
      return { success: false, error: res.error || 'Google sign-in failed.' };
    }
    if (res.user && res.token) {
      loginStaff(res.user, res.token);
    }
    return { success: true, user: res.user, token: res.token };
  }, [loginStaff]);

  // Load initial data directly from Supabase (lightweight product metadata first!)
  const refreshData = useCallback(async () => {
    setIsLoading((prev) => products.length === 0 || prev);
    try {
      const [{ products: sbProducts, categories: sbCategories }, sbPromotions, sbSettings, sbStores] =
        await Promise.all([
          getSupabaseProductsAndCategories(),
          getSupabasePromotions(),
          getSupabaseSettings(),
          getSupabaseWholesaleStores()
        ]);

      setProducts(
        sbProducts.sort((a, b) => {
          const featDiff = (b.is_featured || 0) - (a.is_featured || 0);
          if (featDiff !== 0) return featDiff;
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
        })
      );

      if (sbCategories.length > 0) {
        setCategories(sbCategories);
      }

      if (sbPromotions.length > 0) {
        setPromotions(sbPromotions);
      }

      if (sbSettings) {
        setSettings({ ...initialSettings, ...sbSettings });
      }

      setWholesaleStores(sbStores);
      setIsSupabaseConnected(true);
    } catch (err) {
      console.error('Failed to load Supabase store data:', err);
      setIsSupabaseConnected(false);
    } finally {
      setIsLoading(false);
    }
  }, [products.length]);

  useEffect(() => {
    refreshData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-time Supabase listener for Products
  useEffect(() => {
    const unsubscribe = subscribeToSupabaseProducts((sbProducts) => {
      const active = sbProducts
        .filter((p) => p.is_active !== 0)
        .sort((a, b) => {
          const featDiff = (b.is_featured || 0) - (a.is_featured || 0);
          if (featDiff !== 0) return featDiff;
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
        });
      setProducts(active);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Real-time Supabase listener for Categories
  useEffect(() => {
    const unsubscribe = subscribeToSupabaseCategories((sbCategories) => {
      if (sbCategories.length > 0) {
        setCategories(sbCategories);
        const catMap = new Map(sbCategories.map((c) => [c.id, c.name]));
        setProducts((prev) =>
          prev.map((p) => ({ ...p, category_name: catMap.get(p.category_id) || p.category_name }))
        );
      }
    });
    return () => unsubscribe();
  }, []);

  // Real-time Supabase listener for Settings
  useEffect(() => {
    const unsubscribe = subscribeToSupabaseSettings((sbSettings) => {
      setSettings((prev) => ({ ...prev, ...sbSettings }));
    });
    return () => unsubscribe();
  }, []);

  // Real-time Supabase listener for Wholesale Stores
  useEffect(() => {
    const unsubscribe = subscribeToSupabaseWholesaleStores((stores) => {
      setWholesaleStores(stores);
    });
    return () => unsubscribe();
  }, []);

  // Real-time Supabase listener for Cart Notifications (staff/admin only)
  useEffect(() => {
    if (!currentUser || !['admin', 'manager', 'salesperson', 'stockkeeper'].includes(currentUser.role)) {
      return;
    }
    let prevCount = 0;
    const unsubscribe = subscribeToSupabaseCartNotifications((notifs) => {
      setCartNotifications(notifs);
      const unread = notifs.filter((n) => !n.is_read).length;
      setUnreadCartNotifCount(unread);
      if (unread > prevCount && prevCount > 0) {
        playCartAlertChime();
      }
      prevCount = unread;
    });
    return () => unsubscribe();
  }, [currentUser]);

  // Real-time Supabase listener for Order Notifications (staff/admin only)
  useEffect(() => {
    if (!currentUser || !['admin', 'manager', 'salesperson', 'stockkeeper'].includes(currentUser.role)) {
      return;
    }
    const unsubscribe = subscribeToSupabaseOrderNotifications((sbOrderNotifs) => {
      setOrderNotifications(sbOrderNotifs);
      const unread = sbOrderNotifs.filter((n) => !n.is_read);
      setUnreadOrderNotifCount(unread.length);

      if (!orderListenerPrimedRef.current) {
        sbOrderNotifs.forEach((n) => seenOrderNotifIdsRef.current.add(n.id));
        orderListenerPrimedRef.current = true;
        return;
      }

      const freshUnread = unread.find((n) => !seenOrderNotifIdsRef.current.has(n.id));
      sbOrderNotifs.forEach((n) => seenOrderNotifIdsRef.current.add(n.id));
      if (freshUnread) {
        playOrderAlertChime();
        setLatestOrderAlert(freshUnread);
        triggerWebBrowserNotification(
          `New Order ${freshUnread.order_number} · ${freshUnread.customer_name}`,
          `${freshUnread.product_summary} — ${Number(freshUnread.total_amount || 0).toLocaleString()} RWF`
        );
      }
    });
    return () => unsubscribe();
  }, [currentUser]);

  const markNotificationsRead = async () => {
    const unread = cartNotifications.filter((n) => !n.is_read);
    await Promise.allSettled(unread.map((n) => markCartNotificationReadInSupabase(n.id)));
    setUnreadCartNotifCount(0);
    setCartNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  const markOrderNotificationsRead = async () => {
    const unread = orderNotifications.filter((n) => !n.is_read);
    await Promise.allSettled(unread.map((n) => markOrderNotificationReadInSupabase(n.id)));
    setUnreadOrderNotifCount(0);
    setOrderNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  const triggerNewOrderAlert = (order: Order, customNotifId?: string) => {
    const productSummary =
      order.items && order.items.length > 0
        ? order.items.map((i) => (i.quantity > 1 ? `${i.product_name} (x${i.quantity})` : i.product_name)).join(', ')
        : 'New Store Order';

    const notif: OrderNotification = {
      id: customNotifId || `onotif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
    saveOrderNotificationToSupabase(notif).catch(() => {});
  };

  const uploadImage = async (
    dataUrl: string,
    folder: 'products' | 'logos' | 'banners' = 'products'
  ): Promise<{ success: boolean; url?: string; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'Please sign in to upload images.' };
    }
    try {
      const uploaded = await uploadImageToSupabaseStorage(dataUrl, folder);
      return { success: true, url: uploaded.downloadUrl };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to upload image to Supabase Storage.' };
    }
  };

  const addCategory = async (data: {
    name: string;
    description?: string;
  }): Promise<{ success: boolean; category?: Category; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'Sign in is required to create categories.' };
    }
    const cleanName = data.name.trim();
    const cleanDesc = data.description?.trim() || '';
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cat-${Date.now()}`;
    const newCategory: Category = {
      id: `cat-${slug}-${Date.now().toString(36).slice(-4)}`,
      name: cleanName,
      slug,
      description: cleanDesc,
      product_count: 0,
      created_at: new Date().toISOString()
    };

    try {
      await saveCategoryToSupabase(newCategory);
      setCategories((prev) => [...prev.filter((c) => c.id !== newCategory.id), newCategory]);
      saveAuditLogToSupabase({
        id: `aud-${Date.now()}`,
        user_id: currentUser.id,
        user_name: currentUser.fullName,
        action: 'CREATE_CATEGORY',
        entity_type: 'categories',
        entity_id: newCategory.id,
        details: `Created category: ${newCategory.name}`,
        created_at: new Date().toISOString()
      }).catch(() => {});
      return { success: true, category: newCategory };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to add category' };
    }
  };

  const updateCategory = async (
    categoryId: string,
    data: { name: string; description?: string }
  ): Promise<{ success: boolean; category?: Category; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'Sign in is required to edit categories.' };
    }
    const cleanName = data.name.trim();
    const existing = categories.find((c) => c.id === categoryId);
    const updated: Category = {
      id: categoryId,
      name: cleanName,
      slug: cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || existing?.slug || categoryId,
      description: data.description?.trim() || '',
      product_count: existing?.product_count || 0,
      created_at: existing?.created_at || new Date().toISOString()
    };
    try {
      await saveCategoryToSupabase(updated);
      setCategories((prev) => prev.map((c) => (c.id === categoryId ? updated : c)));
      setProducts((prev) =>
        prev.map((p) => (p.category_id === categoryId ? { ...p, category_name: cleanName } : p))
      );
      return { success: true, category: updated };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to update category' };
    }
  };

  const deleteCategory = async (categoryId: string): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'Sign in is required to delete categories.' };
    }
    try {
      await deleteCategoryFromSupabase(categoryId);
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to delete category' };
    }
  };

  const updateProduct = async (
    productId: string,
    data: Partial<Product>
  ): Promise<{ success: boolean; product?: Product; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'Sign in is required to edit products.' };
    }
    const resolvedCategoryName =
      data.category_name ||
      (data.category_id ? categories.find((c) => c.id === data.category_id)?.name : undefined);
    try {
      const existing = products.find((p) => p.id === productId);
      if (existing) {
        await updateProductInSupabase(productId, {
          ...data,
          ...(resolvedCategoryName ? { category_name: resolvedCategoryName } : {})
        });
        const merged = { ...existing, ...data, category_name: resolvedCategoryName || existing.category_name, updated_at: new Date().toISOString() };
        setProducts((prev) => prev.map((p) => (p.id === productId ? merged : p)));
        saveAuditLogToSupabase({
          id: `aud-${Date.now()}`,
          user_id: currentUser.id,
          user_name: currentUser.fullName,
          action: 'UPDATE_PRODUCT',
          entity_type: 'products',
          entity_id: productId,
          details: `Updated product: ${merged.name}`,
          created_at: new Date().toISOString()
        }).catch(() => {});
        return { success: true, product: merged };
      } else {
        const saved = await saveProductToSupabase({
          ...data,
          id: productId,
          name: data.name || 'Untitled Product',
          category_name: resolvedCategoryName
        });
        setProducts((prev) => [saved, ...prev]);
        return { success: true, product: saved };
      }
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to update product' };
    }
  };

  const deleteProduct = async (
    productId: string
  ): Promise<{ success: boolean; archived?: boolean; deleted?: boolean; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'Sign in is required to delete products.' };
    }
    try {
      await deleteProductFromSupabase(productId);
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      saveAuditLogToSupabase({
        id: `aud-${Date.now()}`,
        user_id: currentUser.id,
        user_name: currentUser.fullName,
        action: 'DELETE_PRODUCT',
        entity_type: 'products',
        entity_id: productId,
        details: `Deleted product ${productId}`,
        created_at: new Date().toISOString()
      }).catch(() => {});
      return { success: true, deleted: true };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to delete product' };
    }
  };

  const updateOrderStatus = async (
    orderId: string,
    updates: { order_status?: string; payment_status?: string; tracking_stage?: string; tracking_notes?: string }
  ): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'Sign in is required to update orders.' };
    }
    try {
      await updateOrderStatusInSupabase(orderId, updates);
      saveAuditLogToSupabase({
        id: `aud-${Date.now()}`,
        user_id: currentUser.id,
        user_name: currentUser.fullName,
        action: 'UPDATE_ORDER_STATUS',
        entity_type: 'orders',
        entity_id: orderId,
        details: `Updated order status`,
        created_at: new Date().toISOString()
      }).catch(() => {});
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to update order status' };
    }
  };

  const saveSettings = async (newSettings: BusinessSettings): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'Sign in is required to save settings.' };
    }
    try {
      const merged = { ...settings, ...newSettings, updated_at: new Date().toISOString() };
      await saveSettingsToSupabase(merged);
      saveAuditLogToSupabase({
        id: `aud-${Date.now()}`,
        user_id: currentUser.id,
        user_name: currentUser.fullName,
        action: 'UPDATE_SETTINGS',
        entity_type: 'settings',
        entity_id: 'storefront',
        details: 'Updated storefront identity, delivery rules, and business settings',
        created_at: new Date().toISOString()
      }).catch(() => {});
      setSettings(merged);
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to save settings' };
    }
  };

  const addAuditLog = async (data: {
    action: string;
    entity_type: string;
    details: string;
  }): Promise<{ success: boolean; log?: AuditLog; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'Sign in is required to add log entries.' };
    }
    const log: AuditLog = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: currentUser.id,
      user_name: currentUser.fullName,
      action: data.action,
      entity_type: data.entity_type,
      details: data.details,
      created_at: new Date().toISOString()
    };
    try {
      await saveAuditLogToSupabase(log);
      return { success: true, log };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to save audit log' };
    }
  };

  const addWholesaleStore = async (storeData: Partial<WholesaleStore>): Promise<boolean> => {
    try {
      const newStore: WholesaleStore = {
        id: `ws-${Date.now()}`,
        store_name: storeData.store_name || 'Wholesale Partner',
        owner_name: storeData.owner_name || 'Partner',
        phone: storeData.phone || '',
        email: storeData.email || '',
        tin_number: storeData.tin_number,
        district: storeData.district || 'Kigali',
        address: storeData.address || '',
        store_type: storeData.store_type || 'distributor',
        description: storeData.description,
        is_verified: 1,
        created_at: new Date().toISOString()
      };
      await saveWholesaleStoreToSupabase(newStore);
      return true;
    } catch (e) {
      console.error('Failed to register wholesale store:', e);
      return false;
    }
  };

  const addToCart = (product: Product, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        const nextQty = Math.min(Math.max(1, product.stock_quantity || 25), existing.quantity + quantity);
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: nextQty } : item
        );
      }
      const initialQty = Math.min(Math.max(1, product.stock_quantity || 25), quantity);
      return [...prev, { product, quantity: initialQty }];
    });

    const notifItem: CartNotification = {
      id: `cart-notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      product_id: product.id,
      product_name: product.name,
      product_sku: product.sku,
      product_price: product.selling_price,
      quantity,
      customer_session: `Shopper (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
      customer_name: currentUser?.fullName || 'Online Shopper',
      customer_phone: currentUser?.phone || 'Web Visitor',
      items_summary: `${quantity}x ${product.name} (${(product.selling_price * quantity).toLocaleString()} RWF)`,
      item_count: quantity,
      total_amount: product.selling_price * quantity,
      is_read: 0,
      created_at: new Date().toISOString()
    };

    playCartAlertChime();
    setLatestCartAlert({ product, quantity });
    saveCartNotificationToSupabase(notifItem).catch(() => {});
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
          const clamped = Math.min(Math.max(1, item.product.stock_quantity || 25), quantity);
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

  const switchStaffRole = async (_role: Role): Promise<{ success: boolean; error?: string }> => {
    return {
      success: false,
      error: 'Role switching requires signing in with an authorized Supabase account matching that role.'
    };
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
        isAuthLoading,
        isPasswordRecovery,
        clearPasswordRecovery,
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
        isSupabaseConnected,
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
