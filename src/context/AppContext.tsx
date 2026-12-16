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
  getFirestoreProducts,
  saveProductToFirestore,
  deleteProductFromFirestore,
  saveCartNotificationToFirestore,
  getFirestoreCartNotifications,
  subscribeToFirestoreCartNotifications,
  markCartNotificationReadInFirestore,
  saveOrderNotificationToFirestore,
  getFirestoreOrderNotifications,
  subscribeToFirestoreOrderNotifications,
  markOrderNotificationReadInFirestore,
  saveWholesaleStoreToFirestore,
  getFirestoreWholesaleStores,
  getFirestoreCategories,
  saveCategoryToFirestore,
  deleteCategoryFromFirestore,
  seedCategoriesToFirestoreIfEmpty,
  updateOrderStatusInFirestore,
  saveSettingsToFirestore,
  getFirestoreSettings,
  saveAuditLogToFirestore,
  subscribeToFirestoreProducts,
  subscribeToFirestoreCategories,
  subscribeToFirestoreSettings
} from '../services/firestoreSync.ts';
import { verifyStaticAdminCredentials } from '../services/authService.ts';
import {
  updateOrderStatusInBrowserSupabase,
  fetchProductsFromBrowserSupabase,
  syncProductToBrowserSupabase,
  deleteProductFromBrowserSupabase,
  fetchCategoriesFromBrowserSupabase,
  syncCategoryToBrowserSupabase,
  deleteCategoryFromBrowserSupabase,
  subscribeToSupabaseRealtime,
  importProductsAndCategoriesFromSupabase,
  fetchProductMetadataFromSupabase,
  fetchProductImagesBatchFromSupabase
} from '../services/supabaseClient.ts';
import {
  trackPageView,
  playCartAlertChime,
  playOrderAlertChime,
  triggerWebBrowserNotification
} from '../services/visitorTracking.ts';

function mergeEntitiesById<T extends { id: string; updated_at?: string; created_at?: string }>(...lists: T[][]): T[] {
  const map = new Map<string, T>();
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || !item.id) continue;
      const prev = map.get(item.id);
      if (!prev) {
        map.set(item.id, item);
      } else {
        const prevTime = new Date(prev.updated_at || prev.created_at || 0).getTime();
        const nextTime = new Date(item.updated_at || item.created_at || 0).getTime();
        map.set(item.id, nextTime >= prevTime ? { ...prev, ...item } : { ...item, ...prev });
      }
    }
  }
  return Array.from(map.values());
}

