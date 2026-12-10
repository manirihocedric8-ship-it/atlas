import React from 'react';
import {
  ShoppingBag,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  Truck,
  Globe,
  Store,
  Plus,
  Home,
  MessageSquare,
  Award,
  Building2,
  FolderPlus
} from 'lucide-react';
import { useApp, StorePage } from '../context/AppContext.tsx';
import { Language } from '../utils/formatters.ts';

interface FooterProps {
  onNavigatePage?: (page: StorePage) => void;
  onOpenAdmin?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigatePage, onOpenAdmin }) => {
  const {
    settings,
    setIsStaffModalOpen,
    language,
    setLanguage,
    setIsWholesaleModalOpen,
    setIsAddProductModalOpen,
    setIsAddCategoryModalOpen,
    activePage,
    navigateToPage
  } = useApp();

  const handleGoToPage = (page: StorePage) => {
    if (onNavigatePage) {
      onNavigatePage(page);
    } else {
      navigateToPage(page);
    }
  };

  return (
    <footer className="bg-slate-900 text-slate-300 text-xs">
      {/* Utility & Quick Actions Bar (Moved from Top Header) */}
      <div className="bg-[#0F172A] border-b border-slate-800 py-3">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-300">
            <span className="flex items-center gap-1.5 font-medium text-emerald-400">
              <Truck className="w-3.5 h-3.5" />
              <span>Same-Day Kigali Delivery · Express doorstep dispatch</span>
            </span>
            <span className="hidden md:flex items-center gap-1.5 text-slate-300">
              <Phone className="w-3.5 h-3.5 text-orange-400" />
              <span>
                Call: {settings.phone || '0784712373'} / {settings.secondary_phone || '0787392648'}
              </span>
            </span>
            <span className="hidden lg:flex items-center gap-1.5 text-slate-400">
              <MapPin className="w-3.5 h-3.5 text-blue-400" />
              <span>{settings.address || 'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04'}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Switcher */}
            <div className="flex items-center gap-1 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
              <Globe className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="bg-transparent text-slate-200 font-bold text-[11px] focus:outline-none cursor-pointer"
                aria-label="Select Store Language"
              >
                <option value="en" className="bg-slate-900 text-white">EN</option>
                <option value="rw" className="bg-slate-900 text-white">RW</option>
                <option value="fr" className="bg-slate-900 text-white">FR</option>
              </select>
            </div>

            <button
              onClick={() => setIsWholesaleModalOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 font-semibold text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Wholesale Store</span>
            </button>

            <button
              onClick={() => setIsAddCategoryModalOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5 text-orange-400" />
              <span>Add Category</span>
            </button>

            <button
              onClick={() => setIsAddProductModalOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-[#FF5000] hover:bg-[#E04700] text-white font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </div>
        </div>
      </div>

      {/* Upper Footer Benefits Bar */}
      <div className="border-b border-slate-800 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-orange-400 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-white font-bold text-xs">100% Genuine Certified Goods</div>
                <div className="text-slate-400 text-[11px]">Factory-sealed with Rwandan warranty</div>
              </div>
            </div>

            <div className="flex items-center justify-center sm:justify-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-emerald-400 shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-white font-bold text-xs">Flexible Payment in Kigali</div>
                <div className="text-slate-400 text-[11px]">MTN MoMo, Airtel Money, Bank & Cash</div>
              </div>
            </div>

            <div className="flex items-center justify-center sm:justify-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-blue-400 shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <div className="text-white font-bold text-xs">Kigali Showroom & Warehouse</div>
                <div className="text-slate-400 text-[11px]">Cartier Mateus · Legacy Mateus Bldg, F1 Room 04</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Info */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {settings.logo_url ? (
                <img
                  src={settings.logo_url}
                  alt={settings.logo_text || 'Atlas Store Ltd'}
                  className="w-8 h-8 rounded-lg object-contain bg-white p-0.5"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-orange-600 flex items-center justify-center text-white font-bold">
                  <ShoppingBag className="w-4 h-4" />
                </div>
              )}
              <div>
                <span className="text-base font-extrabold text-white tracking-tight block leading-tight">
                  {settings.logo_text || 'ATLAS STORE LTD'}
                </span>
                <span className="text-[10px] font-bold text-orange-400 uppercase tracking-wider">
                  {settings.owner_name || 'Mwizerwa Lambert (Chez Lambert Wamamaye ku Kiranguzo)'}
                </span>
              </div>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              {settings.footer_description ||
                'Rwanda’s premier home, kitchen & commercial equipment retailer. Dedicated to supplying durable appliances, cooking gas, balances, and home essentials with verified warranty support.'}
            </p>
            <div className="text-[11px] text-slate-400 font-mono">
              TIN: {settings.tin_number || '108922340'} · Registered with RRA Rwanda
            </div>
          </div>

          {/* Store Pages Navigation (Moved from Home Screen & Header) */}
          <div className="space-y-2.5">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">Store Pages & Info</h4>
            <ul className="space-y-2 text-slate-300">
              <li>
                <button
                  onClick={() => handleGoToPage('home')}
                  className={`flex items-center gap-2 text-left transition-colors cursor-pointer ${
                    activePage === 'home' ? 'text-orange-400 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Home className="w-3.5 h-3.5 shrink-0" />
                  <span>Home (All Products)</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleGoToPage('guarantee')}
                  className={`flex items-center gap-2 text-left transition-colors cursor-pointer ${
                    activePage === 'guarantee' ? 'text-orange-400 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Award className="w-3.5 h-3.5 shrink-0" />
                  <span>The Atlas Store Guarantee</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleGoToPage('feedback')}
                  className={`flex items-center gap-2 text-left transition-colors cursor-pointer ${
                    activePage === 'feedback' ? 'text-orange-400 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span>Customer Feedback</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleGoToPage('about')}
                  className={`flex items-center gap-2 text-left transition-colors cursor-pointer ${
                    activePage === 'about' ? 'text-orange-400 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Authentic Rwandan Retailer & Showroom</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleGoToPage('contact')}
                  className={`flex items-center gap-2 text-left transition-colors cursor-pointer ${
                    activePage === 'contact' ? 'text-orange-400 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>Customer Care & Direct Message</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Location & Showroom */}
          <div className="space-y-2">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">Kigali Showroom</h4>
            <p className="text-slate-400 leading-relaxed">
              {settings.address || 'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04'}
            </p>
            <p className="text-slate-400">
              {settings.opening_hours || 'Mon – Sat: 08:00 – 20:30 | Sun: 10:00 – 17:00'}
            </p>
            <div className="pt-1 space-y-1 text-[11px]">
              <div className="text-slate-300">
                <span className="text-slate-500">Instagram:</span>{' '}
                <span className="font-semibold text-pink-400">{settings.instagram || 'atlas store ltd'}</span>
              </div>
              <div className="text-slate-300">
                <span className="text-slate-500">X (Twitter):</span>{' '}
                <span className="font-semibold text-sky-400">{settings.x_handle || 'altlas store ltd'}</span>
              </div>
            </div>
            <div className="pt-1 flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-emerald-400 text-[11px] font-medium">Showroom Open Today</span>
            </div>
          </div>

          {/* Contact Details & Staff Portal */}
          <div className="space-y-2.5">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">Customer & Call Help</h4>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <Phone className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                <a
                  href={`tel:+${(settings.phone || '0784712373').startsWith('250') ? (settings.phone || '0784712373').replace(/[^0-9]/g, '') : `250${(settings.phone || '0784712373').replace(/^0/, '').replace(/[^0-9]/g, '')}`}`}
                  className="text-white hover:text-orange-400 font-mono font-bold transition-colors"
                >
                  {settings.phone || '0784712373'}
                </a>
                {(settings.secondary_phone || '0787392648') && (
                  <>
                    <span className="text-slate-500">/</span>
                    <a
                      href={`tel:+250${(settings.secondary_phone || '0787392648').replace(/^0/, '').replace(/[^0-9]/g, '')}`}
                      className="text-white hover:text-orange-400 font-mono font-bold transition-colors"
                    >
                      {settings.secondary_phone || '0787392648'}
                    </a>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 text-emerald-400 text-center font-bold shrink-0">W</span>
                <a
                  href={`https://wa.me/${(settings.whatsapp || settings.phone || '250784712373').startsWith('250') ? (settings.whatsapp || settings.phone || '250784712373').replace(/[^0-9]/g, '') : `250${(settings.whatsapp || settings.phone || '0784712373').replace(/^0/, '').replace(/[^0-9]/g, '')}`}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-400 hover:underline font-mono"
                >
                  WhatsApp: {settings.whatsapp || settings.phone || '0784712373'}
                </a>
              </div>
              <div className="flex items-start gap-2">
                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <a
                    href={`mailto:${settings.email || 'atlasstoreltd@gmail.com'}`}
                    className="block text-slate-300 hover:text-white font-mono transition-colors"
                  >
                    {settings.email || 'atlasstoreltd@gmail.com'}
                  </a>
                  {(settings.secondary_email || 'lambertmwizerwa95@gmail.com') && (
                    <a
                      href={`mailto:${settings.secondary_email || 'lambertmwizerwa95@gmail.com'}`}
                      className="block text-slate-400 hover:text-white font-mono transition-colors"
                    >
                      {settings.secondary_email || 'lambertmwizerwa95@gmail.com'}
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-2">
              {onOpenAdmin && (
                <button
                  onClick={onOpenAdmin}
                  className="px-3 py-1.5 rounded-lg bg-[#FF5000] hover:bg-[#E04700] text-white font-bold text-[11px] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin Panel</span>
                </button>
              )}
              <button
                onClick={() => setIsStaffModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-orange-400 font-semibold text-[11px] transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Staff Inventory Portal</span>
              </button>
            </div>
          </div>
        </div>

        {/* Payment Badges & Copyright */}
        <div className="pt-8 mt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-400">
          <div>
            © {new Date().getFullYear()} {settings.business_name || 'Atlas Store Ltd'} — {settings.owner_name || 'Mwizerwa Lambert'}. All rights reserved. Prices in Rwandan Francs (RWF).
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[10px] uppercase font-bold text-slate-400">
              Payment: {settings.momo_number || '0784712373'} ({settings.momo_name || 'Mwizerwa Lambert / Atlas Store Ltd'})
            </span>
            <span className="px-2 py-0.5 rounded bg-yellow-950 text-yellow-300 border border-yellow-800/60 font-bold text-[10px]">
              MTN MoMo: {settings.momo_number || '0784712373'}
            </span>
            <span className="px-2 py-0.5 rounded bg-red-950 text-red-300 border border-red-800/60 font-bold text-[10px]">
              Airtel Money: {settings.airtel_number || '0784712373'}
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-bold text-[10px]">
              Cash on Delivery
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
