import React from 'react';
import { useApp } from '../context/AppContext.tsx';

export const Footer: React.FC = () => {
  const { settings, setIsStaffModalOpen } = useApp();

  return (
    <footer className="bg-[#050A14] border-t border-[#162338] text-slate-400 text-xs py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Info */}
          <div className="space-y-3">
            <span className="text-base font-bold text-white tracking-tight">
              {settings.logo_text || 'ATLAS STORE'}
            </span>
            <p className="text-slate-400 text-xs leading-relaxed">
              Rwanda’s premier technology showroom and stock distribution center. Authorized retail, certified warranty support, and corporate IT supply in Kigali.
            </p>
            <div className="text-[11px] text-slate-400">
              TIN: 108922340 · Registered in Rwanda
            </div>
          </div>

          {/* Location & Showroom */}
          <div className="space-y-2">
            <h4 className="font-semibold text-white uppercase tracking-wider text-[11px]">Kigali Showroom</h4>
            <p className="text-slate-400 leading-relaxed">
              {settings.address || 'CHIC Building, Ground Floor, KN 2 St, Nyarugenge, Kigali'}
            </p>
            <p className="text-slate-400">
              {settings.opening_hours || 'Mon – Sat: 08:00 – 20:30'}
            </p>
          </div>

          {/* Contact Details */}
          <div className="space-y-2">
            <h4 className="font-semibold text-white uppercase tracking-wider text-[11px]">Direct Support</h4>
            <div className="space-y-1">
              <div>Phone: <span className="text-white font-mono">{settings.phone || '+250 788 900 100'}</span></div>
              <div>WhatsApp: <span className="text-emerald-400 font-mono">{settings.whatsapp || '+250 788 900 100'}</span></div>
              <div>Email: <span className="text-slate-300 font-mono">{settings.email || 'info@atlasstore.rw'}</span></div>
            </div>
          </div>

          {/* Quick Staff & System Links */}
          <div className="space-y-2">
            <h4 className="font-semibold text-white uppercase tracking-wider text-[11px]">Business Portal</h4>
            <ul className="space-y-1.5 text-slate-400">
              <li>
                <button
                  onClick={() => setIsStaffModalOpen(true)}
                  className="hover:text-white transition-colors"
                >
                  Staff Management Sign-In
                </button>
              </li>
              <li>
                <a href="#catalog" className="hover:text-white transition-colors">
                  Product Availability
                </a>
              </li>
              <li>
                <a href="#about" className="hover:text-white transition-colors">
                  Warranty & Terms
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-white transition-colors">
                  Corporate Procurement
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-[#162338] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-400">
          <div>
            © {new Date().getFullYear()} {settings.business_name || 'Atlas Store Rwanda'}. All rights reserved.
          </div>
          <div className="flex items-center gap-4">
            <span>Prices in Rwandan Francs (RWF)</span>
            <span aria-hidden="true">·</span>
            <span>Kigali, Rwanda</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
