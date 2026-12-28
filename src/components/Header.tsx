import React, { useMemo } from 'react';
import {
  ShoppingCart,
  Search,
  ShieldCheck,
  User,
  Globe
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatRWF } from '../utils/formatters.ts';
import { NotificationBell } from './NotificationBell.tsx';
import { getThemeTokens } from '../utils/theme.ts';
import { buildCategoryTree } from '../utils/categoryTree.ts';
import { resolveAssetUrl } from '../utils/assetUrl.ts';

interface HeaderProps {
  currentView: 'store' | 'admin';
  setCurrentView: (view: 'store' | 'admin') => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  setCurrentView,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory
}) => {
  const {
    cartCount,
    cartTotal,
    setIsCartOpen,
    currentUser,
    setIsStaffModalOpen,
    categories,
    products,
    settings,
    navigateToPage,
    setRequestedAdminTab,
    language,
    setLanguage,
    t
  } = useApp();

  const theme = getThemeTokens(settings.theme_preset);
  const categoryTree = useMemo(
    () => buildCategoryTree(categories, products),
    [categories, products]
  );
  const headerSelectedCategory =
    selectedCategory === 'all'
      ? 'all'
      : categoryTree.parentIdBySubId.get(selectedCategory) || selectedCategory;

  const goHomeAndScrollToCatalog = () => {
    setCurrentView('store');
    navigateToPage('home');
    setTimeout(() => {
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
      {settings.show_announcement === 'true' && settings.announcement_text && (
        <div className={`${theme.announcementBg} py-1.5 px-4 text-center text-[11px] font-bold tracking-wide`}>
          {settings.announcement_text}
        </div>
      )}

      {/* Main E-Commerce Shopping Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3">
        <div className="flex items-center justify-between gap-2 sm:gap-3 md:gap-6 min-w-0">
          {/* Brand Logo */}
          <button
            onClick={() => {
              setCurrentView('store');
              navigateToPage('home');
              setSelectedCategory('all');
              setSearchQuery('');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2 sm:gap-2.5 text-left min-w-0 flex-1 md:flex-initial md:shrink-0 group cursor-pointer"
          >
            <img
              src={resolveAssetUrl(settings.logo_url || '/assets/aistudio/image_6d7a2e61.jpg')}
              alt={settings.logo_text || 'Atlas Store Ltd'}
              className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl object-contain bg-white border border-slate-200 shadow-sm group-hover:scale-105 transition-transform shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className={`text-[15px] sm:text-lg lg:text-xl font-extrabold tracking-tight text-slate-900 ${theme.brandHoverText} transition-colors leading-tight truncate`}>
                {settings.logo_text || 'ATLAS STORE LTD'}
              </div>
              <div className={`text-[10px] uppercase font-bold tracking-normal sm:tracking-widest ${theme.brandSubtext} truncate`}>
                {settings.logo_subtext || 'CHEZ LAMBERT WAMAMAYE KU KIRANGUZO'}
              </div>
            </div>
          </button>

          {/* Central Atlas Store E-Commerce Search Bar */}
          <div className="flex-1 max-w-2xl hidden md:block">
            <div className={`flex items-center border-2 ${theme.searchBorder} rounded-xl overflow-hidden shadow-xs bg-white focus-within:ring-2 transition-all`}>
              {/* Category selector within search (main categories only) */}
              <select
                value={headerSelectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  goHomeAndScrollToCatalog();
                }}
                className="px-3 py-2 bg-slate-50 border-r border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer max-w-[145px] truncate"
              >
                <option value="all">{t.allCategories}</option>
                {categoryTree.mainCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              {/* Live search input */}
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (currentView !== 'store') setCurrentView('store');
                  navigateToPage('home');
                }}
                placeholder={t.searchPlaceholder}
                className="flex-1 px-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none font-medium"
              />

              {/* Search Action Button */}
              <button
                type="button"
                onClick={goHomeAndScrollToCatalog}
                className={`px-5 py-2 ${theme.searchBtn} text-white font-bold text-xs transition-colors flex items-center gap-1.5 cursor-pointer`}
                title={t.searchBtn}
              >
                <Search className="w-4 h-4" />
                <span>{t.searchBtn}</span>
              </button>
            </div>
          </div>

          {/* Right Action Icons: Language Switcher, Account, Notification Bell, WhatsApp & Cart */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Bilingual Switcher: English / Kinyarwanda */}
            <div
              className="flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[12px] sm:text-[11px] font-extrabold"
              role="group"
              aria-label="Language Selector"
            >
              <Globe className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-1 hidden sm:block shrink-0" />
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-1.5 min-h-[34px] sm:min-h-0 rounded-lg transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Switch to English"
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('rw')}
                className={`px-2 py-1.5 min-h-[34px] sm:min-h-0 rounded-lg transition-colors cursor-pointer ${
                  language === 'rw'
                    ? 'bg-[#FF5000] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Hindura mu Kinyarwanda"
              >
                RW
              </button>
            </div>

            {/* Account / Sign In / Admin Page Button */}
            {currentUser ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setIsStaffModalOpen(true)}
                  className={`text-xs font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-2 rounded-xl ${currentView === 'store' ? 'hidden' : 'flex'} items-center gap-1.5 cursor-pointer`}
                  title="View Account Profile"
                >
                  <User className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline truncate max-w-[95px]">
                    {currentUser.fullName || currentUser.email}
                  </span>
                </button>
                <button
                  onClick={() => setCurrentView(currentView === 'admin' ? 'store' : 'admin')}
                  className={`text-xs font-bold text-orange-700 hover:text-orange-800 ${currentView === 'store' ? 'hidden' : 'flex'} items-center gap-1 bg-orange-50 border border-orange-200 px-2.5 py-2 rounded-xl cursor-pointer`}
                  title="Open Admin Panel"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {currentView === 'admin' ? t.storefront : t.adminPanel}
                  </span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setIsStaffModalOpen(true)}
                  className={`text-xs text-slate-700 hover:text-slate-900 transition-colors ${currentView === 'store' ? 'hidden' : 'flex'} items-center gap-1.5 font-bold bg-slate-100 hover:bg-slate-200 border border-slate-200 px-3 py-2 rounded-xl cursor-pointer`}
                  title="Sign in"
                >
                  <User className="w-3.5 h-3.5 text-[#FF5000]" />
                  <span className="hidden sm:inline">{t.signIn}</span>
                </button>
                <button
                  onClick={() => setCurrentView(currentView === 'admin' ? 'store' : 'admin')}
                  className={`text-xs font-bold text-orange-700 hover:text-orange-800 ${currentView === 'store' ? 'hidden' : 'flex'} items-center gap-1 bg-orange-50 hover:bg-orange-100 border border-orange-200 px-2.5 py-2 rounded-xl cursor-pointer transition-colors`}
                  title="Open Admin Panel"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {currentView === 'admin' ? t.storefront : t.adminPanel}
                  </span>
                </button>
              </div>
            )}

            {/* Admin Live Order & Cart Activity Bell */}
            <NotificationBell
              isHidden={currentView === 'store'}
              onOpenDashboard={(tab) => {
                if (tab) setRequestedAdminTab(tab);
                setCurrentView('admin');
              }}
            />

            {/* Shopping Cart Button with Live Counter & RWF Amount */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="flex items-center justify-center gap-2 sm:gap-2.5 min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 px-2.5 sm:px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-all shadow-sm cursor-pointer group shrink-0"
              title={t.cart}
            >
              <div className="relative">
                <ShoppingCart className="w-5 h-5 sm:w-4 sm:h-4 text-orange-400 group-hover:scale-110 transition-transform" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 bg-orange-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-xs">
                    {cartCount}
                  </span>
                )}
              </div>
              <div className="text-left hidden sm:block">
                <div className="text-[10px] text-slate-400 uppercase font-medium leading-none">
                  {cartCount === 1 ? t.itemSingular : `${cartCount} ${t.itemsPlural}`}
                </div>
                <div className="text-xs font-bold text-orange-400 font-mono tabular-nums leading-tight">
                  {cartTotal > 0 ? formatRWF(cartTotal) : '0 RWF'}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar (Visible on mobile viewports) */}
        <div className="mt-2.5 md:hidden">
          <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden bg-white shadow-2xs">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (currentView !== 'store') setCurrentView('store');
                navigateToPage('home');
              }}
              placeholder={t.searchPlaceholder}
              className="flex-1 min-w-0 px-3.5 py-2.5 text-base text-slate-900 placeholder-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={goHomeAndScrollToCatalog}
              aria-label={t.searchBtn}
              className={`px-4 min-h-[44px] flex items-center justify-center ${theme.searchBtn} text-white text-sm font-semibold shrink-0 cursor-pointer`}
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
