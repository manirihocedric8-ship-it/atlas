import React, { useState } from 'react';
import {
  X,
  Bell,
  ShoppingCart,
  Clock,
  ArrowRight,
  PackageCheck,
  BellRing,
  Phone,
  MapPin
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatRWF } from '../utils/formatters.ts';
import {
  generateWhatsAppOrderAlertUrl,
  requestWebNotificationPermission
} from '../services/visitorTracking.ts';

interface NotificationBellProps {
  onOpenDashboard?: (tab?: string) => void;
  isHidden?: boolean;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ onOpenDashboard, isHidden = false }) => {
  const {
    cartNotifications,
    unreadCartNotifCount,
    markNotificationsRead,
    orderNotifications,
    unreadOrderNotifCount,
    markOrderNotificationsRead,
    settings
  } = useApp();

  const [isOpen, setIsOpen] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'orders' | 'cart'>('orders');
  const [notifPerm, setNotifPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const totalUnread = unreadOrderNotifCount + unreadCartNotifCount;

  const waNum = (settings.whatsapp || settings.phone || '250784712373').startsWith('250')
    ? (settings.whatsapp || settings.phone || '250784712373').replace(/[^0-9]/g, '')
    : `250${(settings.whatsapp || settings.phone || '0784712373').replace(/^0/, '').replace(/[^0-9]/g, '')}`;

  const handleToggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      if (unreadOrderNotifCount > 0) {
        setActiveSubTab('orders');
      } else if (unreadCartNotifCount > 0) {
        setActiveSubTab('cart');
      }
    }
  };

  const handleEnableBrowserAlerts = async () => {
    const res = await requestWebNotificationPermission();
    setNotifPerm(res);
  };

  return (
    <div className="relative">
      <button
        onClick={handleToggle}
        className={`relative p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors ${isHidden ? 'hidden' : 'flex'} items-center justify-center cursor-pointer`}
        title="Admin Real-time Order & Cart Notifications"
      >
        <Bell className="w-4 h-4 text-orange-400" />
        {totalUnread > 0 && (
          <span className="absolute -top-1 -right-1 px-1.5 py-0.5 min-w-[18px] text-[10px] font-extrabold bg-red-600 text-white rounded-full flex items-center justify-center animate-pulse shadow-sm">
            {totalUnread}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden text-slate-800 animate-in fade-in slide-in-from-top-2 duration-150">
            {/* Header */}
            <div className="p-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-emerald-400" />
                <span className="font-bold text-xs">Order & Store Alerts</span>
              </div>
              <div className="flex items-center gap-1.5">
                {activeSubTab === 'orders' && unreadOrderNotifCount > 0 && (
                  <button
                    onClick={markOrderNotificationsRead}
                    className="text-[10px] text-emerald-300 hover:text-emerald-200 font-semibold px-2 py-0.5 rounded bg-emerald-950/70 cursor-pointer"
                  >
                    Mark read
                  </button>
                )}
                {activeSubTab === 'cart' && unreadCartNotifCount > 0 && (
                  <button
                    onClick={markNotificationsRead}
                    className="text-[10px] text-orange-400 hover:text-orange-300 font-semibold px-2 py-0.5 rounded bg-orange-950/60 cursor-pointer"
                  >
                    Mark read
                  </button>
                )}
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Sub-tabs: Client Orders vs Cart Activity */}
            <div className="grid grid-cols-2 bg-slate-100 border-b border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveSubTab('orders')}
                className={`py-2 px-3 flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeSubTab === 'orders'
                    ? 'bg-white text-emerald-700 border-b-2 border-emerald-600'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <PackageCheck className="w-3.5 h-3.5" />
                <span>Client Orders</span>
                {unreadOrderNotifCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px]">
                    {unreadOrderNotifCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('cart')}
                className={`py-2 px-3 flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeSubTab === 'cart'
                    ? 'bg-white text-orange-700 border-b-2 border-orange-600'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Cart Alerts</span>
                {unreadCartNotifCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-orange-600 text-white text-[10px]">
                    {unreadCartNotifCount}
                  </span>
                )}
              </button>
            </div>

            {/* Browser Web Notification Opt-in Banner */}
            {notifPerm === 'default' && (
              <div className="px-3.5 py-2 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-emerald-900 font-medium">
                  Enable desktop web alerts for instant new orders
                </span>
                <button
                  type="button"
                  onClick={handleEnableBrowserAlerts}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0 cursor-pointer"
                >
                  Enable
                </button>
              </div>
            )}

            {/* List */}
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {activeSubTab === 'orders' ? (
                orderNotifications.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 space-y-1">
                    <PackageCheck className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <p className="text-xs font-semibold text-slate-600">No new client orders yet</p>
                    <p className="text-[11px] text-slate-400">
                      As soon as a customer submits an order, you receive an instant web alert and WhatsApp dispatch option here.
                    </p>
                  </div>
                ) : (
                  orderNotifications.map((ord) => {
                    const waOrderUrl = generateWhatsAppOrderAlertUrl(
                      {
                        orderNumber: ord.order_number,
                        customerName: ord.customer_name,
                        customerPhone: ord.customer_phone,
                        customerEmail: ord.customer_email,
                        deliveryAddress: ord.delivery_address,
                        district: ord.district,
                        productSummary: ord.product_summary,
                        totalAmount: ord.total_amount,
                        paymentMethod: ord.payment_method
                      },
                      settings.whatsapp || settings.phone
                    );

                    return (
                      <div
                        key={ord.id}
                        className={`p-3.5 hover:bg-slate-50 transition-colors space-y-2 ${
                          ord.is_read === 0 ? 'bg-emerald-50/70' : 'bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                                New Order
                              </span>
                              <span className="text-[11px] font-mono font-bold text-slate-900">
                                {ord.order_number}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-900 mt-0.5">
                              {ord.customer_name}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs font-mono font-extrabold text-emerald-700">
                              {formatRWF(ord.total_amount)}
                            </div>
                            <span className="text-[10px] text-slate-400 flex items-center justify-end gap-0.5">
                              <Clock className="w-3 h-3" />
                              <span>
                                {new Date(ord.created_at).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-600 line-clamp-1 font-medium">
                          {ord.product_summary}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Phone className="w-3 h-3 text-emerald-600" />
                            {ord.customer_phone}
                          </span>
                          {ord.delivery_address && (
                            <span className="inline-flex items-center gap-1 truncate max-w-[180px]">
                              <MapPin className="w-3 h-3 text-orange-500 shrink-0" />
                              {ord.delivery_address}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                          {onOpenDashboard && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsOpen(false);
                                onOpenDashboard('tracker');
                              }}
                              className="text-[11px] font-bold text-orange-600 hover:text-orange-700 cursor-pointer"
                            >
                              Track in Admin →
                            </button>
                          )}
                          <a
                            href={waOrderUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold transition-colors shrink-0"
                          >
                            <span>WhatsApp Alert</span>
                          </a>
                        </div>
                      </div>
                    );
                  })
                )
              ) : cartNotifications.length === 0 ? (
                <div className="p-8 text-center text-slate-400 space-y-1">
                  <ShoppingCart className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                  <p className="text-xs font-semibold text-slate-600">No cart activity yet</p>
                  <p className="text-[11px] text-slate-400">
                    Whenever a visitor adds any appliance or equipment to their shopping cart, the admin receives an instant notification here.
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
                          <span>
                            {new Date(notif.created_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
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
                    onOpenDashboard(activeSubTab === 'orders' ? 'tracker' : 'overview');
                  }}
                  className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center justify-center gap-1 mx-auto cursor-pointer"
                >
                  <span>
                    {activeSubTab === 'orders'
                      ? 'Open Client Order Tracker Panel'
                      : 'Open Full Staff Dashboard'}
                  </span>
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
