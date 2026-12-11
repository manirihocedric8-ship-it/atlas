import React, { useState, useMemo, useEffect } from 'react';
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
  Flame,
  Sparkles,
  Clock
} from 'lucide-react';
import { getThemeTokens } from './utils/theme.ts';

function isAdminLocation(): boolean {
  if (typeof window === 'undefined') return false;
  const { pathname, hash, search } = window.location;
  if (/^\/(admin(\/.*)?|admin-login|admin\.html|dashboard)\/?$/i.test(pathname)) return true;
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
    t
  } = useApp();

  const theme = getThemeTokens(settings.theme_preset);

  const [currentView, setCurrentView] = useState<'store' | 'admin'>(() =>
    isAdminLocation() ? 'admin' : 'store'
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('featured');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (/^\/(login|signin)\/?$/i.test(window.location.pathname)) {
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
      window.history.replaceState(null, '', '/');
    }
  }, [currentView]);

  // Filter and sort products
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        const query = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !query ||
          p.name.toLowerCase().includes(query) ||
          p.brand.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query) ||
          p.sku.toLowerCase().includes(query);

        const matchesCategory =
          selectedCategory === 'all' || p.category_id === selectedCategory;

        return matchesSearch && matchesCategory;
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.selling_price - b.selling_price;
        if (sortBy === 'price_desc') return b.selling_price - a.selling_price;
        if (sortBy === 'newest') {
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        }
        return (b.is_featured || 0) - (a.is_featured || 0);
      });
  }, [products, searchQuery, selectedCategory, sortBy]);

  // Featured selection for Deals of the Week
  const dealProducts = useMemo(() => {
    return products.filter((p) => p.is_featured === 1).slice(0, 4);
  }, [products]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 flex flex-col font-sans selection:bg-orange-500 selection:text-white">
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
          <section id="catalog" className="py-6 sm:py-8 bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
              {/* Section Title & Sort Controls */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <div className={`hidden items-center gap-1.5 px-3 py-1 rounded-full ${theme.badgeSoft} text-xs font-extrabold uppercase tracking-wider mb-2`}>
                    <Sparkles className={`w-3.5 h-3.5 ${theme.heroIcon}`} />
                    <span>{language === 'en' && settings.catalog_badge ? settings.catalog_badge : t.catalogBadge}</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    {selectedCategory === 'all'
                      ? (language === 'en' && settings.catalog_title ? settings.catalog_title : t.allAppliancesTitle)
                      : categories.find((c) => c.id === selectedCategory)?.name || t.filteredProductsTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    {t.showingLabel} {filteredProducts.length} {filteredProducts.length === 1 ? t.verifiedItem : t.verifiedItems}{' '}
                    {language === 'en' && settings.catalog_subtitle ? `· ${settings.catalog_subtitle}` : `· ${t.catalogSubtitleDefault}`}
                  </p>
                </div>

                {/* Sort dropdown */}
                <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
                  <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 shadow-2xs">
                    <ArrowUpDown className="w-4 h-4 text-slate-500" />
                    <span className="text-xs text-slate-500 font-medium">{t.sortLabel}</span>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                    >
                      <option value="featured">{t.sortFeatured}</option>
                      <option value="price_asc">{t.sortPriceAsc}</option>
                      <option value="price_desc">{t.sortPriceDesc}</option>
                      <option value="newest">{t.sortNewest}</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Category Segmented Quick Filter Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                <button
                  onClick={() => {
                    setSelectedCategory('all');
                    setSearchQuery('');
                  }}
                  className={`px-4 py-2 text-xs font-black rounded-full whitespace-nowrap transition-all cursor-pointer ${
                    selectedCategory === 'all'
                      ? theme.pillActive
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  {t.allProducts} ({products.length})
                </button>
                {categories.map((c) => {
                  const count = products.filter((p) => p.category_id === c.id).length;
                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        setSelectedCategory(c.id);
                        setSearchQuery('');
                      }}
                      className={`px-4 py-2 text-xs font-black rounded-full whitespace-nowrap transition-all cursor-pointer ${
                        selectedCategory === c.id
                          ? theme.pillActive
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                      }`}
                    >
                      {c.name} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Active Search Filter Badge */}
              {searchQuery && (
                <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 text-orange-900 px-3.5 py-1.5 rounded-lg text-xs w-fit">
                  <span>{t.searchingFor} <strong>"{searchQuery}"</strong></span>
                  <button
                    onClick={() => setSearchQuery('')}
                    className="ml-2 font-bold text-orange-700 hover:text-orange-900 underline cursor-pointer"
                  >
                    {t.clearSearch}
                  </button>
                </div>
              )}

              {/* Product Grid */}
              {filteredProducts.length === 0 ? (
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
                        className="px-4 py-2 text-xs font-bold rounded-lg bg-orange-600 text-white hover:bg-orange-700 transition-colors cursor-pointer"
                      >
                        {t.resetCatalog}
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4.5">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onViewDetails={setViewingProduct}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 3. Deals of the Week / Flash Deals Banner */}
          {settings.show_deals_section !== 'false' && dealProducts.length > 0 && (
            <section id="deals" className={`py-10 lg:py-14 ${theme.dealsBg}`}>
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-4">
                  <div>
                    <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${theme.badgeSolid} text-xs font-black uppercase tracking-wider`}>
                      <Flame className="w-3.5 h-3.5 text-amber-300 animate-bounce" />
                      <span>{language === 'en' && settings.deals_badge ? settings.deals_badge : t.dealsBadge}</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1.5">
                      {language === 'en' && settings.deals_title ? settings.deals_title : t.dealsTitle}
                    </h2>
                  </div>

                  <div className={`flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-xl border ${theme.dealsBorder} text-xs font-semibold text-slate-700 shadow-2xs`}>
                    <Clock className={`w-4 h-4 ${theme.heroIcon}`} />
                    <span>{language === 'en' && settings.deals_right_badge ? settings.deals_right_badge : t.dealsRightBadge}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4.5">
                  {dealProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onViewDetails={setViewingProduct}
                    />
                  ))}
                </div>
              </div>
            </section>
          )}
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

      {/* Add & Manage Store Categories Modal (Admin Panel Only) */}
      {currentView === 'admin' && (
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
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}
