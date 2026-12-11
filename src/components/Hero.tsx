import React from 'react';
import { Truck, CreditCard, ShieldCheck, Store } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { getThemeTokens } from '../utils/theme.ts';

interface HeroProps {
  onExplore?: () => void;
  onSelectCategory?: (catId: string) => void;
}

export const Hero: React.FC<HeroProps> = () => {
  const { settings, language, t } = useApp();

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
            {language === 'en' && settings.feature_1_title ? settings.feature_1_title : t.feature1Title}
          </span>
          <span className="text-slate-500 hidden sm:inline">
            {language === 'en' && settings.feature_1_sub ? settings.feature_1_sub : t.feature1Sub}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <CreditCard className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-bold text-slate-900">
            {language === 'en' && settings.feature_2_title ? settings.feature_2_title : t.feature2Title}
          </span>
          <span className="text-slate-500 hidden sm:inline">
            {language === 'en' && settings.feature_2_sub ? settings.feature_2_sub : t.feature2Sub}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ShieldCheck className={`w-4 h-4 ${theme.heroIcon} shrink-0`} />
          <span className="font-bold text-slate-900">
            {language === 'en' && settings.feature_3_title ? settings.feature_3_title : t.feature3Title}
          </span>
          <span className="text-slate-500 hidden sm:inline">
            {language === 'en' && settings.feature_3_sub ? settings.feature_3_sub : t.feature3Sub}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Store className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="font-bold text-slate-900">
            {language === 'en' && settings.feature_4_title ? settings.feature_4_title : t.feature4Title}
          </span>
          <span className="text-slate-500 hidden sm:inline">
            {language === 'en' && settings.feature_4_sub ? settings.feature_4_sub : t.feature4Sub}
          </span>
        </div>
      </div>
    </div>
  );
};
