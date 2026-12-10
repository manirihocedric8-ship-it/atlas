import React, { useEffect } from 'react';
import { PackageCheck, X, ArrowRight, Phone, MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatRWF } from '../utils/formatters.ts';
import { generateWhatsAppOrderAlertUrl } from '../services/visitorTracking.ts';

interface LiveOrderNotificationToastProps {
  onOpenOrderTracker: () => void;
}

export const LiveOrderNotificationToast: React.FC<LiveOrderNotificationToastProps> = ({
  onOpenOrderTracker
}) => {
  const { latestOrderAlert, setLatestOrderAlert, settings } = useApp();

  useEffect(() => {
    if (!latestOrderAlert) return;
    const timer = setTimeout(() => {
      setLatestOrderAlert(null);
    }, 14000);
    return () => clearTimeout(timer);
  }, [latestOrderAlert, setLatestOrderAlert]);

  if (!latestOrderAlert) return null;

  const whatsappUrl = generateWhatsAppOrderAlertUrl(
    {
      orderNumber: latestOrderAlert.order_number,
      customerName: latestOrderAlert.customer_name,
      customerPhone: latestOrderAlert.customer_phone,
      customerEmail: latestOrderAlert.customer_email,
      deliveryAddress: latestOrderAlert.delivery_address,
      district: latestOrderAlert.district,
      productSummary: latestOrderAlert.product_summary,
      totalAmount: latestOrderAlert.total_amount,
      paymentMethod: latestOrderAlert.payment_method
    },
    settings.whatsapp || settings.phone
  );

  return (
    <div className="fixed bottom-5 left-5 z-50 max-w-sm w-full animate-in slide-in-from-bottom-5 fade-in duration-200">
      <div className="bg-[#081510] border-2 border-emerald-500 text-white p-4 rounded-2xl shadow-2xl space-y-3 relative overflow-hidden">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-md">
              <PackageCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 bg-emerald-950 px-2 py-0.5 rounded-full border border-emerald-700">
                  New Client Order
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              </div>
              <p className="text-xs font-extrabold text-white mt-0.5 font-mono">
                {latestOrderAlert.order_number}
              </p>
            </div>
          </div>

          <button
            onClick={() => setLatestOrderAlert(null)}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            title="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-slate-900/90 border border-emerald-900/60 space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">{latestOrderAlert.customer_name}</span>
            <span className="font-mono font-black text-emerald-400">
              {formatRWF(latestOrderAlert.total_amount)}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 flex items-center gap-1.5 font-mono">
            <Phone className="w-3 h-3 text-emerald-400" />
            <span>{latestOrderAlert.customer_phone}</span>
          </div>
          {latestOrderAlert.delivery_address && (
            <div className="text-[11px] text-slate-400 flex items-start gap-1.5">
              <MapPin className="w-3 h-3 text-orange-400 shrink-0 mt-0.5" />
              <span className="line-clamp-1">{latestOrderAlert.delivery_address}</span>
            </div>
          )}
          <div className="text-[11px] text-slate-200 pt-1 border-t border-slate-800 line-clamp-2">
            {latestOrderAlert.product_summary}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] transition-all flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
          >
            <span>Send to WhatsApp</span>
          </a>

          <button
            onClick={() => {
              setLatestOrderAlert(null);
              onOpenOrderTracker();
            }}
            className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1 cursor-pointer border border-slate-700"
          >
            <span>Track Order</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
