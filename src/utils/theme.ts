export type ThemePreset = 'red' | 'orange' | 'emerald' | 'indigo' | 'slate';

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

const BLACK_RED_WHITE_THEME: ThemeTokens = {
  brandGradient: 'bg-gradient-to-tr from-[#991B1B] to-[#DC2626]',
  brandSubtext: 'text-red-500',
  brandHoverText: 'group-hover:text-red-500',
  searchBorder: 'border-[#DC2626] focus-within:ring-red-500/30',
  searchBtn: 'bg-[#DC2626] hover:bg-[#B91C1C]',
  announcementBg: 'bg-[#DC2626] text-white',
  pillActive: 'bg-[#DC2626] text-white shadow-sm ring-2 ring-red-200',
  primaryBtn: 'bg-[#DC2626] hover:bg-[#B91C1C] text-white',
  badgeSoft: 'bg-red-50 text-red-900',
  badgeSolid: 'bg-[#DC2626] text-white',
  dealsBg: 'bg-neutral-50',
  dealsBorder: 'border-neutral-200',
  heroBg: 'bg-neutral-950 text-white',
  heroBorder: 'border-neutral-800',
  heroIcon: 'text-[#DC2626]'
};

const THEME_MAP: Record<ThemePreset, ThemeTokens> = {
  red: BLACK_RED_WHITE_THEME,
  // Map legacy saved 'orange' preset to the new Black, Red & White brand palette
  orange: BLACK_RED_WHITE_THEME,
  emerald: {
    brandGradient: 'bg-gradient-to-tr from-emerald-700 to-emerald-500',
    brandSubtext: 'text-emerald-500',
    brandHoverText: 'group-hover:text-emerald-400',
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
    brandSubtext: 'text-indigo-400',
    brandHoverText: 'group-hover:text-indigo-400',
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
    brandGradient: 'bg-gradient-to-tr from-neutral-950 to-neutral-700',
    brandSubtext: 'text-neutral-400',
    brandHoverText: 'group-hover:text-neutral-300',
    searchBorder: 'border-neutral-800 focus-within:ring-neutral-300',
    searchBtn: 'bg-neutral-900 hover:bg-neutral-800',
    announcementBg: 'bg-neutral-950 text-white',
    pillActive: 'bg-neutral-950 text-white shadow-sm ring-2 ring-neutral-300',
    primaryBtn: 'bg-neutral-950 hover:bg-neutral-800 text-white',
    badgeSoft: 'bg-neutral-200 text-neutral-900',
    badgeSolid: 'bg-neutral-950 text-white',
    dealsBg: 'bg-neutral-100',
    dealsBorder: 'border-neutral-300',
    heroBg: 'bg-neutral-100',
    heroBorder: 'border-neutral-200',
    heroIcon: 'text-neutral-900'
  }
};

export function getThemeTokens(preset?: string): ThemeTokens {
  if (preset && preset in THEME_MAP) {
    return THEME_MAP[preset as ThemePreset];
  }
  return BLACK_RED_WHITE_THEME;
}
