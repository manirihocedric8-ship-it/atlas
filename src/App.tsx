import React, { useState, useMemo, useEffect, useRef } from 'react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { Header } from './components/Header.tsx';
import { ProductCard } from './components/ProductCard.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { ReceiptModal } from './components/ReceiptModal.tsx';
import { StorePages } from './components/StorePages.tsx';
import { Footer } from './components/Footer.tsx';
import { StaffLoginModal } from './components/StaffLoginModal.tsx';
import { AdminDashboard } from './components/admin/AdminDashboard.tsx';
import { AddCategoryModal } from './components/AddCategoryModal.tsx';
import { LiveCartNotificationToast } from './components/LiveCartNotificationToast.tsx';
import { LiveOrderNotificationToast } from './components/LiveOrderNotificationToast.tsx';
import {
  ArrowUpDown,
  Sparkles,
  ChevronDown,
  Check,
  AlertTriangle,
  X,
  Shuffle
} from 'lucide-react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { getThemeTokens } from './utils/theme.ts';
import { buildCategoryTree } from './utils/categoryTree.ts';
import { isAdminAuthorized } from './services/authService.ts';
import {
  AUTO_RESHUFFLE_INTERVAL_MS,
  createFreshShuffleSeed,
  mixProductsAcrossCategories,
  readPreviousTopProductIds,
  rememberTopProductIds
} from './utils/productShuffle.ts';

