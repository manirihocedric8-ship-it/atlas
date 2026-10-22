import React from 'react';
import { ShoppingBag, ShieldCheck, Globe } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { Language } from '../utils/formatters.ts';

interface HeaderProps {
  currentView: 'store' | 'admin';
  setCurrentView: (view: 'store' | 'admin') => void;
}

export const Header: React.FC<HeaderProps> = ({ currentView, setCurrentView }) => {
  const {
    t,
    cartCount,
    setIsCartOpen,
    currentUser,
    setIsStaffModalOpen,
    language,
    setLanguage,
    promotions,
    settings
  } = useApp();

  const activePromo = promotions.find((p) => p.is_active === 1);

  return (
    <header className="sticky top-0 z-40 bg-[#070D18]/95 backdrop-blur border-b border-[#1E2E48]">
      {/* Optional Slim Dismissible Promotional Announcement Banner */}
      {activePromo && currentView === 'store' && (
        <div className="bg-[#121E33] border-b border-[#233554] text-xs text-slate-300 py-1.5 px-4 text-center">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2">
            <span className="font-medium text-[#E5890A]">{activePromo.title}</span>
            {activePromo.promo_code && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-slate-400">Use code: <strong className="text-white font-mono">{activePromo.promo_code}</strong> for {activePromo.discount_percent}% off</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Main Top Navigation: Strict 3-Zone Contract */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark (Single Text Element) */}
        <button
          onClick={() => setCurrentView('store')}
          className="text-xl font-bold tracking-tight text-white hover:text-slate-200 transition-colors whitespace-nowrap shrink-0 text-left"
        >
          {settings.logo_text || 'ATLAS STORE'}
        </button>

        {/* Zone 2: 4–5 concise single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <a
            href="#catalog"
            onClick={(e) => {
              if (currentView !== 'store') {
                e.preventDefault();
                setCurrentView('store');
                setTimeout(() => document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' }), 50);
              }
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {t.catalog}
          </a>
          <a
            href="#featured"
            onClick={(e) => {
              if (currentView !== 'store') {
                e.preventDefault();
                setCurrentView('store');
                setTimeout(() => document.getElementById('featured')?.scrollIntoView({ behavior: 'smooth' }), 50);
              }
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {t.featured}
          </a>
          <a
            href="#about"
            onClick={(e) => {
              if (currentView !== 'store') {
                e.preventDefault();
                setCurrentView('store');
                setTimeout(() => document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' }), 50);
              }
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {t.about}
          </a>
          <a
            href="#contact"
            onClick={(e) => {
              if (currentView !== 'store') {
                e.preventDefault();
                setCurrentView('store');
                setTimeout(() => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' }), 50);
              }
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {t.contact}
          </a>

          {/* Clean Segmented Language Switcher */}
          <div className="flex items-center gap-1 bg-[#101A2C] border border-[#233554] rounded-md p-0.5 text-xs">
            <Globe className="w-3 h-3 text-slate-400 ml-1.5 mr-0.5" />
            <button
              onClick={() => setLanguage('en')}
              className={`px-2 py-0.5 rounded transition-colors whitespace-nowrap ${
                language === 'en' ? 'bg-[#1E2E48] text-white font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              EN
            </button>
            <button
              onClick={() => setLanguage('rw')}
              className={`px-2 py-0.5 rounded transition-colors whitespace-nowrap ${
                language === 'rw' ? 'bg-[#1E2E48] text-white font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              RW
            </button>
            <button
              onClick={() => setLanguage('fr')}
              className={`px-2 py-0.5 rounded transition-colors whitespace-nowrap ${
                language === 'fr' ? 'bg-[#1E2E48] text-white font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              FR
            </button>
          </div>
        </nav>

        {/* Zone 3: 1 Primary Action (Cart Drawer or Staff Switcher) */}
        <div className="flex items-center gap-3 shrink-0">
          {currentUser ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentView(currentView === 'admin' ? 'store' : 'admin')}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#E5890A] text-slate-950 hover:bg-[#F59E0B] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 shadow-sm"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {currentView === 'admin' ? 'View Storefront' : 'Staff Dashboard'}
              </button>
              <button
                onClick={() => setIsStaffModalOpen(true)}
                className="text-xs text-slate-400 hover:text-white px-2 py-1.5 transition-colors whitespace-nowrap"
                title="Switch Staff Role / Sign out"
              >
                {currentUser.role.toUpperCase()}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsStaffModalOpen(true)}
                className="text-xs text-slate-400 hover:text-white px-2.5 py-1.5 transition-colors whitespace-nowrap"
              >
                {t.staffPortal}
              </button>
              <button
                onClick={() => setIsCartOpen(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#16233B] hover:bg-[#1E2E48] border border-[#2B3E60] rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
              >
                <ShoppingBag className="w-4 h-4 text-[#E5890A]" />
                <span>{t.cart}</span>
                {cartCount > 0 && (
                  <span className="font-mono text-xs bg-[#E5890A] text-slate-950 font-bold px-1.5 py-0.2 rounded-sm ml-0.5">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
