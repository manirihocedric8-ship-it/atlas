import React from 'react';
import { X, Bell, ShoppingCart, Clock, Check, Trash2, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatRWF, formatDate } from '../utils/formatters.ts';

interface NotificationBellProps {
  onOpenDashboard?: () => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ onOpenDashboard }) => {
  const { cartNotifications, unreadCartNotifCount, markNotificationsRead, settings } = useApp();
  const [isOpen, setIsOpen] = React.useState(false);

  const waNum = (settings.whatsapp || settings.phone || '250784712373').startsWith('250')
    ? (settings.whatsapp || settings.phone || '250784712373').replace(/[^0-9]/g, '')
    : `250${(settings.whatsapp || settings.phone || '0784712373').replace(/^0/, '').replace(/[^0-9]/g, '')}`;

  return (
    <div className="relative">
      <button
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen && unreadCartNotifCount > 0) {
            markNotificationsRead();
          }
        }}
        className="relative p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors flex items-center justify-center cursor-pointer"
        title="Admin Cart Activity & Real-time Alerts"
      >
        <Bell className="w-4 h-4 text-orange-400" />
        {unreadCartNotifCount > 0 && (
          <span className="absolute -top-1 -right-1 px-1.5 py-0.5 min-w-[18px] text-[10px] font-extrabold bg-red-600 text-white rounded-full flex items-center justify-center animate-pulse shadow-sm">
            {unreadCartNotifCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden text-slate-800 animate-in fade-in slide-in-from-top-2 duration-150">
            {/* Header */}
            <div className="p-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-orange-400" />
                <span className="font-bold text-xs">Customer Add-to-Cart Alerts</span>
              </div>
              <div className="flex items-center gap-1">
                {unreadCartNotifCount > 0 && (
                  <button
                    onClick={markNotificationsRead}
                    className="text-[10px] text-orange-400 hover:text-orange-300 font-semibold px-2 py-0.5 rounded bg-orange-950/60"
                  >
                    Mark read
                  </button>
                )}
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* List */}
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {cartNotifications.length === 0 ? (
                <div className="p-8 text-center text-slate-400 space-y-1">
                  <ShoppingCart className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                  <p className="text-xs font-semibold text-slate-600">No cart activity yet</p>
                  <p className="text-[11px] text-slate-400">
                    Whenever a visitor adds any appliance or equipment to their shopping cart, the admin receives an instant live notification here!
                  </p>
                </div>
              ) : (
                cartNotifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`p-3.5 hover:bg-slate-50 transition-colors flex items-start gap-3 ${
                      notif.is_read === 0 ? 'bg-orange-50/60' : 'bg-white'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                      <ShoppingCart className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold text-orange-700 uppercase tracking-wider">
                          Product Added to Cart
                        </span>
                        <span className="text-[10px] text-slate-400 flex items-center gap-0.5">
                          <Clock className="w-3 h-3" />
                          <span>{new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 mt-0.5 line-clamp-1">
                        {notif.product_name}
                      </div>
                      <div className="flex items-center justify-between mt-1 text-[11px]">
                        <span className="font-mono text-orange-600 font-bold">
                          {formatRWF(notif.product_price)}
                        </span>
                        <span className="text-slate-500 font-medium">
                          Qty: {notif.quantity} unit{notif.quantity > 1 ? 's' : ''}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1.5 pt-1 border-t border-slate-100">
                        <span className="text-[10px] text-slate-400 truncate">
                          {notif.customer_session}
                        </span>
                        <a
                          href={`https://wa.me/${waNum}?text=${encodeURIComponent(
                            `🛒 *Atlas Store Ltd Cart Alert*\nItem: ${notif.product_name}\nPrice: ${formatRWF(notif.product_price)}\nQty: ${notif.quantity}\nTotal: ${formatRWF(notif.product_price * notif.quantity)}\nSession: ${notif.customer_session}\nTime: ${new Date(notif.created_at).toLocaleTimeString()}`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-bold border border-emerald-200 transition-colors shrink-0"
                          title="Open WhatsApp Alert to Admin"
                        >
                          <svg className="w-2.5 h-2.5 fill-current" viewBox="0 0 24 24">
                            <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
                          </svg>
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            {onOpenDashboard && (
              <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-center">
                <button
                  onClick={() => {
                    setIsOpen(false);
                    onOpenDashboard();
                  }}
                  className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center justify-center gap-1 mx-auto"
                >
                  <span>Open Full Staff Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
