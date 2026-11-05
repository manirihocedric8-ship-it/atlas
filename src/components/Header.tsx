import React, { useState } from 'react';
import {
  ShoppingBag,
  Search,
  Phone,
  MapPin,
  Globe,
  ShieldCheck,
  MessageCircle,
  Truck,
  Sparkles,
  User,
  Store,
  Plus,
  Mail
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatRWF, Language } from '../utils/formatters.ts';
import { NotificationBell } from './NotificationBell.tsx';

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
    t,
    cartCount,
    cartTotal,
    setIsCartOpen,
    currentUser,
    setIsStaffModalOpen,
    language,
    setLanguage,
    promotions,
    categories,
    settings,
    setIsWholesaleModalOpen,
    setIsAddProductModalOpen
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const activePromo = promotions.find((p) => p.is_active === 1);

  const phoneDisplay = settings.phone || '0780679799';
  const whatsappNum = (settings.whatsapp || '250780679799').startsWith('250')
    ? (settings.whatsapp || '250780679799').replace(/[^0-9]/g, '')
    : `250${(settings.whatsapp || '0780679799').replace(/^0/, '')}`;

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
      {/* 1. Top Utility Announcement Bar */}
      <div className="bg-[#0F172A] text-slate-300 text-xs py-1.5 px-4 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          {/* Left: Free delivery & Rwanda coverage */}
          <div className="flex items-center gap-2 text-[11px] sm:text-xs">
            <span className="inline-flex items-center gap-1 text-orange-400 font-semibold">
              <Truck className="w-3.5 h-3.5" />
              <span>Same-Day Kigali Delivery</span>
            </span>
            <span className="hidden sm:inline text-slate-500">|</span>
            <span className="hidden sm:inline text-slate-300">
              Free delivery on orders over 100,000 RWF across Gasabo, Kicukiro & Nyarugenge
            </span>
          </div>

          {/* Right: Phone / Call Help, Showroom, Language & Staff */}
          <div className="flex items-center gap-4 text-[11px] sm:text-xs">
            <a
              href="tel:+250780679799"
              className="flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
              title="Call for Help & Inquiries: 0780679799"
            >
              <Phone className="w-3 h-3 text-orange-400" />
              <span>Call / Help:</span>
              <span className="font-mono font-bold text-orange-400">{phoneDisplay}</span>
            </a>

            <span className="text-slate-600 hidden md:inline">|</span>

            <span className="hidden md:flex items-center gap-1 text-slate-300">
              <MapPin className="w-3 h-3 text-emerald-400" />
              <span>CHIC Kigali, Ground Floor</span>
            </span>

            <span className="text-slate-600 hidden lg:inline">|</span>

            {/* Firebase Database Status */}
            <div className="hidden lg:flex items-center gap-1.5 text-[11px] text-emerald-400 font-mono bg-emerald-950/40 border border-emerald-800/40 px-2 py-0.5 rounded">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Firebase: Connected</span>
            </div>

            <span className="text-slate-600">|</span>

            {/* Language Switcher */}
            <div className="flex items-center gap-1 text-[11px]">
              <Globe className="w-3 h-3 text-slate-400" />
              <button
                onClick={() => setLanguage('en')}
                className={`px-1 py-0.5 rounded transition-colors ${
                  language === 'en' ? 'text-orange-400 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                EN
              </button>
              <span className="text-slate-600">/</span>
              <button
                onClick={() => setLanguage('rw')}
                className={`px-1 py-0.5 rounded transition-colors ${
                  language === 'rw' ? 'text-orange-400 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                RW
              </button>
              <span className="text-slate-600">/</span>
              <button
                onClick={() => setLanguage('fr')}
                className={`px-1 py-0.5 rounded transition-colors ${
                  language === 'fr' ? 'text-orange-400 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                FR
              </button>
            </div>

            <span className="text-slate-600">|</span>

            {/* Wholesale Partner Button */}
            <button
              onClick={() => setIsWholesaleModalOpen(true)}
              className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 transition-colors"
              title="Wholesalers and distributors can register their store"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Wholesale Store</span>
            </button>

            <span className="text-slate-600">|</span>

            {/* Quick Add Product Button */}
            <button
              onClick={() => setIsAddProductModalOpen(true)}
              className="text-[11px] text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 transition-colors"
              title="Add a new product to store catalog"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>

            <span className="text-slate-600">|</span>

            {/* User Account / Email Sign In / Admin */}
            {currentUser ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsStaffModalOpen(true)}
                  className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
                  title="View Account Profile"
                >
                  <User className="w-3.5 h-3.5" />
                  <span className="truncate max-w-[110px]">{currentUser.fullName || currentUser.email}</span>
                </button>
                {currentUser.role !== 'customer' && (
                  <button
                    onClick={() => setCurrentView(currentView === 'admin' ? 'store' : 'admin')}
                    className="text-[11px] font-semibold text-orange-400 hover:text-orange-300 flex items-center gap-1 bg-orange-950/60 border border-orange-800/60 px-2 py-0.5 rounded cursor-pointer"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>{currentView === 'admin' ? 'Exit Staff' : 'Dashboard'}</span>
                  </button>
                )}
              </div>
            ) : (
              <button
                onClick={() => setIsStaffModalOpen(true)}
                className="text-[11px] text-slate-300 hover:text-white transition-colors flex items-center gap-1.5 font-bold bg-slate-800/80 hover:bg-slate-700 border border-slate-700/80 px-2 py-0.5 rounded cursor-pointer"
                title="Sign in with Email or Staff login"
              >
                <Mail className="w-3 h-3 text-[#FF5000]" />
                <span>Sign In with Email</span>
              </button>
            )}

            {/* Admin Live Cart Activity Bell */}
            <NotificationBell onOpenDashboard={() => setCurrentView('admin')} />
          </div>
        </div>
      </div>

      {/* 2. Main E-Commerce Shopping Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="flex items-center justify-between gap-4 md:gap-8">
          {/* Brand Logo */}
          <button
            onClick={() => {
              setCurrentView('store');
              setSelectedCategory('all');
              setSearchQuery('');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 text-left shrink-0 group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#EA580C] to-[#F97316] text-white flex items-center justify-center font-extrabold shadow-sm group-hover:scale-105 transition-transform">
              <ShoppingBag className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-xl font-extrabold tracking-tight text-slate-900 group-hover:text-orange-600 transition-colors leading-tight">
                {settings.logo_text || 'ATLAS STORE'}
              </div>
              <div className="text-[10px] uppercase font-bold tracking-widest text-orange-600">
                RWANDA · HOME & APPLIANCES
              </div>
            </div>
          </button>

          {/* Central KiKUU E-Commerce Search Bar */}
          <div className="flex-1 max-w-2xl hidden md:block">
            <div className="flex items-center border-2 border-[#FF5000] rounded-xl overflow-hidden shadow-xs bg-white focus-within:ring-2 focus-within:ring-orange-200 transition-all">
              {/* Category selector within search */}
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-3 py-2.5 bg-slate-50 border-r border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer max-w-[145px] truncate"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              {/* Live search input */}
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search gas cylinders, cookers, blenders, fridges, balances..."
                className="flex-1 px-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none font-medium"
              />

              {/* KiKUU Orange Search Action Button */}
              <button
                type="button"
                onClick={() => {
                  document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-6 py-2.5 bg-[#FF5000] hover:bg-[#E04700] text-white font-bold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Search Store"
              >
                <Search className="w-4 h-4" />
                <span>Search</span>
              </button>
            </div>

            {/* KiKUU Signature Hot Search Keywords */}
            <div className="flex items-center gap-2 mt-1.5 overflow-x-auto scrollbar-none text-[11px] text-slate-500">
              <span className="text-slate-400 font-bold shrink-0">Hot:</span>
              {[
                'Gas Cylinder',
                'Electric Cooker',
                'Blender',
                'Fridge',
                'Balance',
                'Steam Iron',
                'Speaker',
                'TV Stand',
                'Camera',
                'Plastic Chair'
              ].map((term) => (
                <button
                  key={term}
                  onClick={() => {
                    setSearchQuery(term);
                    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`shrink-0 hover:text-[#FF5000] transition-colors cursor-pointer ${
                    searchQuery.toLowerCase() === term.toLowerCase()
                      ? 'text-[#FF5000] font-bold underline'
                      : 'text-slate-600'
                  }`}
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          {/* Right Action Icons: WhatsApp Direct + Shopping Bag */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Direct WhatsApp Ordering Button */}
            <a
              href={`https://wa.me/${whatsappNum}?text=Hello%20Atlas%20Store%2C%20I%20am%20looking%20to%20order%20appliances%20for%20delivery%20in%20Kigali.`}
              target="_blank"
              rel="noreferrer"
              className="hidden lg:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors shadow-2xs"
              title="Order directly via WhatsApp"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="text-left">
                <div className="text-[10px] text-emerald-600 font-medium leading-none">Need Help?</div>
                <div className="font-bold leading-tight">WhatsApp Order</div>
              </div>
            </a>

            {/* Shopping Cart Button with Live Counter & RWF Amount */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-all shadow-sm cursor-pointer group"
              title="View Shopping Cart"
            >
              <div className="relative">
                <ShoppingBag className="w-5 h-5 text-orange-400 group-hover:scale-110 transition-transform" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 w-5 h-5 bg-orange-600 text-white text-[11px] font-bold rounded-full flex items-center justify-center shadow-xs">
                    {cartCount}
                  </span>
                )}
              </div>
              <div className="text-left hidden sm:block">
                <div className="text-[10px] text-slate-400 uppercase font-medium leading-none">
                  {cartCount === 1 ? '1 Item' : `${cartCount} Items`}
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
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cookers, gas, blenders, scales..."
              className="flex-1 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
            />
            <button
              type="button"
              className="px-3.5 py-2 bg-orange-600 text-white text-xs font-semibold"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Department Categories Quick Strip */}
      <nav className="bg-slate-50 border-t border-slate-200 px-4 sm:px-6 lg:px-8 py-2">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 overflow-x-auto scrollbar-none text-xs">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* All Products Tab */}
            <button
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-200'
              }`}
            >
              All Store Products
            </button>

            {/* Category Buttons */}
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setSelectedCategory(c.id);
                  document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === c.id
                    ? 'bg-orange-600 text-white shadow-xs font-bold'
                    : 'text-slate-700 hover:bg-slate-200'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {/* Right link: Today's Special Deals */}
          {activePromo && (
            <a
              href="#deals"
              className="hidden lg:flex items-center gap-1.5 text-orange-700 font-bold hover:text-orange-800 transition-colors shrink-0 bg-orange-100/80 px-2.5 py-1 rounded-md"
            >
              <Sparkles className="w-3.5 h-3.5 text-orange-600" />
              <span>Use Code {activePromo.promo_code} ({activePromo.discount_percent}% Off)</span>
            </a>
          )}
        </div>
      </nav>
    </header>
  );
};
