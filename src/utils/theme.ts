export type ThemePreset = 'orange' | 'emerald' | 'indigo' | 'slate';

export interface ThemeTokens {
  brandGradient: string;
  brandSubtext: string;
  brandHoverText: string;
  searchBorder: string;
  searchBtn: string;
  announcementBg: string;
  pillActive: string;
  primaryBtn: string;
  badgeSoft: string;
  badgeSolid: string;
  dealsBg: string;
  dealsBorder: string;
  heroBg: string;
  heroBorder: string;
  heroIcon: string;
}

const THEME_MAP: Record<ThemePreset, ThemeTokens> = {
  orange: {
    brandGradient: 'bg-gradient-to-tr from-[#EA580C] to-[#F97316]',
    brandSubtext: 'text-orange-600',
    brandHoverText: 'group-hover:text-orange-600',
    searchBorder: 'border-[#FF5000] focus-within:ring-orange-200',
    searchBtn: 'bg-[#FF5000] hover:bg-[#E04700]',
    announcementBg: 'bg-[#FF5000] text-white',
    pillActive: 'bg-[#FF5000] text-white shadow-sm ring-2 ring-orange-200',
    primaryBtn: 'bg-orange-600 hover:bg-orange-700 text-white',
    badgeSoft: 'bg-orange-100 text-orange-900',
    badgeSolid: 'bg-[#FF5000] text-white',
    dealsBg: 'bg-[#FFF7ED]',
    dealsBorder: 'border-orange-200',
    heroBg: 'bg-[#FFF7ED]',
    heroBorder: 'border-orange-200/80',
    heroIcon: 'text-[#FF5000]'
  },
  emerald: {
    brandGradient: 'bg-gradient-to-tr from-emerald-700 to-emerald-500',
    brandSubtext: 'text-emerald-700',
    brandHoverText: 'group-hover:text-emerald-700',
    searchBorder: 'border-emerald-600 focus-within:ring-emerald-200',
    searchBtn: 'bg-emerald-600 hover:bg-emerald-700',
    announcementBg: 'bg-emerald-700 text-white',
    pillActive: 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-200',
    primaryBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    badgeSoft: 'bg-emerald-100 text-emerald-900',
    badgeSolid: 'bg-emerald-600 text-white',
    dealsBg: 'bg-emerald-50/70',
    dealsBorder: 'border-emerald-200',
    heroBg: 'bg-emerald-50/80',
    heroBorder: 'border-emerald-200',
    heroIcon: 'text-emerald-600'
  },
  indigo: {
    brandGradient: 'bg-gradient-to-tr from-indigo-700 to-indigo-500',
    brandSubtext: 'text-indigo-700',
    brandHoverText: 'group-hover:text-indigo-700',
    searchBorder: 'border-indigo-600 focus-within:ring-indigo-200',
    searchBtn: 'bg-indigo-600 hover:bg-indigo-700',
    announcementBg: 'bg-indigo-700 text-white',
    pillActive: 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-200',
    primaryBtn: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    badgeSoft: 'bg-indigo-100 text-indigo-900',
    badgeSolid: 'bg-indigo-600 text-white',
    dealsBg: 'bg-indigo-50/70',
    dealsBorder: 'border-indigo-200',
    heroBg: 'bg-indigo-50/80',
    heroBorder: 'border-indigo-200',
    heroIcon: 'text-indigo-600'
  },
  slate: {
    brandGradient: 'bg-gradient-to-tr from-slate-900 to-slate-700',
    brandSubtext: 'text-slate-700',
    brandHoverText: 'group-hover:text-slate-700',
    searchBorder: 'border-slate-800 focus-within:ring-slate-300',
    searchBtn: 'bg-slate-900 hover:bg-slate-800',
    announcementBg: 'bg-slate-900 text-white',
    pillActive: 'bg-slate-900 text-white shadow-sm ring-2 ring-slate-300',
    primaryBtn: 'bg-slate-900 hover:bg-slate-800 text-white',
    badgeSoft: 'bg-slate-200 text-slate-900',
    badgeSolid: 'bg-slate-900 text-white',
    dealsBg: 'bg-slate-100',
    dealsBorder: 'border-slate-300',
    heroBg: 'bg-slate-100',
    heroBorder: 'border-slate-200',
    heroIcon: 'text-slate-800'
  }
};

export function getThemeTokens(preset?: string): ThemeTokens {
  if (preset && preset in THEME_MAP) {
    return THEME_MAP[preset as ThemePreset];
  }
  return THEME_MAP.orange;
}
