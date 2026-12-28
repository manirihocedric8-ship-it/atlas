import React from 'react';
import { ShieldCheck, Award, Users, Wrench, CheckCircle2, MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { resolveAssetUrl } from '../utils/assetUrl.ts';

export const AboutSection: React.FC = () => {
  const { settings } = useApp();

  return (
    <section id="about" className="py-16 lg:py-24 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Mission & Values */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-100 text-orange-800 text-xs font-bold uppercase tracking-wider">
              <span>Authentic Rwandan Retailer & Showroom</span>
            </div>

            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {settings.business_name || 'Atlas Store Ltd'} — {settings.owner_name || 'Mwizerwa Lambert (Chez Lambert Wamamaye ku Kiranguzo)'}
            </h2>

            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              {settings.about_mission || 'Atlas Store Ltd (Chez Lambert Wamamaye ku Kiranguzo) is your trusted retail destination in Kigali - Nyarugenge / Cartier Mateus for kitchen appliances, cooking gas cylinders, weighing scales, and home utility equipment with real local warranties and prompt same-day delivery.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-[15px] sm:text-sm">
                  <ShieldCheck className="w-5 h-5 sm:w-4 sm:h-4 text-orange-600 shrink-0" />
                  <span>100% Genuine Quality</span>
                </div>
                <p className="text-[14px] sm:text-xs text-slate-600 sm:text-slate-500 leading-relaxed">
                  Direct sourcing from authorized distributors. Every appliance is brand new, tested, and certified for safety.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-[15px] sm:text-sm">
                  <Wrench className="w-5 h-5 sm:w-4 sm:h-4 text-orange-600 shrink-0" />
                  <span>12-Month Local Warranty</span>
                </div>
                <p className="text-[14px] sm:text-xs text-slate-600 sm:text-slate-500 leading-relaxed">
                  Local technical support and certified repair center in Nyarugenge so you never have to worry about after-sales care.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-[15px] sm:text-sm">
                  <Award className="w-5 h-5 sm:w-4 sm:h-4 text-orange-600 shrink-0" />
                  <span>Official Invoicing & EBM</span>
                </div>
                <p className="text-[14px] sm:text-xs text-slate-600 sm:text-slate-500 leading-relaxed">
                  Official RRA-compliant receipts with TIN registration for catering companies, NGOs, hotels, and businesses.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-[15px] sm:text-sm">
                  <Users className="w-5 h-5 sm:w-4 sm:h-4 text-orange-600 shrink-0" />
                  <span>5,000+ Happy Customers</span>
                </div>
                <p className="text-[14px] sm:text-xs text-slate-600 sm:text-slate-500 leading-relaxed">
                  Supplying households and commercial kitchens across Gasabo, Kicukiro, Nyarugenge, and provinces across Rwanda.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Visual Showcase */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-lg bg-slate-100 aspect-[4/3] relative group">
              <img
                src={resolveAssetUrl(settings.showroom_image_url || '/assets/images/hero_storefront_1792661874567.jpg')}
                alt="Atlas Store Showroom Team and Facility in Kigali"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-4 right-4 text-xs text-white">
                <div className="flex items-center gap-1.5 font-bold text-sm text-white">
                  <MapPin className="w-4 h-4 text-orange-400" />
                  <span>Central Kigali Showroom & Distribution</span>
                </div>
                <div className="text-slate-300 text-[11px] mt-0.5">
                  {settings.address || 'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