function isAdminLocation(): boolean {
  if (typeof window === 'undefined') return false;
  const { pathname, hash, search } = window.location;
  if (/(?:^|\/)(admin(\/.*)?|admin-login|admin\.html|dashboard)\/?$/i.test(pathname)) return true;
  if (/^#\/?(admin|admin-login|dashboard)\b/i.test(hash)) return true;
  const params = new URLSearchParams(search);
  const view = (params.get('view') || params.get('page') || '').toLowerCase();
  return view === 'admin' || params.has('admin');
}

const MainAppContent: React.FC = () => {
  const {
    products,
    categories,
    settings,
    viewingProduct,
    setViewingProduct,
    completedOrder,
    setCompletedOrder,
    isAddCategoryModalOpen,
    setIsAddCategoryModalOpen,
    setIsStaffModalOpen,
    activePage,
    navigateToPage,
    setRequestedAdminTab,
    language,
    t,
    isLoading,
    currentUser,
    authToken,
    isPasswordRecovery
  } = useApp();

  const theme = getThemeTokens(settings.theme_preset);

  const [currentView, setCurrentView] = useState<'store' | 'admin'>(() =>
    isAdminLocation() ? 'admin' : 'store'
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [openCategoryMenuId, setOpenCategoryMenuId] = useState<string | null>(null);
  const categoryBarRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('mixed');
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => createFreshShuffleSeed());
  const [avoidLeadingIds, setAvoidLeadingIds] = useState<string[]>(() =>
    readPreviousTopProductIds()
  );
  const [visibleCount, setVisibleCount] = useState<number>(24);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);

  const reshuffleCatalog = (currentVisibleTopIds?: string[]) => {
    if (currentVisibleTopIds && currentVisibleTopIds.length > 0) {
      setAvoidLeadingIds(currentVisibleTopIds);
    } else {
      setAvoidLeadingIds(readPreviousTopProductIds());
    }
    setShuffleSeed((prev) => createFreshShuffleSeed(prev));
    setSortBy('mixed');
  };

  useEffect(() => {
    setVisibleCount(24);
  }, [selectedCategory, searchQuery, sortBy]);

  // Periodically remix homepage product order when user is idle near the top (never disrupts active browsing)
  useEffect(() => {
    if (currentView !== 'store' || activePage !== 'home' || sortBy !== 'mixed') return;
    const timer = window.setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        !viewingProduct &&
        !searchQuery.trim() &&
        window.scrollY < 200
      ) {
        setAvoidLeadingIds(readPreviousTopProductIds());
        setShuffleSeed((prev) => createFreshShuffleSeed(prev));
      }
    }, AUTO_RESHUFFLE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [currentView, activePage, sortBy, viewingProduct, searchQuery]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    if (isPasswordRecovery) {
      setCurrentView('admin');
    }
  }, [isPasswordRecovery]);

  const categoryTree = useMemo(
    () => buildCategoryTree(categories, products),
    [categories, products]
  );

  useEffect(() => {
    if (!openCategoryMenuId) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (categoryBarRef.current && !categoryBarRef.current.contains(e.target as Node)) {
        setOpenCategoryMenuId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenCategoryMenuId(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openCategoryMenuId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (/(?:^|\/)(login|signin)\/?$/i.test(window.location.pathname) || /^#\/?(login|signin)\b/i.test(window.location.hash)) {
      setIsStaffModalOpen(true);
    }
    const syncFromLocation = () => {
      setCurrentView(isAdminLocation() ? 'admin' : 'store');
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, [setIsStaffModalOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (currentView === 'admin') {
      if (!isAdminLocation()) {
        window.history.replaceState(null, '', '#admin');
      }
    } else if (isAdminLocation()) {
      const url = new URL(window.location.href);
      url.hash = '';
      url.searchParams.delete('admin');
      if (url.searchParams.get('view')?.toLowerCase() === 'admin') url.searchParams.delete('view');
      if (url.searchParams.get('page')?.toLowerCase() === 'admin') url.searchParams.delete('page');
      const cleanedPath = url.pathname.replace(/\/(admin(\/.*)?|admin-login|admin\.html|dashboard)\/?$/i, '/') || '/';
      window.history.replaceState(null, '', `${cleanedPath}${url.search}`);
    }
  }, [currentView]);

  // Filter and sort/mix products (main category includes its nested subcategories)
  const filteredProducts = useMemo(() => {
    const allowedCategoryIds =
      selectedCategory === 'all'
        ? null
        : new Set(categoryTree.memberIdsById.get(selectedCategory) || [selectedCategory]);

    const query = searchQuery.toLowerCase().trim();
    const matched = products.filter((p) => {
      const matchesSearch =
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.brand.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        p.sku.toLowerCase().includes(query);

      const matchesCategory =
        !allowedCategoryIds || allowedCategoryIds.has(p.category_id);

      return matchesSearch && matchesCategory;
    });

    if (sortBy === 'price_asc') {
      return [...matched].sort((a, b) => a.selling_price - b.selling_price);
    }
    if (sortBy === 'price_desc') {
      return [...matched].sort((a, b) => b.selling_price - a.selling_price);
    }
    if (sortBy === 'newest') {
      return [...matched].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    if (sortBy === 'featured') {
      return [...matched].sort((a, b) => (b.is_featured || 0) - (a.is_featured || 0));
    }

    // Default 'mixed' mode: interleave all available categories in a fair random order
    return mixProductsAcrossCategories(
      matched,
      shuffleSeed,
      (p) =>
        selectedCategory === 'all'
          ? categoryTree.parentIdBySubId.get(p.category_id) || p.category_id || 'uncategorized'
          : p.category_id || 'uncategorized',
      avoidLeadingIds
    );
  }, [products, searchQuery, selectedCategory, sortBy, categoryTree, shuffleSeed, avoidLeadingIds]);

  // Remember leading homepage products so the next refresh surfaces a different opening mix
  useEffect(() => {
    if (sortBy === 'mixed' && selectedCategory === 'all' && !searchQuery.trim() && filteredProducts.length > 0) {
      rememberTopProductIds(filteredProducts, 8);
    }
  }, [filteredProducts, sortBy, selectedCategory, searchQuery]);

  const activeParentId =
    selectedCategory === 'all'
      ? null
      : categoryTree.parentIdBySubId.get(selectedCategory) || null;
  const activeSubcategory = useMemo(() => {
    if (!activeParentId) return null;
    const parent = categoryTree.mainCategories.find((m) => m.id === activeParentId);
    return parent?.subcategories.find((s) => s.id === selectedCategory) || null;
  }, [activeParentId, categoryTree, selectedCategory]);

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F8FAFC] text-slate-800 flex flex-col font-sans selection:bg-red-500 selection:text-white">
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 bg-amber-50 border-b border-amber-300 text-amber-950 px-4 py-2.5 text-xs flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Google Maps quota or billing limit was reached. You can continue checkout smoothly using manual address selection.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMapsQuotaExceeded(false)}
            className="p-1 rounded hover:bg-amber-200/60 text-amber-900 cursor-pointer"
            aria-label="Dismiss map warning"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 1. Streamlined Header with Search, Auth, Notifications & Cart */}
      <Header
        currentView={currentView}
        setCurrentView={setCurrentView}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
      />

      {/* View Switcher: Storefront vs Admin Management System */}
      {currentView === 'admin' ? (
        <AdminDashboard onBackToStore={() => setCurrentView('store')} />
      ) : activePage !== 'home' ? (
        <main className="flex-1">
          <StorePages />
        </main>
      ) : (
        <main className="flex-1">
          {/* 2. PROMINENT PRODUCT CATALOG DIRECTLY ON HOMEPAGE */}
          <section id="catalog" className="py-5 sm:py-8 bg-white border-b border-neutral-200">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-5 sm:space-y-6">
              {/* Section Title & Sort Controls */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4">
                <div className="min-w-0">
                  <div className={`hidden items-center gap-1.5 px-3 py-1 rounded-full ${theme.badgeSoft} text-xs font-extrabold uppercase tracking-wider mb-2`}>
                    <Sparkles className={`w-3.5 h-3.5 ${theme.heroIcon}`} />
                    <span>{language === 'en' && settings.catalog_badge ? settings.catalog_badge : t.catalogBadge}</span>
                  </div>
                  <h2 className="text-[22px] sm:text-3xl font-extrabold text-neutral-950 tracking-tight break-words">
                    {selectedCategory === 'all'
                      ? (language === 'en' && settings.catalog_title ? settings.catalog_title : t.allAppliancesTitle)
                      : categories.find((c) => c.id === selectedCategory)?.name || t.filteredProductsTitle}
                  </h2>
                </div>

                {/* Sort & Shuffle controls */}
                <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
                  <button
                    type="button"
                    onClick={() => reshuffleCatalog(filteredProducts.slice(0, 8).map((p) => p.id))}
                    className="inline-flex items-center gap-1.5 bg-neutral-950 hover:bg-[#DC2626] text-white px-3.5 py-2.5 sm:py-2 rounded-xl text-[13px] sm:text-xs font-bold shadow-2xs min-h-[42px] sm:min-h-0 transition-colors cursor-pointer"
                    title={t.shuffleLabel}
                  >
                    <Shuffle className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.shuffleLabel}</span>
                  </button>
                  <div className="flex items-center gap-2 bg-neutral-50 px-3 py-2.5 sm:py-2 rounded-xl border border-neutral-200 shadow-2xs min-h-[42px] sm:min-h-0">
                    <ArrowUpDown className="w-4 h-4 text-neutral-600 shrink-0" />
                    <span className="text-[13px] sm:text-xs text-neutral-600 font-medium">{t.sortLabel}</span>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="text-[14px] sm:text-xs font-bold text-neutral-950 bg-transparent focus:outline-none cursor-pointer"
                    >
                      <option value="mixed">{t.sortMixed}</option>
                      <option value="featured">{t.sortFeatured}</option>
                      <option value="price_asc">{t.sortPriceAsc}</option>
                      <option value="price_desc">{t.sortPriceDesc}</option>
                      <option value="newest">{t.sortNewest}</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Main Category Buttons (up to 6) with nested subcategory dropdowns */}
              <div
                ref={categoryBarRef}
                className="flex flex-wrap items-center gap-1.5 sm:gap-2 pb-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSearchQuery('');
                    setOpenCategoryMenuId(null);
                  }}
                  className={`px-3.5 sm:px-4 py-2 min-h-[38px] sm:min-h-0 text-[13px] sm:text-xs font-black rounded-full transition-all cursor-pointer ${
                    selectedCategory === 'all'
                      ? theme.pillActive
                      : 'bg-neutral-100 text-neutral-900 hover:bg-black hover:text-white border border-neutral-200'
                  }`}
                >
                  {t.allProducts}
                </button>
                {categoryTree.mainCategories.map((main) => {
                  const hasSubs = main.subcategories.length > 0;
                  const isMainSelected = selectedCategory === main.id;
                  const isSubSelected = activeParentId === main.id;
                  const isActive = isMainSelected || isSubSelected;
                  const isOpen = openCategoryMenuId === main.id;

                  return (
                    <div key={main.id} className="relative">
                      <button
                        type="button"
                        aria-haspopup={hasSubs ? 'menu' : undefined}
                        aria-expanded={hasSubs ? isOpen : undefined}
                        onClick={() => {
                          if (hasSubs) {
                            setOpenCategoryMenuId((prev) => (prev === main.id ? null : main.id));
                          } else {
                            setSelectedCategory(main.id);
                            setSearchQuery('');
                            setOpenCategoryMenuId(null);
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[38px] sm:min-h-0 text-[13px] sm:text-xs font-black rounded-full transition-all cursor-pointer ${
                          isActive
                            ? theme.pillActive
                            : 'bg-neutral-100 text-neutral-900 hover:bg-black hover:text-white border border-neutral-200'
                        }`}
                      >
                        <span>{main.name}</span>
                        {hasSubs && (
                          <ChevronDown
                            className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        )}
                      </button>

                      {hasSubs && isOpen && (
                        <div
                          role="menu"
                          className="absolute left-0 top-full mt-2 z-30 min-w-[210px] max-w-[calc(100vw-1.5rem)] rounded-xl bg-white border border-slate-200 shadow-lg py-1.5"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setSelectedCategory(main.id);
                              setSearchQuery('');
                              setOpenCategoryMenuId(null);
                            }}
                            className={`w-full px-3.5 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 text-left text-[14px] sm:text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isMainSelected
                                ? 'bg-red-50 text-red-700 font-extrabold'
                                : 'text-slate-800 hover:bg-slate-50 font-bold'
                            }`}
                          >
                            <span className="truncate">
                              {language === 'rw' ? `Byose muri ${main.name}` : `All ${main.name}`}
                            </span>
                            {isMainSelected && (
                              <Check className="w-3.5 h-3.5 shrink-0 text-red-600" />
                            )}
                          </button>

                          <div className="my-1 border-t border-slate-100" />

                          {main.subcategories.map((sub) => {
                            const isThisSubActive = selectedCategory === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setSelectedCategory(sub.id);
                                  setSearchQuery('');
                                  setOpenCategoryMenuId(null);
                                }}
                                className={`w-full px-3.5 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 text-left text-[14px] sm:text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                  isThisSubActive
                                    ? 'bg-red-50 text-red-700 font-extrabold'
                                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                                }`}
                              >
                                <span className="truncate">{sub.name}</span>
                                {isThisSubActive && (
                                  <Check className="w-3.5 h-3.5 shrink-0 text-red-600" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Active Search / Subcategory Filter Badges */}
              {(searchQuery || activeSubcategory) && (
                <div className="flex flex-wrap items-center gap-2">
                  {activeSubcategory && (
                    <div className="flex items-center gap-2 bg-slate-100 border border-slate-200 text-slate-800 px-3 py-1.5 rounded-lg text-xs w-fit">
                      <span>
                        <strong>{activeSubcategory.name}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(activeSubcategory.parentId)}
                        className="ml-1 font-bold text-slate-600 hover:text-slate-900 underline cursor-pointer"
                      >
                        {t.clearSearch || 'Clear'}
                      </button>
                    </div>
                  )}
                  {searchQuery && (
                    <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-900 px-3.5 py-1.5 rounded-lg text-xs w-fit">
                      <span>{t.searchingFor} <strong>"{searchQuery}"</strong></span>
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="ml-2 font-bold text-red-700 hover:text-red-900 underline cursor-pointer"
                      >
                        {t.clearSearch}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Product Grid */}
              {isLoading && products.length === 0 ? (
                <div className="grid grid-cols-1 min-[350px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4.5">
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-white overflow-hidden animate-pulse"
                    >
                      <div className="aspect-square w-full bg-slate-100" />
                      <div className="p-3 space-y-2">
                        <div className="h-2.5 w-16 bg-slate-200 rounded" />
                        <div className="h-3.5 w-full bg-slate-200 rounded" />
                        <div className="h-3.5 w-2/3 bg-slate-200 rounded" />
                        <div className="pt-2 border-t border-slate-100 h-5 w-24 bg-slate-200 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="py-16 px-4 text-center space-y-3 bg-slate-50 rounded-2xl border border-slate-200 shadow-2xs">
                  {products.length === 0 ? (
                    <>
                      <p className="text-slate-900 text-base font-extrabold">{t.emptyInventoryTitle}</p>
                      <p className="text-slate-500 text-xs sm:text-sm max-w-md mx-auto">
                        {t.emptyInventoryDesc}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-slate-600 text-sm font-medium">{t.noFilterMatch}</p>
                      <button
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedCategory('all');
                        }}
                        className="px-4 py-2 text-xs font-bold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors cursor-pointer"
                      >
                        {t.resetCatalog}
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 min-[350px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4.5">
                    {filteredProducts.slice(0, visibleCount).map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onViewDetails={setViewingProduct}
                      />
                    ))}
                  </div>
                  {filteredProducts.length > visibleCount && (
                    <div className="flex justify-center pt-2">
                      <button
                        type="button"
                        onClick={() => setVisibleCount((prev) => prev + 24)}
                        className="px-6 py-3 min-h-[46px] sm:min-h-0 sm:py-2.5 rounded-xl bg-slate-900 hover:bg-[#DC2626] text-white text-[14px] sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
                      >
                        Load More Products ({filteredProducts.length - visibleCount} remaining)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </main>
      )}

      {/* Slide-over Cart & Checkout Drawer */}
      <CartDrawer />

      {/* Product Detail Modal (PDP) */}
      <ProductDetailModal
        product={viewingProduct}
        onClose={() => setViewingProduct(null)}
      />

      {/* Printable Receipt Modal */}
      <ReceiptModal
        order={completedOrder}
        onClose={() => setCompletedOrder(null)}
      />

      {/* Staff Login & RBAC Modal */}
      <StaffLoginModal
        onOpenDashboard={() => setCurrentView('admin')}
      />

      {/* Add & Manage Store Categories Modal (Authorized Admins Only) */}
      {currentView === 'admin' && isAdminAuthorized(currentUser) && authToken && (
        <AddCategoryModal
          isOpen={isAddCategoryModalOpen}
          onClose={() => setIsAddCategoryModalOpen(false)}
        />
      )}

      {/* Real-time Order & Cart Notifications for Admin & Shoppers */}
      <LiveOrderNotificationToast
        onOpenOrderTracker={() => {
          setRequestedAdminTab('tracker');
          setCurrentView('admin');
        }}
      />
      <LiveCartNotificationToast />

      {/* Footer with moved Utility Bar & Store Pages Navigation */}
      <Footer
        onNavigatePage={(page) => {
          setCurrentView('store');
          navigateToPage(page);
        }}
        onOpenAdmin={() => {
          setCurrentView('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
};

export default function App() {
  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

  if (mapsApiKey) {
    return (
      <APIProvider apiKey={mapsApiKey} language="en" region="RW">
        <AppProvider>
          <MainAppContent />
        </AppProvider>
      </APIProvider>
    );
  }

  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}
