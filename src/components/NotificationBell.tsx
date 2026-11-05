import React from 'react';
import { X, Bell, ShoppingCart, Clock, Check, Trash2, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatRWF, formatDate } from '../utils/formatters.ts';

interface NotificationBellProps {
  onOpenDashboard?: () => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ onOpenDashboard }) => {
  const { cartNotifications, unreadCartNotifCount, markNotificationsRead, currentUser } = useApp();
  const [isOpen, setIsOpen] = React.useState(false);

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
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        {notif.customer_session}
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
