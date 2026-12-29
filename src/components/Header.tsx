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
import { resolveLogoUrl } from '../utils/assetUrl.ts';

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
    <header className="sticky top-0 z-40 bg-black text-white border-b border-neutral-800 shadow-sm">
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
            className="flex items-center gap-2 sm:gap-3 text-left min-w-0 flex-1 md:flex-initial md:shrink-0 group cursor-pointer"
          >
            <img
              src={resolveLogoUrl(settings.logo_url)}
              alt={settings.logo_text || 'Lambert Wamamaye Shop'}
              className="w-11 h-11 sm:w-14 sm:h-14 rounded-xl object-contain bg-black border border-neutral-800 group-hover:border-red-600/70 transition-all shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className={`text-[15px] sm:text-lg lg:text-xl font-extrabold tracking-tight text-white ${theme.brandHoverText} transition-colors leading-tight truncate`}>
                {settings.logo_text || 'ATLAS STORE LTD'}
              </div>
              <div className={`text-[10px] uppercase font-bold tracking-normal sm:tracking-widest ${theme.brandSubtext} truncate`}>
                {settings.logo_subtext || 'CHEZ LAMBERT WAMAMAYE KU KIRANGUZO'}
              </div>
            </div>
          </button>

          {/* Central E-Commerce Search Bar */}
          <div className="flex-1 max-w-2xl hidden md:block">
            <div className={`flex items-center border-2 ${theme.searchBorder} rounded-xl overflow-hidden shadow-xs bg-white focus-within:ring-2 transition-all`}>
              <select
                value={headerSelectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  goHomeAndScrollToCatalog();
                }}
                className="px-3 py-2 bg-neutral-100 border-r border-neutral-200 text-xs font-semibold text-neutral-800 focus:outline-none cursor-pointer max-w-[145px] truncate"
              >
                <option value="all">{t.allCategories}</option>
                {categoryTree.mainCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (currentView !== 'store') setCurrentView('store');
                  navigateToPage('home');
                }}
                placeholder={t.searchPlaceholder}
                className="flex-1 px-4 py-2 text-xs text-neutral-950 placeholder-neutral-500 bg-white focus:outline-none font-medium"
              />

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

          {/* Right Action Icons: Language Switcher, Account, Notification Bell & Cart */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Bilingual Switcher: English / Kinyarwanda */}
            <div
              className="flex items-center rounded-xl border border-neutral-700 bg-neutral-900 p-0.5 text-[12px] sm:text-[11px] font-extrabold"
              role="group"
              aria-label="Language Selector"
            >
              <Globe className="w-3.5 h-3.5 text-neutral-400 ml-1.5 mr-1 hidden sm:block shrink-0" />
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-1.5 min-h-[34px] sm:min-h-0 rounded-lg transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-white text-black shadow-2xs'
                    : 'text-neutral-300 hover:text-white'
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
                    ? 'bg-[#DC2626] text-white shadow-2xs'
                    : 'text-neutral-300 hover:text-white'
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
                  className={`text-xs font-semibold text-white hover:text-neutral-200 bg-neutral-900 border border-neutral-700 px-2.5 py-2 rounded-xl ${currentView === 'store' ? 'hidden' : 'flex'} items-center gap-1.5 cursor-pointer`}
                  title="View Account Profile"
                >
                  <User className="w-3.5 h-3.5 text-red-500" />
                  <span className="hidden lg:inline truncate max-w-[95px]">
                    {currentUser.fullName || currentUser.email}
                  </span>
                </button>
                <button
                  onClick={() => setCurrentView(currentView === 'admin' ? 'store' : 'admin')}
                  className={`text-xs font-bold text-white hover:bg-red-700 ${currentView === 'store' ? 'hidden' : 'flex'} items-center gap-1 bg-red-600 border border-red-500 px-2.5 py-2 rounded-xl cursor-pointer transition-colors`}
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
                  className={`text-xs text-white hover:bg-neutral-800 transition-colors ${currentView === 'store' ? 'hidden' : 'flex'} items-center gap-1.5 font-bold bg-neutral-900 border border-neutral-700 px-3 py-2 rounded-xl cursor-pointer`}
                  title="Sign in"
                >
                  <User className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span className="hidden sm:inline">{t.signIn}</span>
                </button>
                <button
                  onClick={() => setCurrentView(currentView === 'admin' ? 'store' : 'admin')}
                  className={`text-xs font-bold text-white hover:bg-red-700 ${currentView === 'store' ? 'hidden' : 'flex'} items-center gap-1 bg-red-600 border border-red-500 px-2.5 py-2 rounded-xl cursor-pointer transition-colors`}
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
              className="flex items-center justify-center gap-2 sm:gap-2.5 min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 px-2.5 sm:px-3.5 py-2 rounded-xl bg-white hover:bg-neutral-100 text-black font-semibold text-xs transition-all shadow-sm cursor-pointer group shrink-0"
              title={t.cart}
            >
              <div className="relative">
                <ShoppingCart className="w-5 h-5 sm:w-4 sm:h-4 text-[#DC2626] group-hover:scale-110 transition-transform" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 bg-[#DC2626] text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-xs">
                    {cartCount}
                  </span>
                )}
              </div>
              <div className="text-left hidden sm:block">
                <div className="text-[10px] text-neutral-500 uppercase font-semibold leading-none">
                  {cartCount === 1 ? t.itemSingular : `${cartCount} ${t.itemsPlural}`}
                </div>
                <div className="text-xs font-extrabold text-[#DC2626] font-mono tabular-nums leading-tight">
                  {cartTotal > 0 ? formatRWF(cartTotal) : '0 RWF'}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar (Visible on mobile viewports) */}
        <div className="mt-2.5 md:hidden">
          <div className="flex items-center border border-neutral-700 rounded-xl overflow-hidden bg-white shadow-2xs">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (currentView !== 'store') setCurrentView('store');
                navigateToPage('home');
              }}
              placeholder={t.searchPlaceholder}
              className="flex-1 min-w-0 px-3.5 py-2.5 text-base text-neutral-950 placeholder-neutral-500 bg-white focus:outline-none"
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
