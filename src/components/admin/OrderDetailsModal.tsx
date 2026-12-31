import React, { useState, useEffect } from 'react';
import { X, Package, MapPin, Phone, CheckCircle2, Printer, Truck, MessageCircle, ExternalLink, ShieldCheck, XCircle, Calendar, RefreshCw, AlertTriangle, Store } from 'lucide-react';
import { Order } from '../../types/index.ts';
import { formatRWF, formatDate } from '../../utils/formatters.ts';
import { useApp } from '../../context/AppContext.tsx';
import { generateWhatsAppCustomerTrackingUrl } from '../../services/visitorTracking.ts';
import {
  getSupabaseOrderById,
  verifyManualPaymentInSupabase,
  confirmCodPaymentInSupabase
} from '../../services/supabaseData.ts';
import {
  fetchOrderWhatsAppStatus,
  retryOrderWhatsAppNotification,
  type WhatsAppNotificationRow
} from '../../services/whatsappApi.ts';
import { buildGoogleMapsPinLink } from '../../data/rwandaLocations.ts';

interface OrderDetailsModalProps {
  orderId: string;
  onClose: () => void;
  onUpdated: () => void;
  onPrintReceipt: (order: Order) => void;
}

export const OrderDetailsModal: React.FC<OrderDetailsModalProps> = ({
  orderId,
  onClose,
  onUpdated,
  onPrintReceipt
}) => {
  const { updateOrderStatus, authToken } = useApp();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const [waStatusLoading, setWaStatusLoading] = useState(false);
  const [waRetrying, setWaRetrying] = useState<'admin' | 'customer' | 'both' | null>(null);
  const [waConfigured, setWaConfigured] = useState<boolean | null>(null);
  const [waTableAvailable, setWaTableAvailable] = useState<boolean>(true);
  const [waRecords, setWaRecords] = useState<WhatsAppNotificationRow[]>([]);
  const [waNotice, setWaNotice] = useState('');

  const loadWhatsAppStatus = async () => {
    if (!authToken) return;
    setWaStatusLoading(true);
    try {
      const res = await fetchOrderWhatsAppStatus(orderId, authToken);
      if (res.success) {
        setWaConfigured(res.configured);
        setWaTableAvailable(res.tableAvailable);
        setWaRecords(res.notifications);
        setWaNotice('');
      } else {
        setWaNotice(res.error || '');
      }
    } catch {
      // Non-blocking status panel
    } finally {
      setWaStatusLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const ord = await getSupabaseOrderById(orderId);
        if (ord && active) {
          setOrder(ord);
        }
      } catch {
        // Ignore lookup error
      } finally {
        if (active) setLoading(false);
      }
    })();
    if (authToken) {
      loadWhatsAppStatus();
    }
    return () => {
      active = false;
    };
  }, [orderId, authToken]);

  const handleRetryWhatsApp = async (target: 'admin' | 'customer' | 'both') => {
    if (!order || !authToken) return;
    setWaRetrying(target);
    setWaNotice('');
    try {
      const res = await retryOrderWhatsAppNotification(order.id, authToken, target, order.order_number);
      if (!res.success && res.error) {
        setWaNotice(res.error);
      } else if (res.success) {
        setWaNotice('WhatsApp notification updated.');
      }
      await loadWhatsAppStatus();
    } catch (err: any) {
      setWaNotice(err?.message || 'Failed to retry WhatsApp notification.');
    } finally {
      setWaRetrying(null);
    }
  };

  const handleStatusChange = async (order_status?: string, payment_status?: string, tracking_stage?: string) => {
    if (!order) return;
    setError('');
    setUpdating(true);
    const res = await updateOrderStatus(order.id, { order_status, payment_status, tracking_stage });
    setUpdating(false);
    if (!res.success) {
      setError(res.error || 'Failed to update order');
      return;
    }
    setOrder((prev) =>
      prev
        ? {
            ...prev,
            order_status: (order_status as Order['order_status']) || prev.order_status,
            payment_status: (payment_status as Order['payment_status']) || prev.payment_status,
            tracking_stage: (tracking_stage as Order['tracking_stage']) || prev.tracking_stage
          }
        : prev
    );
    onUpdated();
  };

  const handleVerifyManualMomo = async (action: 'approve' | 'reject') => {
    if (!order || !authToken) return;
    setError('');
    setUpdating(true);
    try {
      await verifyManualPaymentInSupabase(order.id, action);
      setOrder((prev) =>
        prev
          ? {
              ...prev,
              status: action === 'approve' ? 'PAID' : 'PAYMENT_REJECTED',
              payment_status: action === 'approve' ? 'paid' : 'pending',
              order_status: action === 'approve' ? 'processing' : 'pending'
            }
          : prev
      );
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Verification failed');
    } finally {
      setUpdating(false);
    }
  };

  const handleConfirmCod = async () => {
    if (!order || !authToken) return;
    setError('');
    setUpdating(true);
    try {
      await confirmCodPaymentInSupabase(order.id);
      setOrder((prev) =>
        prev
          ? {
              ...prev,
              status: 'PAID',
              payment_status: 'paid',
              order_status: 'completed',
              tracking_stage: 'delivered'
            }
          : prev
      );
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to confirm COD');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-[#111111] border border-[#2A2A2A] rounded-2xl shadow-2xl p-6 text-white space-y-5 my-8 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-[#262626]">
          <div>
            <h3 className="font-bold text-base flex items-center gap-2">
              <Package className="w-5 h-5 text-[#DC2626]" />
              <span>Order Details {order ? `· ${order.order_number}` : ''}</span>
            </h3>
            {order && <p className="text-[11px] text-slate-400">{formatDate(order.created_at)}</p>}
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-950/80 border border-rose-800 text-rose-200">{error}</div>
        )}

        {loading || !order ? (
          <div className="py-12 text-center text-slate-400">Loading order details...</div>
        ) : (
          <div className="space-y-4">
            {/* Customer & Delivery Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#0A0A0A] border border-[#19273D] space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Customer</div>
                <div className="font-bold text-sm text-white">{order.customer_name}</div>
                <div className="font-mono text-slate-300 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{order.customer_phone}</span>
                </div>
                {order.customer_email && <div className="text-slate-400">{order.customer_email}</div>}
              </div>

              {(() => {
                const isPickup =
                  order.delivery_method === 'pickup' ||
                  String(order.district || '').trim().toLowerCase() === 'shop pickup' ||
                  String(order.delivery_address || '').trim().toLowerCase().startsWith('shop pickup');
                return (
                  <div className="p-3.5 rounded-xl bg-[#0A0A0A] border border-[#19273D] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                        Delivery &amp; Channel
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${
                          isPickup
                            ? 'bg-emerald-950/70 border-emerald-700 text-emerald-300'
                            : 'bg-[#1A1A1A] border-[#333333] text-white'
                        }`}
                      >
                        {isPickup ? <Store className="w-3 h-3" /> : <Truck className="w-3 h-3 text-[#DC2626]" />}
                        <span>{isPickup ? 'Shop Pickup (Free)' : 'Home Delivery'}</span>
                      </span>
                    </div>
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      {isPickup ? (
                        <Store className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <MapPin className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                      )}
                      <span>{order.delivery_address}</span>
                    </div>
                    <div className="text-slate-400">
                      Area: <strong className="text-slate-200">{order.district || 'Optional / Not provided'}</strong>
                      {order.sector ? (
                        <> · Sector: <strong className="text-slate-200">{order.sector}</strong></>
                      ) : null}
                      {' '}· Type: <span className="capitalize">{order.order_type.replace('_', ' ')}</span>
                    </div>
                {(order.maps_link || buildGoogleMapsPinLink(order.latitude ?? order.delivery_lat, order.longitude ?? order.delivery_lng)) && (
                  <a
                    href={order.maps_link || buildGoogleMapsPinLink(order.latitude ?? order.delivery_lat, order.longitude ?? order.delivery_lng) || '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#DC2626] hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Open Customer Pin on Google Maps</span>
                  </a>
                )}
                {order.delivery_vehicle && (
                  <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-sky-400" />
                    <span>Vehicle: <strong>{order.delivery_vehicle}</strong></span>
                  </div>
                )}
                {order.delivery_date && (
                  <div className="text-[11px] text-emerald-300 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Booked Delivery Date: <strong>{order.delivery_date}</strong></span>
                  </div>
                )}
                {order.notes && <div className="text-slate-400 italic">"{order.notes}"</div>}
                  </div>
                );
              })()}
            </div>

            {/* Line Items */}
            <div className="rounded-xl bg-[#0A0A0A] border border-[#19273D] overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-[#0A0A0A] text-slate-400 uppercase text-[10px] border-b border-[#19273D]">
                  <tr>
                    <th className="py-2.5 px-3">Product</th>
                    <th className="py-2.5 px-3 text-center">Qty</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#19273D]">
                  {(order.items || []).map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-white">{item.product_name}</div>
                        <div className="text-[10px] font-mono text-slate-400">{item.product_sku}</div>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold">{item.quantity}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{formatRWF(item.unit_price)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[#DC2626]">
                        {formatRWF(item.total_price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Automated WhatsApp Cloud API Status */}
            <div className="p-3.5 rounded-xl bg-[#0A0A0A] border border-[#262626] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-white">
                  <MessageCircle className="w-4 h-4 text-[#DC2626]" />
                  <span>WhatsApp Order Notifications</span>
                  {waConfigured === false && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-red-950/70 border border-red-800 text-red-200">
                      Not configured
                    </span>
                  )}
                  {waConfigured === true && !waTableAvailable && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-neutral-800 border border-neutral-600 text-neutral-200">
                      Migration pending
                    </span>
                  )}
                </div>
                {authToken && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={waStatusLoading || waRetrying !== null}
                      onClick={loadWhatsAppStatus}
                      className="px-2.5 py-1 rounded-lg bg-[#1A1A1A] hover:bg-[#262626] border border-[#333333] text-neutral-200 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${waStatusLoading ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                    <button
                      type="button"
                      disabled={waRetrying !== null}
                      onClick={() => handleRetryWhatsApp('both')}
                      className="px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${waRetrying === 'both' ? 'animate-spin' : ''}`} />
                      <span>{waRetrying === 'both' ? 'Sending...' : 'Send / Retry Both'}</span>
                    </button>
                  </div>
                )}
              </div>

              {waNotice && (
                <div className="text-[11px] text-neutral-300 bg-[#141414] border border-[#2F2F2F] rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626] shrink-0 mt-0.5" />
                  <span>{waNotice}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(['admin', 'customer'] as const).map((role) => {
                  const rec = waRecords.find((r) => r.recipient_type === role);
                  const statusLabel = rec ? rec.status.toUpperCase() : waConfigured === false ? 'NOT CONFIGURED' : 'NOT SENT';
                  const badgeClass =
                    rec?.status === 'sent'
                      ? 'bg-emerald-950/70 border-emerald-700 text-emerald-300'
                      : rec?.status === 'failed'
                      ? 'bg-red-950/80 border-red-700 text-red-200'
                      : rec?.status === 'pending'
                      ? 'bg-neutral-800 border-neutral-600 text-neutral-200'
                      : 'bg-[#141414] border-[#2A2A2A] text-neutral-400';

                  return (
                    <div
                      key={role}
                      className="p-2.5 rounded-lg bg-[#111111] border border-[#242424] flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white capitalize">
                          {role === 'admin' ? 'Store Admin Alert' : 'Customer Confirmation'}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${badgeClass}`}>
                          {statusLabel}
                        </span>
                      </div>
                      {rec?.recipient_phone && (
                        <div className="text-[11px] font-mono text-neutral-300">
                          To: +{rec.recipient_phone.replace(/^\+/, '')}
                          {rec.attempts > 1 ? ` · ${rec.attempts} attempts` : ''}
                        </div>
                      )}
                      {rec?.sent_at && rec.status === 'sent' && (
                        <div className="text-[10px] text-neutral-400">
                          Sent: {formatDate(rec.sent_at)}
                        </div>
                      )}
                      {rec?.error_message && (
                        <div className="text-[10px] text-red-300 break-words">
                          {rec.error_message}
                        </div>
                      )}
                      {authToken && (rec?.status === 'failed' || rec?.status === 'skipped') && (
                        <button
                          type="button"
                          disabled={waRetrying !== null}
                          onClick={() => handleRetryWhatsApp(role)}
                          className="mt-1 self-start px-2 py-0.5 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          {waRetrying === role ? 'Retrying...' : `Retry ${role}`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Totals & Receive Controls */}
            <div className="p-4 rounded-xl bg-[#0A0A0A] border border-[#19273D] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-slate-400">
                  Order Total: <strong className="text-base font-mono text-[#DC2626] ml-1">{formatRWF(order.total_amount)}</strong>
                </div>
                <div className="text-[11px] text-slate-400">
                  Method: <strong className="uppercase text-slate-200">{order.payment_method}</strong> · Workflow:{' '}
                  <strong className="text-white">{order.status || order.payment_status.toUpperCase()}</strong> · Delivery Fee:{' '}
                  <strong className="text-slate-200">
                    {order.delivery_method === 'pickup' || String(order.district || '').trim().toLowerCase() === 'shop pickup'
                      ? 'FREE (Shop Pickup)'
                      : order.delivery_fee_status === 'to_confirm'
                      ? '0 RWF (To confirm)'
                      : order.delivery_fee_status === 'free_delivery' || Number(order.delivery_fee) === 0
                      ? 'FREE (0 RWF)'
                      : formatRWF(order.delivery_fee)}
                  </strong>
                  {Number(order.heavy_fee) > 0 ? ` (incl. Heavy/Tier ${formatRWF(Number(order.heavy_fee))})` : ''}
                </div>
                {order.transaction_id && (
                  <div className="text-[11px] text-amber-300 break-words space-y-1">
                    <div>
                      Manual MoMo Paid By: <strong>{order.transaction_id}</strong>
                      {order.payment_phone ? ` (Phone: ${order.payment_phone})` : ''}
                    </div>
                    {order.payment_message && (
                      <div className="text-slate-300 bg-slate-900/70 border border-slate-700 rounded p-1.5 break-words">
                        Msg: {order.payment_message}
                      </div>
                    )}
                    {order.payment_screenshot_url && (
                      <a
                        href={order.payment_screenshot_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 text-sky-300 hover:underline"
                      >
                        <img
                          src={order.payment_screenshot_url}
                          alt="Payment screenshot"
                          className="w-12 h-12 rounded object-cover border border-slate-700"
                        />
                        <span>View payment screenshot</span>
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {String(order.status || '').toUpperCase() === 'PENDING_VERIFICATION' && (
                  <>
                    <button
                      type="button"
                      disabled={updating}
                      onClick={() => handleVerifyManualMomo('approve')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Approve MoMo Paid</span>
                    </button>
                    <button
                      type="button"
                      disabled={updating}
                      onClick={() => handleVerifyManualMomo('reject')}
                      className="px-3 py-1.5 rounded-lg bg-rose-900 hover:bg-rose-800 text-rose-100 font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </>
                )}

                {String(order.status || '').toUpperCase() === 'COD_PENDING' && (
                  <button
                    type="button"
                    disabled={updating}
                    onClick={handleConfirmCod}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirm COD Collected</span>
                  </button>
                )}

                {order.order_status !== 'completed' && order.order_status !== 'returned' && order.order_status !== 'cancelled' && (
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => handleStatusChange('processing', undefined, 'out_for_delivery')}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>
                      {order.delivery_method === 'pickup' || String(order.district || '').trim().toLowerCase() === 'shop pickup'
                        ? 'Ready for Pickup'
                        : 'Out for Delivery'}
                    </span>
                  </button>
                )}

                {order.order_status !== 'completed' && order.order_status !== 'returned' && order.order_status !== 'cancelled' && (
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => handleStatusChange('completed', 'paid', 'delivered')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Delivered & Paid</span>
                  </button>
                )}

                <a
                  href={generateWhatsAppCustomerTrackingUrl({
                    orderNumber: order.order_number,
                    customerName: order.customer_name,
                    customerPhone: order.customer_phone,
                    trackingStage: order.tracking_stage || (order.order_status === 'completed' ? 'delivered' : 'confirmed'),
                    totalAmount: order.total_amount,
                    deliveryAddress: order.delivery_address,
                    trackingNotes: order.tracking_notes
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp Client</span>
                </a>

                <button
                  type="button"
                  onClick={() => onPrintReceipt(order)}
                  className="px-3 py-1.5 rounded-lg bg-[#1C1C1C] hover:bg-[#262626] text-white font-semibold flex items-center gap-1.5 border border-[#2A2A2A] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Receipt</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
