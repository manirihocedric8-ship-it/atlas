import React from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  Truck,
  CheckCircle2,
  Sparkles,
  Star,
  MessageSquare,
  Store,
  Phone,
  ShoppingBag
} from 'lucide-react';
import { useApp, StorePage } from '../context/AppContext.tsx';
import { AboutSection } from './AboutSection.tsx';
import { ContactSection } from './ContactSection.tsx';

export const StorePages: React.FC = () => {
  const { activePage, navigateToPage, settings, t } = useApp();

  if (activePage === 'home') return null;

  const pageTabs: { id: StorePage; label: string }[] = [
    { id: 'guarantee', label: t.guaranteeLink },
    { id: 'feedback', label: t.feedbackLink },
    { id: 'about', label: t.aboutLink },
    { id: 'contact', label: t.contactLink }
  ];

  const testimonials = [
    {
      name: 'Aimable Habineza',
      role: 'Head of Operations, Nyarutarama Bistro & Catering',
      comment:
        'We equipped our catering kitchen with SafeGas 12kg cylinders and dual induction cookers from Atlas Store. Fast delivery to our branch in Nyarutarama with official RRA-compliant receipts.',
      rating: 5,
      location: 'Nyarutarama, Kigali'
    },
    {
      name: 'Grace Mukagasana',
      role: 'Owner, KGL Specialty Cafe',
      comment:
        'The Aura Milano barista espresso machine and 2-in-1 heavy duty glass blender work flawlessly every day. Delivered in under 3 hours and paid smoothly upon delivery via MTN MoMo.',
      rating: 5,
      location: 'Nyarugenge, Kigali'
    },
    {
      name: 'Emmanuel Rwigema',
      role: 'Procurement Specialist, Gikondo Commercial Depot',
      comment:
        'Their showroom at Cartier Mateus (Honest Alcade Legacy Mateus Building F1 Room 04) is professional and well stocked. We purchased commercial 40kg digital scales and folding ironing tables. Sturdy, reliable, and backed by a genuine 12-month warranty.',
      rating: 5,
      location: 'Nyarugenge, Kigali'
    }
  ];

  return (
    <div className="bg-slate-50 min-h-[70vh]">
      {/* Subpage Navigation Strip */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => navigateToPage('home')}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 rounded-xl bg-slate-900 hover:bg-[#FF5000] text-white text-[14px] sm:text-xs font-bold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span>{t.homePageLink}</span>
          </button>

          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none max-w-full">
            {pageTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => navigateToPage(tab.id)}
                className={`px-3.5 sm:px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-lg text-[13px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  activePage === tab.id
                    ? 'bg-[#FF5000] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* PAGE: THE ATLAS STORE GUARANTEE */}
      {activePage === 'guarantee' && (
        <section className="py-14 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mx-auto text-center mb-12 space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-orange-800 text-xs font-extrabold uppercase tracking-wider">
                <span>{t.guaranteeLink}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight">
                {t.whyChooseTitle}
              </h1>
              <p className="text-sm text-slate-600">
                {t.whyChooseSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="w-12 h-12 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h3 className="font-extrabold text-slate-900 text-[16px] sm:text-sm">100% Genuine Brands</h3>
                <p className="text-[14px] sm:text-xs text-slate-600 sm:text-slate-500 leading-relaxed">
                  Zero counterfeit or substandard goods. Every appliance comes factory-sealed with official serial numbers and warranty.
                </p>
              </div>

              <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
                  <Truck className="w-6 h-6" />
                </div>
                <h3 className="font-extrabold text-slate-900 text-[16px] sm:text-sm">Fast Kigali Delivery</h3>
                <p className="text-[14px] sm:text-xs text-slate-600 sm:text-slate-500 leading-relaxed">
                  Same-day express doorstep dispatch across Gasabo, Kicukiro, and Nyarugenge.
                </p>
              </div>

              <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="font-extrabold text-slate-900 text-[16px] sm:text-sm">Secure MTN MoMo Payment</h3>
                <p className="text-[14px] sm:text-xs text-slate-600 sm:text-slate-500 leading-relaxed">
                  Pay quickly and securely using MTN Mobile Money and confirm your payment with the payer’s name.
                </p>
              </div>

              <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center font-bold">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="font-extrabold text-slate-900 text-[16px] sm:text-sm">Cartier Mateus Showroom</h3>
                <p className="text-[14px] sm:text-xs text-slate-600 sm:text-slate-500 leading-relaxed break-words">
                  Visit {settings.business_name || 'Atlas Store Ltd'} at {settings.address || 'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04'} to test equipment in person.
                </p>
              </div>
            </div>

            <div className="mt-10 p-6 rounded-2xl bg-[#FFF7ED] border border-orange-200 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center sm:text-left">
                <h3 className="text-sm font-extrabold text-slate-900">Ready to shop genuine appliances?</h3>
                <p className="text-xs text-slate-600">
                  Every product on Atlas Store includes 12-month Rwandan warranty coverage and RRA-compliant receipts.
                </p>
              </div>
              <button
                onClick={() => navigateToPage('home')}
                className="px-5 py-2.5 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-bold text-xs flex items-center gap-2 shrink-0 cursor-pointer shadow-sm"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Browse All Products</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* PAGE: CUSTOMER FEEDBACK */}
      {activePage === 'feedback' && (
        <section className="py-14 bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mx-auto text-center mb-12 space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-orange-800 text-xs font-extrabold uppercase tracking-wider">
                <span>{t.feedbackLink}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight">
                {t.reviewsTitle}
              </h1>
              <p className="text-sm text-slate-600">
                {t.whyChooseSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {testimonials.map((item, idx) => (
                <div
                  key={idx}
                  className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-1">
                      {[...Array(item.rating)].map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <p className="text-[15px] sm:text-sm text-slate-600 leading-relaxed italic">
                      "{item.comment}"
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100">
                    <div className="font-bold text-slate-900 text-[15px] sm:text-sm">{item.name}</div>
                    <div className="text-[13px] sm:text-[11px] text-slate-500 font-medium">{item.role}</div>
                    <div className="text-[12px] sm:text-[10px] text-orange-600 font-semibold mt-0.5">
                      {item.location}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-10 p-6 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Have feedback or a bulk order inquiry?</h3>
                  <p className="text-xs text-slate-500">Reach our Kigali team directly by message, phone, or WhatsApp.</p>
                </div>
              </div>
              <button
                onClick={() => navigateToPage('contact')}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-[#FF5000] text-white font-bold text-xs flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Send Us a Direct Message</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* PAGE: AUTHENTIC RWANDAN RETAILER & SHOWROOM (ABOUT) */}
      {activePage === 'about' && <AboutSection />}

      {/* PAGE: CUSTOMER CARE & SHOWROOM + SEND US A DIRECT MESSAGE (CONTACT) */}
      {activePage === 'contact' && <ContactSection />}
    </div>
  );
};
