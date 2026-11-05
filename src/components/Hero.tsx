import React from 'react';
import { Truck, CreditCard, ShieldCheck, Store } from 'lucide-react';

interface HeroProps {
  onExplore?: () => void;
  onSelectCategory?: (catId: string) => void;
}

export const Hero: React.FC<HeroProps> = () => {
  return (
    <div className="bg-[#FFF7ED] border-b border-orange-200/80 py-2.5 px-4 text-xs">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 overflow-x-auto scrollbar-none text-slate-700">
        <div className="flex items-center gap-2 shrink-0">
          <Truck className="w-4 h-4 text-[#FF5000] shrink-0" />
          <span className="font-bold text-slate-900">Same-Day Kigali Dispatch</span>
          <span className="text-slate-500 hidden sm:inline">(2-Hour Express Delivery)</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <CreditCard className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-bold text-slate-900">Pay on Delivery</span>
          <span className="text-slate-500 hidden sm:inline">(MTN MoMo: 0780679799 & Airtel)</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
          <span className="font-bold text-slate-900">100% Genuine Equipment</span>
          <span className="text-slate-500 hidden sm:inline">(12-Month Official Warranty)</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Store className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="font-bold text-slate-900">CHIC Showroom Kigali</span>
          <span className="text-slate-500 hidden sm:inline">(Nyarugenge Ground Floor G-12)</span>
        </div>
      </div>
    </div>
  );
};
