import React from 'react';
import { Globe } from 'lucide-react';
import { useApp, StorePage } from '../context/AppContext.tsx';
import { Language } from '../utils/formatters.ts';

interface FooterProps {
  onNavigatePage?: (page: StorePage) => void;
  onOpenAdmin?: () => void;
}

export const Footer: React.FC<FooterProps> = () => {
  const { settings, language, setLanguage, t } = useApp();

  return (
    <footer className="bg-slate-900 text-slate-300 text-xs border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-[11px] text-slate-400 text-center sm:text-left">
          © {new Date().getFullYear()} {settings.business_name || 'Atlas Store Ltd'} — {settings.owner_name || 'Mwizerwa Lambert'}. {t.allRightsReserved}
        </div>

        <div className="flex items-center gap-1.5 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
          <Globe className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
            className="bg-transparent text-slate-200 font-bold text-[11px] focus:outline-none cursor-pointer"
            aria-label="Select Store Language"
          >
            <option value="en" className="bg-slate-900 text-white">English (EN)</option>
            <option value="rw" className="bg-slate-900 text-white">Kinyarwanda (RW)</option>
            <option value="fr" className="bg-slate-900 text-white">Français (FR)</option>
          </select>
        </div>
      </div>
    </footer>
  );
};
