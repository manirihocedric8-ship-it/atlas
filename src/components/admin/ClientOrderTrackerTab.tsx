import React, { useState } from 'react';
import {
  Truck,
  Search,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  Clock,
  Package,
  MessageCircle,
  Eye,
  Printer,
  BellRing,
  RefreshCw,
  XCircle,
  Save,
  ExternalLink,
  ShieldCheck,
  Calendar
} from 'lucide-react';
import { Order } from '../../types/index.ts';
import { formatRWF, formatDate } from '../../utils/formatters.ts';
import { useApp } from '../../context/AppContext.tsx';
import {
  generateWhatsAppCustomerTrackingUrl,
  generateWhatsAppOrderAlertUrl,
  requestWebNotificationPermission
} from '../../services/visitorTracking.ts';
import { buildGoogleMapsPinLink } from '../../data/rwandaLocations.ts';
import {
  verifyManualPaymentInSupabase,
  confirmCodPaymentInSupabase
} from '../../services/supabaseData.ts';

interface ClientOrderTrackerTabProps {
  orders: Order[];
  onRefreshOrders: () => Promise<void>;
  onViewOrderDetails: (orderId: string) => void;
  onPrintReceipt: (orderId: string) => void;
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (msg: string) => void;
}

type TrackingStage = 'order_placed' | 'confirmed' | 'out_for_delivery' | 'delivered' | 'cancelled';

const STAGES: { key: TrackingStage; label: string; short: string }[] = [
  { key: 'order_placed', label: '1. Order Placed', short: 'Placed' },
  { key: 'confirmed', label: '2. Confirmed & Packing', short: 'Confirmed' },
  { key: 'out_for_delivery', label: '3. Out for Delivery', short: 'In Transit' },
  { key: 'delivered', label: '4. Delivered', short: 'Delivered' }
];

function inferTrackingStage(order: Order): TrackingStage {
  if (order.tracking_stage) {
    if (order.tracking_stage === 'pending') return 'order_placed';
    if (order.tracking_stage === 'preparing') return 'confirmed';
    return order.tracking_stage;
  }
  if (order.order_status === 'cancelled' || order.order_status === 'returned') return 'cancelled';
  if (order.order_status === 'completed') return 'delivered';
  if (order.order_status === 'processing') return 'confirmed';
  return 'order_placed';
}

