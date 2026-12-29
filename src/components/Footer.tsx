import React from 'react';
import { Globe, MapPin, Phone, Mail, MessageCircle, Clock } from 'lucide-react';
import { useApp, StorePage } from '../context/AppContext.tsx';
import { Language } from '../utils/formatters.ts';
import { resolveLogoUrl } from '../utils/assetUrl.ts';

interface FooterProps {
  onNavigatePage?: (page: StorePage) => void;
  onOpenAdmin?: () => void;
}

export const Footer: React.FC<FooterProps> = () => {
  const { settings, language, setLanguage, t } = useApp();

  const primaryPhone = settings.phone || '0784712373';
  const secondaryPhone = settings.secondary_phone || '0787392648';
  const whatsappRaw = settings.whatsapp || primaryPhone;
  const whatsappNum = whatsappRaw.startsWith('250')
    ? whatsappRaw.replace(/[^0-9]/g, '')
    : `250${whatsappRaw.replace(/^0/, '').replace(/[^0-9]/g, '')}`;
  const storeEmail = settings.email || 'atlasstoreltd@gmail.com';
  const storeAddress =
    settings.address ||
    'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04';

  const formatTelHref = (raw: string) =>
    `tel:+${raw.startsWith('250') ? raw.replace(/[^0-9]/g, '') : `250${raw.replace(/^0/, '').replace(/[^0-9]/g, '')}`}`;

  return (
    <footer className="bg-black text-neutral-300 text-[13.5px] sm:text-xs border-t border-neutral-800 w-full overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-6 space-y-6 sm:space-y-5">
        {/* Address & Contacts Only */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-5 pb-6 sm:pb-5 border-b border-neutral-800">
          {/* Store Address */}
          <div className="space-y-2.5 sm:space-y-2 min-w-0">
            <h3 className="text-white font-extrabold text-[15px] sm:text-xs uppercase tracking-wider">
              {t.kigaliShowroomHeading}
            </h3>
            <div className="flex items-start gap-2.5 sm:gap-2 text-neutral-300 leading-relaxed">
              <MapPin className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span className="break-words">{storeAddress}</span>
            </div>
            <div className="flex items-start gap-2.5 sm:gap-2 text-neutral-400 text-[13px] sm:text-[11px]">
              <Clock className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-neutral-400 shrink-0 mt-0.5" />
              <span className="break-words">{settings.opening_hours || t.openingHours}</span>
            </div>
          </div>

          {/* Direct Contacts */}
          <div className="space-y-2.5 sm:space-y-2 min-w-0">
            <h3 className="text-white font-extrabold text-[15px] sm:text-xs uppercase tracking-wider">
              {t.customerHelpHeading}
            </h3>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 sm:gap-y-2">
              <a
                href={formatTelHref(primaryPhone)}
                className="inline-flex items-center gap-1.5 text-neutral-200 hover:text-red-500 transition-colors font-mono font-semibold"
              >
                <Phone className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-red-500 shrink-0" />
                <span>{primaryPhone}</span>
              </a>
              {secondaryPhone && (
                <a
                  href={formatTelHref(secondaryPhone)}
                  className="inline-flex items-center gap-1.5 text-neutral-200 hover:text-red-500 transition-colors font-mono font-semibold"
                >
                  <Phone className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-red-500 shrink-0" />
                  <span>{secondaryPhone}</span>
                </a>
              )}
              <a
                href={`https://wa.me/${whatsappNum}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-white hover:text-red-500 transition-colors font-semibold"
              >
                <MessageCircle className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-red-500 shrink-0" />
                <span>{t.whatsappLabel}: {whatsappRaw}</span>
              </a>
            </div>
            <div>
              <a
                href={`mailto:${storeEmail}`}
                className="inline-flex items-center gap-1.5 text-neutral-300 hover:text-red-500 transition-colors break-all"
              >
                <Mail className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-red-500 shrink-0" />
                <span>{storeEmail}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Language Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-3">
          <div className="flex items-center gap-3 text-[13px] sm:text-[11px] text-neutral-400 text-center sm:text-left">
            <img
              src={resolveLogoUrl(settings.logo_url)}
              alt={settings.business_name || 'Lambert Wamamaye Shop'}
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg object-contain bg-black border border-neutral-800 shrink-0"
            />
            <span>
              © {new Date().getFullYear()} {settings.business_name || 'Atlas Store Ltd'} — {settings.owner_name || 'Mwizerwa Lambert'}. {t.allRightsReserved}
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-neutral-900 px-3 py-2 sm:px-2.5 sm:py-1 rounded-lg border border-neutral-700 shrink-0">
            <Globe className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-neutral-400" />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              className="bg-transparent text-neutral-100 font-bold text-[13px] sm:text-[11px] focus:outline-none cursor-pointer"
              aria-label="Select Store Language"
            >
              <option value="en" className="bg-black text-white">English (EN)</option>
              <option value="rw" className="bg-black text-white">Kinyarwanda (RW)</option>
              <option value="fr" className="bg-black text-white">Français (FR)</option>
            </select>
          </div>
        </div>
      </div>
    </footer>
  );
};
