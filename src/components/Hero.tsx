import React from 'react';
import {
  ShieldCheck,
  Truck,
  CreditCard,
  Store,
  ArrowRight,
  Flame,
  CheckCircle2,
  Sparkles,
  ShoppingBag
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatRWF } from '../utils/formatters.ts';

interface HeroProps {
  onExplore: () => void;
  onSelectCategory: (catId: string) => void;
}

export const Hero: React.FC<HeroProps> = ({ onExplore, onSelectCategory }) => {
  const { products, addToCart, settings, promotions } = useApp();

  const activePromo = promotions.find((p) => p.is_active === 1);
  const gasCylinder = products.find((p) => p.id === 'prod-gas-cylinder') || products[0];
  const electricCooker = products.find((p) => p.id === 'prod-electric-cooker') || products[1];
  const espressoMachine = products.find((p) => p.id === 'prod-espresso-machine') || products[2];

  const whatsappNum = (settings.whatsapp || '250780679799').startsWith('250')
    ? (settings.whatsapp || '250780679799').replace(/[^0-9]/g, '')
    : `250${(settings.whatsapp || '0780679799').replace(/^0/, '')}`;

  return (
    <div className="bg-gradient-to-b from-slate-100/80 via-white to-slate-50 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Column: Shopping Banner & Direct CTAs */}
          <div className="lg:col-span-7 space-y-5">
            {/* Promo Pill Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-orange-100 border border-orange-200 text-orange-800 text-xs font-bold shadow-2xs">
              <Flame className="w-4 h-4 text-orange-600 animate-bounce" />
              <span>Kigali Home & Appliance Sale — Genuine Rwanda Stock</span>
            </div>

            {/* Main Headline */}
            <h1
              className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.15]"
              style={{ textWrap: 'balance' }}
            >
              Equip Your Home & Kitchen With Authentic Quality Equipment
            </h1>

            {/* Description */}
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              From refillable 12kg cooking gas cylinders and induction cookers to commercial scales, espresso machines, and heavy-duty blenders. Genuine products with 12-month local warranty and same-day Kigali delivery.
            </p>

            {/* Value bullets */}
            <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs text-slate-700 font-medium">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>100% Tested & Safe Appliances</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Pay on Delivery via MTN MoMo</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Express Kigali Dispatch in 2 Hours</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Inspect in CHIC Showroom</span>
              </div>
            </div>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 pt-3">
              <button
                onClick={onExplore}
                className="px-6 py-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm transition-all shadow-md hover:shadow-lg flex items-center gap-2 cursor-pointer"
              >
                <span>Shop All Products</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href={`https://wa.me/${whatsappNum}?text=Hello%20Atlas%20Store%2C%20I%20want%20to%20order%20appliances%20for%20delivery%20in%20Kigali.`}
                target="_blank"
                rel="noreferrer"
                className="px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-all shadow-sm flex items-center gap-2 cursor-pointer"
              >
                <span>Quick WhatsApp Order</span>
              </a>
            </div>
          </div>

          {/* Right Column: Featured Shopping Deal Cards */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
            {/* Hero Deal Card 1: Gas Cylinder */}
            {gasCylinder && (
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-md hover:shadow-lg transition-all flex items-center gap-4 group">
                <div className="w-24 h-24 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center p-1">
                  <img
                    src={gasCylinder.image_url}
                    alt={gasCylinder.name}
                    onError={(e) => {
                      if (gasCylinder.image_url.startsWith('/src/assets/')) {
                        e.currentTarget.src = gasCylinder.image_url.replace('/src/assets/', '/assets/');
                      } else if (gasCylinder.image_url.startsWith('/assets/')) {
                        e.currentTarget.src = gasCylinder.image_url.replace('/assets/', '/src/assets/');
                      }
                    }}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase bg-orange-100 text-orange-700 px-2 py-0.5 rounded">
                      HOT SELLER
                    </span>
                    <span className="text-[11px] text-emerald-600 font-semibold font-mono">
                      {gasCylinder.stock_quantity} In Stock
                    </span>
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate mt-1">
                    {gasCylinder.name}
                  </h3>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-base font-extrabold text-orange-600 font-mono tabular-nums">
                      {formatRWF(gasCylinder.selling_price)}
                    </span>
                    <span className="text-xs text-slate-400 line-through font-mono">
                      {formatRWF(88000)}
                    </span>
                  </div>
                  <button
                    onClick={() => addToCart(gasCylinder, 1)}
                    className="mt-2 w-full py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-orange-600 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Add to Cart</span>
                  </button>
                </div>
              </div>
            )}

            {/* Hero Deal Card 2: Electric Cooker */}
            {electricCooker && (
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-md hover:shadow-lg transition-all flex items-center gap-4 group">
                <div className="w-24 h-24 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center p-1">
                  <img
                    src={electricCooker.image_url}
                    alt={electricCooker.name}
                    onError={(e) => {
                      if (electricCooker.image_url.startsWith('/src/assets/')) {
                        e.currentTarget.src = electricCooker.image_url.replace('/src/assets/', '/assets/');
                      } else if (electricCooker.image_url.startsWith('/assets/')) {
                        e.currentTarget.src = electricCooker.image_url.replace('/assets/', '/src/assets/');
                      }
                    }}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                      TOP RATED
                    </span>
                    <span className="text-[11px] text-emerald-600 font-semibold font-mono">
                      Ready in Kigali
                    </span>
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate mt-1">
                    {electricCooker.name}
                  </h3>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-base font-extrabold text-orange-600 font-mono tabular-nums">
                      {formatRWF(electricCooker.selling_price)}
                    </span>
                    <span className="text-xs text-slate-400 line-through font-mono">
                      {formatRWF(115000)}
                    </span>
                  </div>
                  <button
                    onClick={() => addToCart(electricCooker, 1)}
                    className="mt-2 w-full py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-orange-600 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Add to Cart</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 4-Item E-Commerce Shopping Perks Strip */}
        <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
            <div className="p-2.5 rounded-xl bg-orange-50 text-orange-600 shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">Same-Day Kigali Dispatch</div>
              <div className="text-[11px] text-slate-500">Gasabo, Kicukiro & Nyarugenge</div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">12 Months Local Warranty</div>
              <div className="text-[11px] text-slate-500">Official certified equipment</div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">MTN MoMo & Airtel Pay</div>
              <div className="text-[11px] text-slate-500">Or Cash on Delivery</div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
            <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600 shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">CHIC Kigali Showroom</div>
              <div className="text-[11px] text-slate-500">Inspect before paying</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
