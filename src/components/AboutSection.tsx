import React from 'react';
import { ShieldCheck, Award, Users, Wrench } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export const AboutSection: React.FC = () => {
  const { t, settings } = useApp();

  return (
    <section id="about" className="py-16 lg:py-24 bg-[#070D18] border-b border-[#1E2E48]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Mission & Values */}
          <div className="lg:col-span-7 space-y-6">
            <div className="text-xs uppercase tracking-wider text-[#E5890A] font-semibold">
              Authentic Rwandan Retail & Enterprise Partner
            </div>

            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight leading-tight">
              Built on Trust, Genuine Hardware & Local Technical Warranty
            </h2>

            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {settings.about_mission || 'Founded in Kigali, Atlas Store bridges international hardware manufacturers with Rwandan consumers, creators, and enterprises. We eliminate grey-market uncertainty with verified serial numbers, local after-sales support, and rapid nationwide delivery.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
              <div className="p-4 rounded-xl bg-[#0D1524] border border-[#1E2E48] space-y-2">
                <div className="flex items-center gap-2 text-white font-semibold text-sm">
                  <ShieldCheck className="w-4 h-4 text-[#E5890A]" />
                  <span>100% Genuine Devices</span>
                </div>
                <p className="text-xs text-slate-400">
                  Direct sourcing from authorized distributors in East Africa and global brands.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0D1524] border border-[#1E2E48] space-y-2">
                <div className="flex items-center gap-2 text-white font-semibold text-sm">
                  <Wrench className="w-4 h-4 text-[#E5890A]" />
                  <span>Kigali Service Center</span>
                </div>
                <p className="text-xs text-slate-400">
                  Local diagnostics, certified component replacement, and 12-month standard warranty.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0D1524] border border-[#1E2E48] space-y-2">
                <div className="flex items-center gap-2 text-white font-semibold text-sm">
                  <Award className="w-4 h-4 text-[#E5890A]" />
                  <span>Corporate Invoicing</span>
                </div>
                <p className="text-xs text-slate-400">
                  Official RRA-compliant receipts with TIN registration for companies and NGOs.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0D1524] border border-[#1E2E48] space-y-2">
                <div className="flex items-center gap-2 text-white font-semibold text-sm">
                  <Users className="w-4 h-4 text-[#E5890A]" />
                  <span>5,000+ Satisfied Clients</span>
                </div>
                <p className="text-xs text-slate-400">
                  Serving professionals, students, universities, and commercial firms since 2021.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Visual Showcase */}
          <div className="lg:col-span-5 relative">
            <div className="rounded-2xl overflow-hidden border border-[#233554] shadow-xl bg-[#0F192B] aspect-[4/3] relative">
              <img
                src="/src/assets/images/hero_storefront_1792661874567.jpg"
                alt="Atlas Store Showroom Team and Facility in Kigali"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070D18]/90 via-transparent to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-4 right-4 text-xs text-slate-300">
                <div className="font-semibold text-white">Central Showroom & Distribution Hub</div>
                <div className="text-slate-400">CHIC Complex Ground Floor, Nyarugenge, Kigali</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
