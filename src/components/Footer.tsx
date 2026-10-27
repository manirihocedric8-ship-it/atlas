import React from 'react';
import { ShoppingBag, Phone, Mail, MapPin, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export const Footer: React.FC = () => {
  const { settings, setIsStaffModalOpen } = useApp();

  return (
    <footer className="bg-slate-900 text-slate-300 text-xs">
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
                <div className="text-slate-400 text-[11px]">CHIC Building Ground Floor Suite G-12</div>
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
              <div className="w-8 h-8 rounded-lg bg-orange-600 flex items-center justify-center text-white font-bold">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <span className="text-base font-extrabold text-white tracking-tight">
                {settings.logo_text || 'ATLAS STORE'}
              </span>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              Rwanda’s premier home, kitchen & commercial equipment retailer. Dedicated to supplying durable appliances, cooking gas, balances, and home essentials with verified warranty support.
            </p>
            <div className="text-[11px] text-slate-400 font-mono">
              TIN: 108922340 · Registered with RRA Rwanda
            </div>
          </div>

          {/* Location & Showroom */}
          <div className="space-y-2">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">Kigali Showroom</h4>
            <p className="text-slate-400 leading-relaxed">
              {settings.address || 'CHIC Building, Ground Floor Suite G-12, KN 2 St, Nyarugenge, Kigali, Rwanda'}
            </p>
            <p className="text-slate-400">
              {settings.opening_hours || 'Mon – Sat: 08:00 – 20:30 | Sun: 10:00 – 17:00'}
            </p>
            <div className="pt-2 flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-emerald-400 text-[11px] font-medium">Showroom Open Today</span>
            </div>
          </div>

          {/* Contact Details */}
          <div className="space-y-2">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">Customer Support</h4>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-orange-400" />
                <a href={`tel:${settings.phone || '+250788900100'}`} className="text-white hover:text-orange-400 font-mono transition-colors">
                  {settings.phone || '+250 788 900 100'}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 text-emerald-400 text-center font-bold">W</span>
                <a
                  href={`https://wa.me/${(settings.whatsapp || '250788900100').replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-400 hover:underline font-mono"
                >
                  {settings.whatsapp || '+250 788 900 100'}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <a href={`mailto:${settings.email || 'info@atlasstore.rw'}`} className="text-slate-300 hover:text-white font-mono transition-colors">
                  {settings.email || 'info@atlasstore.rw'}
                </a>
              </div>
            </div>
          </div>

          {/* Quick Staff & System Links */}
          <div className="space-y-2">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">Management & Help</h4>
            <ul className="space-y-2 text-slate-400">
              <li>
                <a href="#catalog" className="hover:text-white transition-colors">
                  Browse Full Catalog
                </a>
              </li>
              <li>
                <a href="#about" className="hover:text-white transition-colors">
                  Warranty & Returns Policy
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-white transition-colors">
                  Corporate & Bulk Inquiries
                </a>
              </li>
              <li className="pt-2">
                <button
                  onClick={() => setIsStaffModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-orange-400 font-semibold text-[11px] transition-colors flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Staff Inventory Portal</span>
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Payment Badges & Copyright */}
        <div className="pt-8 mt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-400">
          <div>
            © {new Date().getFullYear()} {settings.business_name || 'Atlas Store Rwanda'}. All rights reserved. Prices in Rwandan Francs (RWF).
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] uppercase font-bold text-slate-500">Accepted Payments:</span>
            <span className="px-2 py-0.5 rounded bg-yellow-950 text-yellow-300 border border-yellow-800/60 font-bold text-[10px]">
              MTN MoMo
            </span>
            <span className="px-2 py-0.5 rounded bg-red-950 text-red-300 border border-red-800/60 font-bold text-[10px]">
              Airtel Money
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
