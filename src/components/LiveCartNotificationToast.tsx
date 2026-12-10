import React, { useEffect } from 'react';
import { ShoppingCart, X, ExternalLink, ArrowRight, Bell } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatRWF } from '../utils/formatters.ts';
import { generateWhatsAppCartAlertUrl } from '../services/visitorTracking.ts';

export const LiveCartNotificationToast: React.FC = () => {
  const { latestCartAlert, setLatestCartAlert, setIsCartOpen, settings } = useApp();

  useEffect(() => {
    if (!latestCartAlert) return;
    const timer = setTimeout(() => {
      setLatestCartAlert(null);
    }, 9000);
    return () => clearTimeout(timer);
  }, [latestCartAlert, setLatestCartAlert]);

  if (!latestCartAlert) return null;

  const whatsappUrl = generateWhatsAppCartAlertUrl(
    latestCartAlert.product.name,
    latestCartAlert.product.selling_price,
    latestCartAlert.quantity,
    latestCartAlert.product.selling_price * latestCartAlert.quantity,
    'Kigali Web Visitor',
    settings.whatsapp || settings.phone
  );

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full animate-in slide-in-from-bottom-5 fade-in duration-200">
      <div className="bg-[#0F172A] border-2 border-[#FF5000] text-white p-4 rounded-2xl shadow-2xl space-y-3 relative overflow-hidden">
        {/* Glow accent */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-[#FF5000]/10 rounded-full blur-2xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#FF5000] text-white flex items-center justify-center font-bold shadow-md animate-bounce">
              <ShoppingCart className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#FF5000] bg-[#FF5000]/20 px-2 py-0.5 rounded-full border border-[#FF5000]/30">
                  Live Cart Alert
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              </div>
              <p className="text-xs font-bold text-white mt-0.5">Item Added to Cart!</p>
            </div>
          </div>
          <button
            onClick={() => setLatestCartAlert(null)}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            title="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Product Details */}
        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
          {latestCartAlert.product.image_url ? (
            <img
              src={latestCartAlert.product.image_url}
              alt={latestCartAlert.product.name}
              className="w-12 h-12 object-cover rounded-lg border border-slate-700 shrink-0 bg-white"
            />
          ) : (
            <div className="w-12 h-12 rounded-lg bg-slate-800 flex items-center justify-center text-slate-500 shrink-0">
              <ShoppingCart className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold text-white truncate">
              {latestCartAlert.product.name}
            </div>
            <div className="flex items-center justify-between text-[11px] mt-0.5">
              <span className="font-mono text-orange-400 font-bold">
                {formatRWF(latestCartAlert.product.selling_price)}
              </span>
              <span className="text-slate-400 font-semibold">
                Qty: {latestCartAlert.quantity}
              </span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Total: {formatRWF(latestCartAlert.product.selling_price * latestCartAlert.quantity)}
            </div>
          </div>
        </div>

        {/* Action Buttons: WhatsApp Alert & Cart View */}
        <div className="flex items-center gap-2 pt-1">
          {/* WhatsApp Direct Notification */}
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] transition-all flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
            title={`Open WhatsApp Alert to ${settings.whatsapp || settings.phone || '0784712373'}`}
          >
            <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
              <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
            </svg>
            <span>Alert WhatsApp</span>
          </a>

          {/* View in Cart */}
          <button
            onClick={() => {
              setLatestCartAlert(null);
              setIsCartOpen(true);
            }}
            className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1 cursor-pointer border border-slate-700"
          >
            <span>Cart</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