function readDeletedIds(storageKey: string): Set<string> {
  try {
    const raw = localStorage.getItem(storageKey);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function addDeletedId(storageKey: string, id: string) {
  try {
    const set = readDeletedIds(storageKey);
    set.add(id);
    localStorage.setItem(storageKey, JSON.stringify(Array.from(set).slice(-200)));
  } catch {
    // Ignore storage error
  }
}

function removeDeletedId(storageKey: string, id: string) {
  try {
    const set = readDeletedIds(storageKey);
    if (set.delete(id)) {
      localStorage.setItem(storageKey, JSON.stringify(Array.from(set)));
    }
  } catch {
    // Ignore storage error
  }
}

async function compressDataUrlForCloud(dataUrl: string, maxDim = 760, quality = 0.78): Promise<string> {
  if (typeof document === 'undefined' || !dataUrl.startsWith('data:image/')) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || 1) * scale));
        const height = Math.max(1, Math.round((img.height || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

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

  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const cached = localStorage.getItem('atlas_cached_products');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed as Product[];
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  const [categories, setCategories] = useState<Category[]>(() => {
    try {
      const cached = localStorage.getItem('atlas_cached_categories');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed as Category[];
      }
    } catch {
      // Ignore storage error
    }
    return initialCategories;
  });
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [settings, setSettings] = useState<BusinessSettings>(() => {
    try {
      const cached = localStorage.getItem('atlas_cached_settings');
      if (cached) {
        const parsed = { ...initialSettings, ...JSON.parse(cached) };
        const cleared = localStorage.getItem('atlas_custom_logo_cleared') === '1';
        if (!parsed.logo_url && !cleared) {
          parsed.logo_url = '/assets/aistudio/image_6d7a2e61.jpg';
        }
        return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return initialSettings;
  });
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
    try {
      return sessionStorage.getItem('atlas_staff_session_token');
    } catch {
      return null;
    }
  });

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
      if (token) {
        sessionStorage.setItem('atlas_staff_session_token', token);
      } else {
        sessionStorage.removeItem('atlas_staff_session_token');
      }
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
      sessionStorage.removeItem('atlas_staff_session_token');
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
        let res: Response | null = null;
        try {
          res = await fetch(endpoints[0], {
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
        } catch {
          res = null;
        }

        if (!res || res.status === 404) {
          const staticAuth = await verifyStaticAdminCredentials(username, password);
          if (!staticAuth.success || !staticAuth.user || !staticAuth.token) {
            return { success: false, error: staticAuth.error || 'Invalid admin username or password.' };
          }
          loginStaff(staticAuth.user, staticAuth.token);
          return { success: true, user: staticAuth.user, token: staticAuth.token };
        }

        const rawText = await res.text();
        let data: any = {};
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          data = {};
        }
        if (!res.ok) {
          return { success: false, error: data.error || `Authentication failed (${res.status})` };
        }
        loginStaff(data.user, data.token);
        return { success: true, user: data.user, token: data.token };
      } catch (err: any) {
        return { success: false, error: err.message || 'Authentication failed' };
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

  // Fetch & merge storefront data across Express SQLite, Firebase Firestore, and Supabase
  const refreshData = useCallback(async () => {
    try {
      setIsLoading(true);
      const safeFetch = (url: string) => fetch(url).catch(() => null);
      const [
        prodRes,
        fsProducts,
        sbProducts,
        catRes,
        fsCategories,
        sbCategories,
        promoRes,
        setRes,
        storeRes,
        fsSettings
      ] = await Promise.all([
        safeFetch('/api/products?activeOnly=false'),
        getFirestoreProducts().catch(() => [] as Product[]),
        fetchProductMetadataFromSupabase().then((r) => (r.ok ? r.products : [])).catch(() => [] as Product[]),
        safeFetch('/api/categories'),
        getFirestoreCategories().catch(() => [] as Category[]),
        fetchCategoriesFromBrowserSupabase().catch(() => [] as Category[]),
        safeFetch('/api/marketing/promotions'),
        safeFetch('/api/settings'),
        safeFetch('/api/wholesale/stores'),
        getFirestoreSettings().catch(() => null)
      ]);

      const deletedProductIds = readDeletedIds('atlas_deleted_product_ids');
      const deletedCategoryIds = readDeletedIds('atlas_deleted_category_ids');

      const apiProducts: Product[] = prodRes && prodRes.ok ? await prodRes.json().catch(() => []) : [];
      const mergedProducts = mergeEntitiesById<Product>(apiProducts, fsProducts, sbProducts)
        .filter((p) => p.is_active !== 0 && !deletedProductIds.has(p.id))
        .sort((a, b) => {
          const featDiff = (b.is_featured || 0) - (a.is_featured || 0);
          if (featDiff !== 0) return featDiff;
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
        });
      setProducts((prev) => {
        const prevImgById = new Map<string, { url: string; gallery?: string[]; updated_at: string }>();
        for (const old of prev) {
          if (old.image_url) {
            prevImgById.set(old.id, {
              url: old.image_url,
              gallery: old.gallery_images,
              updated_at: old.updated_at
            });
          }
        }
        return mergedProducts.map((p) => {
          if (p.image_url) return p;
          const kept = prevImgById.get(p.id);
          if (kept && kept.updated_at === p.updated_at) {
            return { ...p, image_url: kept.url, gallery_images: kept.gallery || [kept.url] };
          }
          return p;
        });
      });
      try {
        // Cache lightweight metadata only (strip huge base64 data URIs so localStorage never hits 5MB quota)
        const lightCache = mergedProducts.map((p) => ({
          ...p,
          image_url: p.image_url && p.image_url.startsWith('data:') ? '' : p.image_url,
          gallery_images: []
        }));
        localStorage.setItem('atlas_cached_products', JSON.stringify(lightCache));
      } catch {
        // Ignore storage quota error
      }

      const apiCategories: Category[] = catRes && catRes.ok ? await catRes.json().catch(() => []) : [];
      let mergedCategories = mergeEntitiesById<Category>(apiCategories, fsCategories, sbCategories)
        .filter((c) => !deletedCategoryIds.has(c.id))
        .sort((a, b) => a.name.localeCompare(b.name));

      const alreadySeededCats = typeof localStorage !== 'undefined' && localStorage.getItem('atlas_categories_seeded') === '1';
      if (mergedCategories.length === 0 && !alreadySeededCats) {
        mergedCategories = initialCategories.filter((c) => !deletedCategoryIds.has(c.id));
        seedCategoriesToFirestoreIfEmpty(mergedCategories).catch(() => {});
      }
      if (mergedCategories.length > 0 && typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem('atlas_categories_seeded', '1');
        } catch {
          // Ignore storage failure
        }
      }
      setCategories(mergedCategories);
      try {
        localStorage.setItem('atlas_cached_categories', JSON.stringify(mergedCategories));
      } catch {
        // Ignore storage quota error
      }

      if (promoRes && promoRes.ok) {
        setPromotions(await promoRes.json());
      } else {
        setPromotions([
          {
            id: 'promo-kigali-2026',
            title: 'Kigali Kitchen & Gas Super Promo',
            subtitle: 'Use code KIGALI2026 for 10% OFF appliances & gas bundles',
            promo_code: 'KIGALI2026',
            discount_percent: 10,
            badge_text: '10% OFF',
            is_active: 1,
            created_at: new Date().toISOString()
          }
        ]);
      }

      const apiSettings: BusinessSettings | null = setRes && setRes.ok ? await setRes.json().catch(() => null) : null;
      if (apiSettings || fsSettings) {
        const fsTime = new Date((fsSettings as any)?.updated_at || 0).getTime();
        const apiTime = new Date((apiSettings as any)?.updated_at || 0).getTime();
        const resolvedSettings: BusinessSettings =
          fsSettings && fsTime >= apiTime
            ? { ...initialSettings, ...(apiSettings || {}), ...fsSettings }
            : { ...initialSettings, ...(fsSettings || {}), ...(apiSettings || {}) };
        const logoExplicitlyCleared =
          typeof localStorage !== 'undefined' && localStorage.getItem('atlas_custom_logo_cleared') === '1';
        if (!resolvedSettings.logo_url && !logoExplicitlyCleared) {
          resolvedSettings.logo_url = '/assets/aistudio/image_6d7a2e61.jpg';
        }
        setSettings(resolvedSettings);
        try {
          localStorage.setItem('atlas_cached_settings', JSON.stringify(resolvedSettings));
        } catch {
          // Ignore storage error
        }
      }

      if (storeRes && storeRes.ok) {
        setWholesaleStores(await storeRes.json());
      } else {
        const fsStores = await getFirestoreWholesaleStores();
        if (fsStores.length > 0) setWholesaleStores(fsStores);
      }
    } catch (err) {
      console.error('Failed to load initial store data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Real-time Firestore listener for Products (instant storefront & admin sync across all devices)
  useEffect(() => {
    const unsubscribe = subscribeToFirestoreProducts((fsProducts) => {
      let deletedProductIds = new Set<string>();
      try {
        const raw = localStorage.getItem('atlas_deleted_product_ids');
        const arr = raw ? JSON.parse(raw) : [];
        if (Array.isArray(arr)) deletedProductIds = new Set(arr.filter((x) => typeof x === 'string'));
      } catch {
        // Ignore storage read error
      }
      const cleanActive = fsProducts.filter(
        (p) => p?.id && !deletedProductIds.has(p.id) && p.is_active !== 0
      );
      if (cleanActive.length > 0 || fsProducts.length > 0) {
        setProducts(cleanActive);
      }
    });
    return () => unsubscribe();
  }, []);

  // Real-time Firestore listener for Categories & Subcategories
  useEffect(() => {
    const unsubscribe = subscribeToFirestoreCategories((fsCategories) => {
      if (!fsCategories || fsCategories.length === 0) return;
      let deletedCatIds = new Set<string>();
      try {
        const raw = localStorage.getItem('atlas_deleted_category_ids');
        const arr = raw ? JSON.parse(raw) : [];
        if (Array.isArray(arr)) deletedCatIds = new Set(arr.filter((x) => typeof x === 'string'));
      } catch {
        // Ignore storage read error
      }
      const filtered = fsCategories.filter((c) => c?.id && !deletedCatIds.has(c.id));
      if (filtered.length > 0) {
        setCategories(filtered);
      }
    });
    return () => unsubscribe();
  }, []);

  // Real-time Firestore listener for Storefront & Business Settings
  useEffect(() => {
    const unsubscribe = subscribeToFirestoreSettings((fsSettings) => {
      if (fsSettings && Object.keys(fsSettings).length > 0) {
        setSettings((prev) => ({ ...prev, ...fsSettings }));
      }
    });
    return () => unsubscribe();
  }, []);

  // Real-time Supabase sync for Storefront (30KB metadata-first + progressive batched image hydration)
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let inFlight = false;
    const loadedImageVersion = new Map<string, string>();
    const imageCache = new Map<string, string>();
    let imgBatchInFlight = false;

    const hydrateMissingImages = async (items: Product[]) => {
      if (cancelled || imgBatchInFlight) return;
      const needed = items.filter((p) => {
        const currentVer = p.updated_at || p.created_at || '';
        const cachedVer = loadedImageVersion.get(p.id);
        return !imageCache.has(p.id) || cachedVer !== currentVer;
      });
      if (needed.length === 0) return;

      imgBatchInFlight = true;
      try {
        const BATCH_SIZE = 8;
        for (let i = 0; i < needed.length; i += BATCH_SIZE) {
          if (cancelled) break;
          const batch = needed.slice(i, i + BATCH_SIZE);
          const ids = batch.map((b) => b.id);
          const fetched = await fetchProductImagesBatchFromSupabase(ids);
          if (cancelled) break;

          for (const b of batch) {
            const ver = b.updated_at || b.created_at || '';
            const url = fetched.get(b.id) || b.image_url || '';
            if (url) imageCache.set(b.id, url);
            loadedImageVersion.set(b.id, ver);
          }

          if (fetched.size > 0) {
            setProducts((prev) =>
              prev.map((p) => {
                const freshUrl = fetched.get(p.id);
                if (!freshUrl) return p;
                return {
                  ...p,
                  image_url: freshUrl,
                  gallery_images:
                    p.gallery_images && p.gallery_images.length > 0
                      ? p.gallery_images
                      : [freshUrl]
                };
              })
            );
          }
        }
      } finally {
        imgBatchInFlight = false;
      }
    };

    const syncFromSupabaseQuietly = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const snapshot = await fetchProductMetadataFromSupabase();
        if (cancelled || !snapshot.ok) return;

        const deletedProductIds = readDeletedIds('atlas_deleted_product_ids');
        const deletedCategoryIds = readDeletedIds('atlas_deleted_category_ids');

        const activeSbProducts = snapshot.products
          .filter((p) => p.is_active !== 0 && !deletedProductIds.has(p.id))
          .sort((a, b) => {
            const featDiff = (b.is_featured || 0) - (a.is_featured || 0);
            if (featDiff !== 0) return featDiff;
            return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
          })
          .map((p) => {
            const cachedUrl = imageCache.get(p.id);
            const ver = p.updated_at || p.created_at || '';
            if (cachedUrl && loadedImageVersion.get(p.id) === ver) {
              return { ...p, image_url: cachedUrl, gallery_images: [cachedUrl] };
            }
            return p;
          });

        setProducts((prev) => {
          const prevMap = new Map(prev.map((p) => [p.id, p]));
          return activeSbProducts.map((p) => {
            if (p.image_url) return p;
            const existing = prevMap.get(p.id);
            const ver = p.updated_at || p.created_at || '';
            if (existing?.image_url && (existing.updated_at || existing.created_at || '') === ver) {
              return { ...p, image_url: existing.image_url, gallery_images: existing.gallery_images };
            }
            return p;
          });
        });

        try {
          const lightCache = activeSbProducts.map((p) => ({
            ...p,
            image_url: p.image_url && p.image_url.startsWith('data:') ? '' : p.image_url,
            gallery_images: []
          }));
          localStorage.setItem('atlas_cached_products', JSON.stringify(lightCache));
        } catch {
          // Ignore storage quota error
        }

        if (snapshot.categories.length > 0) {
          const activeSbCats = snapshot.categories
            .filter((c) => !deletedCategoryIds.has(c.id))
            .sort((a, b) => a.name.localeCompare(b.name));
          if (activeSbCats.length > 0) {
            setCategories(activeSbCats);
            try {
              localStorage.setItem('atlas_cached_categories', JSON.stringify(activeSbCats));
            } catch {
              // Ignore storage quota error
            }
          }
        }

        // Kick off progressive batched image loading (does NOT block storefront rendering)
        hydrateMissingImages(activeSbProducts);
      } finally {
        inFlight = false;
      }
    };

    // Fetch immediately on mount so storefront displays Supabase products in < 200ms
    syncFromSupabaseQuietly();

    const scheduleSync = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        syncFromSupabaseQuietly();
      }, 200);
    };

    const unsubscribe = subscribeToSupabaseRealtime({
      onProductsChange: scheduleSync,
      onCategoriesChange: scheduleSync
    });

    const handleVisible = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        syncFromSupabaseQuietly();
      }
    };

    const pollInterval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        syncFromSupabaseQuietly();
      }
    }, 5000);

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleVisible);
      document.addEventListener('visibilitychange', handleVisible);
    }

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      clearInterval(pollInterval);
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleVisible);
        document.removeEventListener('visibilitychange', handleVisible);
      }
      unsubscribe();
    };
  }, []);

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

  // Poll authenticated backend (or Firestore directly in cloud-session mode) for cart & order notifications
  const fetchCartNotifications = useCallback(async () => {
    if (!authToken) return;
    try {
      if (authToken.startsWith('cloud-session-')) {
        const [fsCart, fsOrder] = await Promise.all([
          getFirestoreCartNotifications(),
          getFirestoreOrderNotifications()
        ]);
        if (fsCart.length > 0) {
          setCartNotifications(fsCart);
          setUnreadCartNotifCount(fsCart.filter((n) => !n.is_read).length);
        }
        if (fsOrder.length > 0) {
          setOrderNotifications(fsOrder);
          setUnreadOrderNotifCount(fsOrder.filter((n) => !n.is_read).length);
        }
        return;
      }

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

      if (authToken && !authToken.startsWith('cloud-session-')) {
        await fetch('/api/notifications/cart/mark-read', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          }
        }).catch(() => {});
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

      if (authToken && !authToken.startsWith('cloud-session-')) {
        await fetch('/api/notifications/orders/mark-read', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          }
        }).catch(() => {});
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
      return { success: false, error: 'Please sign in as Admin to upload images.' };
    }
    try {
      const compressed = await compressDataUrlForCloud(dataUrl, 760, 0.78);
      if (!authToken.startsWith('cloud-session-')) {
        // Also archive upload on backend if Express is available, while keeping portable URL for cloud sync
        fetch('/api/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify({ dataUrl: compressed, folder })
        }).catch(() => {});
      }
      return { success: true, url: compressed };
    } catch {
      const compressed = await compressDataUrlForCloud(dataUrl, 760, 0.78);
      return { success: true, url: compressed };
    }
  };

  const addCategory = async (data: {
    name: string;
    description?: string;
  }): Promise<{ success: boolean; category?: Category; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin sign-in is required to create categories.' };
    }
    const cleanName = data.name.trim();
    const cleanDesc = data.description?.trim() || '';
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cat-${Date.now()}`;
    const fallbackCategory: Category = {
      id: `cat-${slug}-${Date.now().toString(36).slice(-4)}`,
      name: cleanName,
      slug,
      description: cleanDesc,
      product_count: 0,
      created_at: new Date().toISOString()
    };

    try {
      if (!authToken.startsWith('cloud-session-')) {
        const res = await fetch('/api/categories', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify({ name: cleanName, description: cleanDesc })
        });
        if (res.status !== 404) {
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
          removeDeletedId('atlas_deleted_category_ids', createdCategory.id);
          saveCategoryToFirestore(createdCategory).catch(() => {});
          syncCategoryToBrowserSupabase(createdCategory).catch(() => {});
          await refreshData();
          return { success: true, category: createdCategory };
        }
      }

      removeDeletedId('atlas_deleted_category_ids', fallbackCategory.id);
      await saveCategoryToFirestore(fallbackCategory);
      syncCategoryToBrowserSupabase(fallbackCategory).catch(() => {});
      await saveAuditLogToFirestore({
        id: `aud-${Date.now()}`,
        user_id: currentUser?.id || 'usr-wamamaye',
        user_name: currentUser?.fullName || 'Admin',
        action: 'CREATE_CATEGORY',
        entity_type: 'categories',
        entity_id: fallbackCategory.id,
        details: `Created category: ${fallbackCategory.name}`,
        created_at: new Date().toISOString()
      }).catch(() => {});
      setCategories((prev) => [...prev, fallbackCategory].sort((a, b) => a.name.localeCompare(b.name)));
      return { success: true, category: fallbackCategory };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to add category' };
    }
  };

  const updateCategory = async (
    categoryId: string,
    data: { name: string; description?: string }
  ): Promise<{ success: boolean; category?: Category; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin sign-in is required to edit categories.' };
    }
    const cleanName = data.name.trim();
    const cleanDesc = data.description?.trim() || '';
    try {
      if (!authToken.startsWith('cloud-session-')) {
        const res = await fetch(`/api/categories/${categoryId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify({ name: cleanName, description: cleanDesc })
        });
        if (res.status !== 404) {
          const result = await res.json();
          if (!res.ok) {
            return { success: false, error: result.error || 'Failed to update category' };
          }
          if (result.category) {
            saveCategoryToFirestore(result.category).catch(() => {});
            syncCategoryToBrowserSupabase(result.category).catch(() => {});
          }
          await refreshData();
          return { success: true, category: result.category };
        }
      }

      const existing = categories.find((c) => c.id === categoryId);
      const updated: Category = {
        id: categoryId,
        name: cleanName,
        slug: cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || existing?.slug || categoryId,
        description: cleanDesc,
        product_count: existing?.product_count || 0,
        created_at: existing?.created_at || new Date().toISOString()
      };
      await saveCategoryToFirestore(updated);
      syncCategoryToBrowserSupabase(updated).catch(() => {});
      setCategories((prev) => prev.map((c) => (c.id === categoryId ? updated : c)));
      return { success: true, category: updated };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to update category' };
    }
  };

  const deleteCategory = async (categoryId: string): Promise<{ success: boolean; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin sign-in is required to delete categories.' };
    }
    try {
      if (!authToken.startsWith('cloud-session-')) {
        const res = await fetch(`/api/categories/${categoryId}`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          }
        });
        if (res.status !== 404) {
          const result = await res.json();
          if (!res.ok) {
            return { success: false, error: result.error || 'Failed to delete category' };
          }
          addDeletedId('atlas_deleted_category_ids', categoryId);
          await Promise.allSettled([
            deleteCategoryFromFirestore(categoryId),
            deleteCategoryFromBrowserSupabase(categoryId)
          ]);
          await refreshData();
          return { success: true };
        }
      }

      addDeletedId('atlas_deleted_category_ids', categoryId);
      await Promise.allSettled([
        deleteCategoryFromFirestore(categoryId),
        deleteCategoryFromBrowserSupabase(categoryId)
      ]);
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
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
      return { success: false, error: 'Admin sign-in is required to edit products.' };
    }
    const resolvedCategoryName =
      data.category_name ||
      (data.category_id ? categories.find((c) => c.id === data.category_id)?.name : undefined);
    const payload: Partial<Product> = resolvedCategoryName
      ? { ...data, category_name: resolvedCategoryName }
      : { ...data };

    try {
      if (!authToken.startsWith('cloud-session-')) {
        try {
          const res = await fetch(`/api/products/${productId}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`
            },
            body: JSON.stringify(payload)
          });
          if (res.status !== 404 && res.ok) {
            const result = await res.json();
            if (result.product) {
              const mergedProduct: Product = {
                ...result.product,
                ...(resolvedCategoryName ? { category_name: resolvedCategoryName } : {})
              };
              saveProductToFirestore(mergedProduct).catch(() => {});
              syncProductToBrowserSupabase(mergedProduct).catch(() => {});
              setProducts((prev) =>
                prev.some((p) => p.id === productId)
                  ? prev.map((p) => (p.id === productId ? mergedProduct : p))
                  : [mergedProduct, ...prev]
              );
              await refreshData();
              return { success: true, product: mergedProduct };
            }
          } else if (res.status !== 404 && !res.ok) {
            const errBody = await res.json().catch(() => ({} as { error?: string }));
            console.warn('API product update returned error, falling back to cloud sync:', errBody.error);
          }
        } catch (apiErr) {
          console.warn('API product update unreachable, falling back to cloud sync:', apiErr);
        }
      }

      const existing = products.find((p) => p.id === productId);
      const now = new Date().toISOString();
      const updatedProd: Product = existing
        ? {
            ...existing,
            ...payload,
            id: productId,
            category_name: resolvedCategoryName || existing.category_name,
            updated_at: now
          }
        : {
            id: productId,
            name: payload.name || 'Untitled Product',
            sku: payload.sku || `SKU-${Date.now()}`,
            category_id: payload.category_id || categories[0]?.id || 'cat-kitchen',
            category_name: resolvedCategoryName,
            brand: payload.brand || 'Atlas',
            description: payload.description || '',
            purchase_cost: Number(payload.purchase_cost) || 0,
            selling_price: Number(payload.selling_price) || 0,
            stock_quantity: Number(payload.stock_quantity) || 0,
            min_stock_level: Number(payload.min_stock_level) || 3,
            is_featured: payload.is_featured ?? 0,
            is_active: payload.is_active ?? 1,
            image_url: payload.image_url || '',
            gallery_images: payload.gallery_images || (payload.image_url ? [payload.image_url] : []),
            created_at: payload.created_at || now,
            updated_at: now
          };

      await saveProductToFirestore(updatedProd);
      syncProductToBrowserSupabase(updatedProd).catch(() => {});
      saveAuditLogToFirestore({
        id: `aud-${Date.now()}`,
        user_id: currentUser?.id || 'usr-wamamaye',
        user_name: currentUser?.fullName || 'Admin',
        action: 'UPDATE_PRODUCT',
        entity_type: 'products',
        entity_id: productId,
        details: `Updated product: ${updatedProd.name}`,
        created_at: now
      }).catch(() => {});
      setProducts((prev) =>
        prev.some((p) => p.id === productId)
          ? prev.map((p) => (p.id === productId ? updatedProd : p))
          : [updatedProd, ...prev]
      );
      return { success: true, product: updatedProd };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to update product' };
    }
  };

  const deleteProduct = async (
    productId: string
  ): Promise<{ success: boolean; archived?: boolean; deleted?: boolean; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin sign-in is required to remove products.' };
    }
    try {
      if (!authToken.startsWith('cloud-session-')) {
        const res = await fetch(`/api/products/${productId}`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          }
        });
        if (res.status !== 404) {
          const result = await res.json();
          if (!res.ok) {
            return { success: false, error: result.error || 'Failed to delete product' };
          }
          addDeletedId('atlas_deleted_product_ids', productId);
          if (result.archived) {
            const existing = products.find((p) => p.id === productId);
            if (existing) {
              const archived = { ...existing, is_active: 0, updated_at: new Date().toISOString() };
              await Promise.allSettled([
                saveProductToFirestore(archived),
                syncProductToBrowserSupabase(archived)
              ]);
            }
          } else {
            await Promise.allSettled([
              deleteProductFromFirestore(productId),
              deleteProductFromBrowserSupabase(productId)
            ]);
          }
          await refreshData();
          return { success: true, archived: result.archived, deleted: result.deleted };
        }
      }

      addDeletedId('atlas_deleted_product_ids', productId);
      await Promise.allSettled([
        deleteProductFromFirestore(productId),
        deleteProductFromBrowserSupabase(productId)
      ]);
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      return { success: true, deleted: true };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to delete product' };
    }
  };

  const updateOrderStatus = async (
    orderId: string,
    updates: { order_status?: string; payment_status?: string; tracking_stage?: string; tracking_notes?: string }
  ): Promise<{ success: boolean; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin sign-in is required to update orders.' };
    }
    try {
      if (!authToken.startsWith('cloud-session-')) {
        const res = await fetch(`/api/orders/${orderId}/status`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify(updates)
        });
        if (res.status !== 404) {
          const result = await res.json();
          if (!res.ok) {
            return { success: false, error: result.error || 'Failed to update order status' };
          }
          updateOrderStatusInFirestore(orderId, updates).catch(() => {});
          updateOrderStatusInBrowserSupabase(orderId, updates).catch(() => {});
          return { success: true };
        }
      }

      await updateOrderStatusInFirestore(orderId, updates);
      updateOrderStatusInBrowserSupabase(orderId, updates).catch(() => {});
      await saveAuditLogToFirestore({
        id: `aud-${Date.now()}`,
        user_id: currentUser?.id || 'usr-wamamaye',
        user_name: currentUser?.fullName || 'Admin',
        action: 'UPDATE_ORDER_STATUS',
        entity_type: 'orders',
        entity_id: orderId,
        details: `Updated order status (${JSON.stringify(updates)})`,
        created_at: new Date().toISOString()
      }).catch(() => {});
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to update order status' };
    }
  };

  const saveSettings = async (newSettings: BusinessSettings): Promise<{ success: boolean; error?: string }> => {
    if (!authToken) {
      return { success: false, error: 'Admin sign-in is required to save settings.' };
    }
    try {
      const nowIso = new Date().toISOString();
      const cleanPayload: Record<string, string> = { updated_at: nowIso };
      for (const [k, v] of Object.entries(newSettings)) {
        if (k !== 'updated_at' && v !== undefined && v !== null) {
          cleanPayload[k] = String(v);
        }
      }
      if (!authToken.startsWith('cloud-session-')) {
        const res = await fetch('/api/settings', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify(cleanPayload)
        });
        if (res.status !== 404) {
          const result = await res.json();
          if (!res.ok) {
            return { success: false, error: result.error || 'Failed to save settings' };
          }
          const merged = { ...settings, ...cleanPayload };
          setSettings(merged);
          try {
            localStorage.setItem('atlas_cached_settings', JSON.stringify(merged));
          } catch {
            // Ignore storage error
          }
          await saveSettingsToFirestore(merged);
          await refreshData();
          return { success: true };
        }
      }

      const merged = { ...settings, ...cleanPayload };
      await saveSettingsToFirestore(merged);
      try {
        localStorage.setItem('atlas_cached_settings', JSON.stringify(merged));
      } catch {
        // Ignore storage error
      }
      await saveAuditLogToFirestore({
        id: `aud-${Date.now()}`,
        user_id: currentUser?.id || 'usr-wamamaye',
        user_name: currentUser?.fullName || 'Admin',
        action: 'UPDATE_SETTINGS',
        entity_type: 'settings',
        entity_id: 'storefront',
        details: 'Updated storefront identity, address, logo, and frontend settings',
        created_at: nowIso
      }).catch(() => {});
      setSettings(merged);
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
      return { success: false, error: 'Admin sign-in is required to add log entries.' };
    }
    try {
      if (!authToken.startsWith('cloud-session-')) {
        const res = await fetch('/api/reports/audit-logs', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify(data)
        });
        if (res.status !== 404) {
          const result = await res.json();
          if (!res.ok) {
            return { success: false, error: result.error || 'Failed to add log entry' };
          }
          if (result.log) {
            saveAuditLogToFirestore(result.log).catch(() => {});
          }
          return { success: true, log: result.log };
        }
      }

      const cloudLog: AuditLog = {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user_id: currentUser?.id || 'usr-wamamaye',
        user_name: currentUser?.fullName || 'Admin',
        action: data.action,
        entity_type: data.entity_type,
        entity_id: undefined,
        details: data.details,
        created_at: new Date().toISOString()
      };
      await saveAuditLogToFirestore(cloudLog);
      return { success: true, log: cloudLog };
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
      }).catch(() => null);

      if (res && res.ok) {
        const data = await res.json();
        if (data.store) {
          saveWholesaleStoreToFirestore(data.store).catch(() => {});
        }
        await refreshData();
        return true;
      }

      if (!res || res.status === 404) {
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
        await saveWholesaleStoreToFirestore(newStore);
        setWholesaleStores((prev) => [newStore, ...prev]);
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
      return { success: false, error: 'Admin login requires authorized admin username and password.' };
    }
    const fallbackUsers: Record<Exclude<Role, 'admin'>, { id: string; username: string; fullName: string; email: string; phone: string }> = {
      manager: { id: 'usr-manager', username: 'manager', fullName: 'Store Manager', email: 'manager@atlasstore.rw', phone: '0784712373' },
      salesperson: { id: 'usr-sales', username: 'sales', fullName: 'Showroom Cashier', email: 'sales@atlasstore.rw', phone: '0787392648' },
      stockkeeper: { id: 'usr-stock', username: 'stock', fullName: 'Warehouse Keeper', email: 'stock@atlasstore.rw', phone: '0784712373' },
      wholesaler: { id: 'usr-wholesale', username: 'wholesale', fullName: 'Wholesale Partner', email: 'wholesale@atlasstore.rw', phone: '0784712373' },
      customer: { id: 'usr-customer', username: 'customer', fullName: 'Store Customer', email: 'customer@atlasstore.rw', phone: '0784712373' }
    };
    try {
      const res = await fetch('/api/auth/switch-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role })
      });
      if (res.status === 404) {
        const meta = fallbackUsers[role];
        loginStaff(
          { ...meta, role, isActive: true, createdAt: new Date().toISOString() },
          `cloud-staff-${role}-${Date.now()}`
        );
        return { success: true };
      }
      const data = await res.json();
      if (res.ok) {
        loginStaff(data.user, data.token);
        return { success: true };
      }
      return { success: false, error: data.error || 'Role switch failed' };
    } catch {
      const meta = fallbackUsers[role];
      loginStaff(
        { ...meta, role, isActive: true, createdAt: new Date().toISOString() },
        `cloud-staff-${role}-${Date.now()}`
      );
      return { success: true };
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
