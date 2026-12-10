import React from 'react';
import { Truck, CreditCard, ShieldCheck, Store } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { getThemeTokens } from '../utils/theme.ts';

interface HeroProps {
  onExplore?: () => void;
  onSelectCategory?: (catId: string) => void;
}

export const Hero: React.FC<HeroProps> = () => {
  const { settings } = useApp();

  if (settings.show_features_banner === 'false') {
    return null;
  }

  const theme = getThemeTokens(settings.theme_preset);

  return (
    <div className={`${theme.heroBg} border-t border-b ${theme.heroBorder} py-3 px-4 text-xs`}>
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 overflow-x-auto scrollbar-none text-slate-700">
        <div className="flex items-center gap-2 shrink-0">
          <Truck className={`w-4 h-4 ${theme.heroIcon} shrink-0`} />
          <span className="font-bold text-slate-900">
            {settings.feature_1_title || 'Same-Day Kigali Dispatch'}
          </span>
          <span className="text-slate-500 hidden sm:inline">
            {settings.feature_1_sub || '(2-Hour Express Delivery)'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <CreditCard className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-bold text-slate-900">
            {settings.feature_2_title || 'Pay on Delivery'}
          </span>
          <span className="text-slate-500 hidden sm:inline">
            {settings.feature_2_sub || '(MTN MoMo: 0784712373 / 0787392648)'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ShieldCheck className={`w-4 h-4 ${theme.heroIcon} shrink-0`} />
          <span className="font-bold text-slate-900">
            {settings.feature_3_title || '100% Genuine Equipment'}
          </span>
          <span className="text-slate-500 hidden sm:inline">
            {settings.feature_3_sub || '(12-Month Official Warranty)'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Store className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="font-bold text-slate-900">
            {settings.feature_4_title || 'Mateus Showroom Kigali'}
          </span>
          <span className="text-slate-500 hidden sm:inline">
            {settings.feature_4_sub || '(Cartier Mateus · Legacy Mateus Bldg F1 Room 04)'}
          </span>
        </div>
      </div>
    </div>
  );
};
