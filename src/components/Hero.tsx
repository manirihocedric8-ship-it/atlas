import React from 'react';
import { Search, ShieldCheck, Truck, CreditCard, Store } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

interface HeroProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onExplore: () => void;
}

export const Hero: React.FC<HeroProps> = ({ searchQuery, setSearchQuery, onExplore }) => {
  const { t, settings } = useApp();

  return (
    <div className="relative overflow-hidden bg-[#070D18] border-b border-[#1E2E48]">
      {/* Background subtle radial illumination */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-[#16233B]/40 blur-3xl pointer-events-none rounded-full" />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Headline, Search, Actions */}
          <div className="lg:col-span-7 space-y-6">
            <div className="text-xs uppercase tracking-wider text-[#E5890A] font-medium">
              Kigali · Retail Showroom & Enterprise Inventory
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight" style={{ textWrap: 'balance' }}>
              Premium Technology, Enterprise Equipment & Guaranteed Local Support
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl font-normal leading-relaxed">
              {settings.tagline || 'Experience Rwanda’s premier showroom for smartphones, creator ultrabooks, studio audio, and enterprise stock management.'}
            </p>

            {/* Live Search Input with Instant Filtering */}
            <div className="pt-2 max-w-xl">
              <div className="relative flex items-center">
                <Search className="absolute left-4 w-5 h-5 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full pl-12 pr-4 py-3.5 bg-[#0F192B] border border-[#233554] rounded-xl text-white placeholder-slate-400 focus:outline-none focus:border-[#E5890A] focus:ring-1 focus:ring-[#E5890A] text-sm transition-all"
                />
              </div>
            </div>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={onExplore}
                className="px-6 py-3 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 font-semibold text-sm transition-all shadow-sm"
              >
                Browse Full Catalog
              </button>
              <a
                href={`https://wa.me/${(settings.whatsapp || '250788900100').replace(/[^0-9]/g, '')}?text=Hello%20Atlas%20Store%2C%20I%20am%20interested%20in%20inquiring%20about%20products%20in%20your%20Kigali%20showroom.`}
                target="_blank"
                rel="noreferrer"
                className="px-6 py-3 rounded-xl bg-[#121E33] hover:bg-[#1A2B48] text-slate-200 border border-[#233554] font-medium text-sm transition-all"
              >
                WhatsApp Inquiry
              </a>
            </div>
          </div>

          {/* Right Column: Hero Visual Showcase */}
          <div className="lg:col-span-5 relative">
            <div className="relative rounded-2xl overflow-hidden border border-[#233554] shadow-2xl bg-[#0F192B] aspect-[4/3] sm:aspect-[16/10] lg:aspect-[4/3]">
              <img
                src="/src/assets/images/hero_storefront_1792661874567.jpg"
                alt="Atlas Store Kigali Showroom interior showcasing premium laptops and smartphones"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070D18]/90 via-[#070D18]/20 to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-4 right-4 text-xs text-slate-200 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-white">CHIC Complex Showroom</div>
                  <div className="text-slate-300">Ground Floor G-12, Nyarugenge</div>
                </div>
                <div className="text-right font-mono text-[#E5890A]">
                  Open 08:00 – 20:30
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4-Item Proof & Trust Strip */}
        <div className="mt-14 pt-8 border-t border-[#1E2E48] grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-[#121E33] text-[#E5890A] shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-white">Official Warranty</div>
              <div className="text-xs text-slate-400">12 Months Rwanda Coverage</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-[#121E33] text-[#E5890A] shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-white">Same-Day Kigali Dispatch</div>
              <div className="text-xs text-slate-400">Gasabo, Kicukiro & Nyarugenge</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-[#121E33] text-[#E5890A] shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-white">MTN MoMo & Airtel</div>
              <div className="text-xs text-slate-400">Merchant Code or Cash</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-[#121E33] text-[#E5890A] shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-white">Walk-in Showroom</div>
              <div className="text-xs text-slate-400">Inspect Before You Buy</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