export const ClientOrderTrackerTab: React.FC<ClientOrderTrackerTabProps> = ({
  orders,
  onRefreshOrders,
  onViewOrderDetails,
  onPrintReceipt,
  onNotifySuccess,
  onNotifyError
}) => {
  const {
    updateOrderStatus,
    authToken,
    settings,
    unreadOrderNotifCount,
    markOrderNotificationsRead
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [notifPerm, setNotifPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const normalizedOrders = orders.map((o) => ({
    ...o,
    resolvedStage: inferTrackingStage(o)
  }));

  const counts = {
    total: normalizedOrders.length,
    placed: normalizedOrders.filter((o) => o.resolvedStage === 'order_placed').length,
    confirmed: normalizedOrders.filter((o) => o.resolvedStage === 'confirmed').length,
    transit: normalizedOrders.filter((o) => o.resolvedStage === 'out_for_delivery').length,
    delivered: normalizedOrders.filter((o) => o.resolvedStage === 'delivered').length
  };

  const filteredOrders = normalizedOrders.filter((o) => {
    if (stageFilter !== 'all' && o.resolvedStage !== stageFilter) return false;
    const q = searchTerm.toLowerCase().trim();
    if (!q) return true;
    const prodName = String((o as any).product_name || '').toLowerCase();
    return (
      o.order_number.toLowerCase().includes(q) ||
      o.customer_name.toLowerCase().includes(q) ||
      o.customer_phone.toLowerCase().includes(q) ||
      (o.customer_email || '').toLowerCase().includes(q) ||
      (o.delivery_address || '').toLowerCase().includes(q) ||
      prodName.includes(q)
    );
  });

  const handleStageUpdate = async (order: Order, nextStage: TrackingStage) => {
    setSavingId(order.id);
    const mappedOrderStatus =
      nextStage === 'delivered'
        ? 'completed'
        : nextStage === 'cancelled'
        ? 'cancelled'
        : 'processing';
    const mappedPaymentStatus = nextStage === 'delivered' ? 'paid' : undefined;

    const res = await updateOrderStatus(order.id, {
      tracking_stage: nextStage,
      order_status: mappedOrderStatus,
      payment_status: mappedPaymentStatus
    });
    setSavingId(null);

    if (!res.success) {
      onNotifyError(res.error || 'Could not update tracking stage');
      return;
    }
    onNotifySuccess(`Order ${order.order_number} updated to ${nextStage.replace(/_/g, ' ')}.`);
    await onRefreshOrders();
  };

  const handleSaveNote = async (order: Order) => {
    const note = (noteDrafts[order.id] ?? order.tracking_notes ?? '').trim();
    setSavingId(order.id);
    const res = await updateOrderStatus(order.id, {
      tracking_notes: note
    });
    setSavingId(null);

    if (!res.success) {
      onNotifyError(res.error || 'Could not save tracking note');
      return;
    }
    onNotifySuccess(`Saved delivery update note for ${order.order_number}.`);
    await onRefreshOrders();
  };

  const handleEnableWebAlerts = async () => {
    const perm = await requestWebNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      onNotifySuccess('Desktop web notifications enabled! You will get an instant pop-up on every new order.');
    }
  };

  const handleQuickVerifyMomo = async (ord: Order, action: 'approve' | 'reject') => {
    if (!authToken) return;
    setSavingId(ord.id);
    try {
      await verifyManualPaymentInSupabase(ord.id, action);
      onNotifySuccess(
        action === 'approve'
          ? `Verified Manual MoMo for ${ord.order_number}!`
          : `Rejected Manual MoMo for ${ord.order_number}.`
      );
      await onRefreshOrders();
    } catch (err: any) {
      onNotifyError(err.message || 'Verification action failed');
    } finally {
      setSavingId(null);
    }
  };

  const handleQuickConfirmCod = async (ord: Order) => {
    if (!authToken) return;
    setSavingId(ord.id);
    try {
      await confirmCodPaymentInSupabase(ord.id);
      onNotifySuccess(`COD payment collected & confirmed for ${ord.order_number}!`);
      await onRefreshOrders();
    } catch (err: any) {
      onNotifyError(err.message || 'COD confirm failed');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Notification Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#1E2E48]">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Truck className="w-5 h-5 text-emerald-400" />
            <span>Client Order Checker & Live Delivery Tracker ({orders.length})</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Track every client order from checkout to delivery, update tracking stages, and message customers or WhatsApp alerts directly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notifPerm === 'default' && (
            <button
              type="button"
              onClick={handleEnableWebAlerts}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Enable Web Order Popups</span>
            </button>
          )}
          {unreadOrderNotifCount > 0 && (
            <button
              type="button"
              onClick={markOrderNotificationsRead}
              className="px-3 py-2 rounded-xl bg-orange-950/80 hover:bg-orange-900 text-orange-200 border border-orange-700 text-xs font-bold cursor-pointer"
            >
              Mark {unreadOrderNotifCount} New Alert{unreadOrderNotifCount > 1 ? 's' : ''} Read
            </button>
          )}
          <button
            type="button"
            onClick={onRefreshOrders}
            className="px-3 py-2 rounded-xl bg-[#142033] hover:bg-[#1E2E48] text-slate-200 border border-[#233554] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Stage Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        <div className="p-3.5 rounded-xl bg-[#0D1524] border border-[#1E2E48]">
          <span className="text-[11px] text-slate-400 block">All Client Orders</span>
          <span className="text-xl font-black text-white font-mono">{counts.total}</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[#0D1524] border border-amber-800/60">
          <span className="text-[11px] text-amber-300 block">1. Order Placed</span>
          <span className="text-xl font-black text-amber-400 font-mono">{counts.placed}</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[#0D1524] border border-sky-800/60">
          <span className="text-[11px] text-sky-300 block">2. Confirmed</span>
          <span className="text-xl font-black text-sky-400 font-mono">{counts.confirmed}</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[#0D1524] border border-orange-800/60">
          <span className="text-[11px] text-orange-300 block">3. Out for Delivery</span>
          <span className="text-xl font-black text-orange-400 font-mono">{counts.transit}</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[#0D1524] border border-emerald-800/60">
          <span className="text-[11px] text-emerald-300 block">4. Delivered</span>
          <span className="text-xl font-black text-emerald-400 font-mono">{counts.delivered}</span>
        </div>
      </div>

      {/* Search & Stage Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by order #, client name, phone, email, address, or product..."
            className="w-full pl-9 pr-3 py-2 bg-[#0D1524] border border-[#233554] rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#E5890A]"
          />
        </div>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="px-3.5 py-2 bg-[#0D1524] border border-[#233554] rounded-xl text-xs text-white cursor-pointer"
        >
          <option value="all">All Tracking Stages</option>
          <option value="order_placed">1. Order Placed</option>
          <option value="confirmed">2. Confirmed & Packing</option>
          <option value="out_for_delivery">3. Out for Delivery</option>
          <option value="delivered">4. Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0D1524] border border-[#1E2E48] text-center space-y-2">
          <Package className="w-10 h-10 text-slate-500 mx-auto" />
          <div className="text-sm font-bold text-white">No matching client orders</div>
          <p className="text-xs text-slate-400">
            New customer checkout orders and in-store orders appear here automatically with live tracking controls.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((ord) => {
            const stage = ord.resolvedStage;
            const stageIndex = STAGES.findIndex((s) => s.key === stage);
            const productSummary =
              (ord as any).product_name ||
              (ord.items && ord.items.length > 0
                ? ord.items.map((i) => `${i.product_name} (x${i.quantity})`).join(', ')
                : 'Order items recorded');
            const noteVal = noteDrafts[ord.id] ?? ord.tracking_notes ?? '';

            const waClientUrl = generateWhatsAppCustomerTrackingUrl({
              orderNumber: ord.order_number,
              customerName: ord.customer_name,
              customerPhone: ord.customer_phone,
              trackingStage: stage,
              totalAmount: ord.total_amount,
              deliveryAddress: ord.delivery_address,
              trackingNotes: noteVal || undefined
            });

            const waAdminUrl = generateWhatsAppOrderAlertUrl(
              {
                orderNumber: ord.order_number,
                customerName: ord.customer_name,
                customerPhone: ord.customer_phone,
                customerEmail: ord.customer_email,
                deliveryAddress: ord.delivery_address,
                district: ord.district,
                productSummary,
                totalAmount: ord.total_amount,
                paymentMethod: ord.payment_method
              },
              settings.whatsapp || settings.phone
            );

            return (
              <div
                key={ord.id}
                className="p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-4 text-xs"
              >
                {/* Top Row: Order Meta + Total + Quick View/Print */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#19273D]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono font-black text-sm text-white">
                      {ord.order_number}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                        ord.order_type === 'in_store'
                          ? 'bg-slate-800 text-slate-200 border-slate-700'
                          : 'bg-sky-950 text-sky-300 border-sky-800'
                      }`}
                    >
                      {ord.order_type === 'in_store' ? 'In-Store POS' : `Online · ${ord.district || 'Kigali'}`}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                        ord.payment_status === 'paid'
                          ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                          : 'bg-amber-950 text-amber-300 border-amber-800'
                      }`}
                    >
                      {ord.payment_method.toUpperCase()} · {ord.status || ord.payment_status}
                    </span>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDate(ord.checkout_date || ord.created_at)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-base text-[#E5890A] mr-1">
                      {formatRWF(ord.total_amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onViewOrderDetails(ord.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#142033] hover:bg-[#1E2E48] text-sky-300 border border-[#233554] flex items-center gap-1 cursor-pointer font-semibold"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Items</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrintReceipt(ord.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#142033] hover:bg-[#1E2E48] text-slate-200 border border-[#233554] flex items-center gap-1 cursor-pointer font-semibold"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Receipt</span>
                    </button>
                  </div>
                </div>

                {/* Middle Row: Customer Info + Ordered Products */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-xl bg-[#080E1A] border border-[#19273D] space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Client Contact & Delivery Destination
                    </div>
                    <div className="font-bold text-white text-sm">{ord.customer_name}</div>
                    <div className="flex flex-wrap items-center gap-3 text-slate-300">
                      <a
                        href={`tel:${ord.customer_phone}`}
                        className="font-mono text-emerald-400 hover:underline flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{ord.customer_phone}</span>
                      </a>
                      {ord.customer_email && (
                        <a
                          href={`mailto:${ord.customer_email}`}
                          className="text-sky-300 hover:underline flex items-center gap-1"
                        >
                          <Mail className="w-3 h-3" />
                          <span>{ord.customer_email}</span>
                        </a>
                      )}
                    </div>
                    <div className="text-slate-300 flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#E5890A] shrink-0 mt-0.5" />
                      <span>
                        {ord.delivery_address || 'In-Store / Kigali'}
                        {ord.sector ? ` (${ord.district} · ${ord.sector})` : ''}
                      </span>
                    </div>
                    {(ord.maps_link || buildGoogleMapsPinLink(ord.latitude ?? ord.delivery_lat, ord.longitude ?? ord.delivery_lng)) && (
                      <a
                        href={ord.maps_link || buildGoogleMapsPinLink(ord.latitude ?? ord.delivery_lat, ord.longitude ?? ord.delivery_lng) || '#'}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E5890A] hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>View Google Maps Pin</span>
                      </a>
                    )}
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#080E1A] border border-[#19273D] space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Ordered Products & Checkout Summary
                    </div>
                    <div className="text-white font-semibold leading-relaxed">
                      {productSummary}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Subtotal: <span className="font-mono text-slate-200">{formatRWF(ord.subtotal)}</span>
                      {ord.delivery_fee > 0 && (
                        <> · Delivery: <span className="font-mono text-slate-200">{formatRWF(ord.delivery_fee)}</span></>
                      )}
                      {ord.discount_amount > 0 && (
                        <> · Discount: <span className="font-mono text-emerald-400">-{formatRWF(ord.discount_amount)}</span></>
                      )}
                    </div>
                    {ord.delivery_vehicle && (
                      <div className="text-[11px] text-sky-300 flex items-center gap-1">
                        <Truck className="w-3 h-3" />
                        <span>Vehicle: {ord.delivery_vehicle}</span>
                        {ord.delivery_date ? (
                          <span className="ml-2 inline-flex items-center gap-1 text-emerald-300">
                            <Calendar className="w-3 h-3" /> {ord.delivery_date}
                          </span>
                        ) : null}
                      </div>
                    )}
                    {ord.transaction_id && (
                      <div className="text-[11px] text-amber-300 break-words space-y-1">
                        <div>
                          Manual MoMo Paid By: <strong>{ord.transaction_id}</strong>
                        </div>
                        {ord.payment_message && (
                          <div className="text-slate-300 bg-slate-900/70 border border-slate-700 rounded p-1.5 break-words">
                            Msg: {ord.payment_message}
                          </div>
                        )}
                        {ord.payment_screenshot_url && (
                          <a
                            href={ord.payment_screenshot_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 text-sky-300 hover:underline"
                          >
                            <img
                              src={ord.payment_screenshot_url}
                              alt="Payment screenshot"
                              className="w-10 h-10 rounded object-cover border border-slate-700"
                            />
                            <span>View screenshot</span>
                          </a>
                        )}
                      </div>
                    )}
                    {String(ord.status || '').toUpperCase() === 'PENDING_VERIFICATION' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          disabled={savingId === ord.id}
                          onClick={() => handleQuickVerifyMomo(ord, 'approve')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ShieldCheck className="w-3 h-3" /> Verify &amp; Mark Paid
                        </button>
                        <button
                          type="button"
                          disabled={savingId === ord.id}
                          onClick={() => handleQuickVerifyMomo(ord, 'reject')}
                          className="px-2.5 py-1 rounded-lg bg-rose-900 hover:bg-rose-800 text-rose-100 font-bold text-[11px] cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                    {String(ord.status || '').toUpperCase() === 'COD_PENDING' && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={savingId === ord.id}
                          onClick={() => handleQuickConfirmCod(ord)}
                          className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Confirm COD Collected
                        </button>
                      </div>
                    )}
                    {ord.notes && (
                      <div className="text-[11px] text-slate-400 italic">Note: {ord.notes}</div>
                    )}
                  </div>
                </div>

                {/* 4-Step Tracking Pipeline */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Live Tracking Stage (Click a stage to update client progress)
                    </span>
                    {ord.tracking_updated_at && (
                      <span className="text-[10px] text-slate-500">
                        Updated: {formatDate(ord.tracking_updated_at)}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {STAGES.map((st, idx) => {
                      const isDone = stage !== 'cancelled' && stageIndex >= idx;
                      const isCurrent = stage === st.key;
                      return (
                        <button
                          key={st.key}
                          type="button"
                          disabled={savingId === ord.id || ord.order_status === 'returned'}
                          onClick={() => handleStageUpdate(ord, st.key)}
                          className={`px-3 py-2 rounded-xl text-[11px] font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            isCurrent
                              ? 'bg-emerald-600 text-white border-emerald-400 shadow-sm'
                              : isDone
                              ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800'
                              : 'bg-[#080E1A] text-slate-400 border-[#1E2E48] hover:border-slate-500 hover:text-white'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{st.label}</span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={savingId === ord.id || ord.order_status === 'returned'}
                      onClick={() => handleStageUpdate(ord, 'cancelled')}
                      className={`px-3 py-2 rounded-xl text-[11px] font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        stage === 'cancelled'
                          ? 'bg-rose-700 text-white border-rose-500'
                          : 'bg-[#080E1A] text-rose-300 border-rose-900/60 hover:bg-rose-950/70'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Cancelled</span>
                    </button>
                  </div>
                </div>

                {/* Delivery Rider / Tracking Note + WhatsApp Direct Actions */}
                <div className="flex flex-col lg:flex-row gap-2.5 pt-2 border-t border-[#19273D]">
                  <div className="flex-1 flex gap-2">
                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                      }
                      placeholder="Add delivery rider name, phone, or tracking update note..."
                      className="flex-1 px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#E5890A]"
                    />
                    <button
                      type="button"
                      disabled={savingId === ord.id}
                      onClick={() => handleSaveNote(ord)}
                      className="px-3.5 py-2 rounded-xl bg-[#16233B] hover:bg-[#1E2E48] text-white font-semibold border border-[#233554] flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Save className="w-3.5 h-3.5 text-[#E5890A]" />
                      <span>Save Note</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={waClientUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 shadow-sm"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Update Client on WhatsApp</span>
                    </a>
                    <a
                      href={waAdminUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-2 rounded-xl bg-[#142033] hover:bg-[#1E2E48] text-emerald-300 border border-emerald-800/70 font-semibold flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Forward to Store WhatsApp</span>
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
