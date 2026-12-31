import React from 'react';
import {
  X,
  Printer,
  CheckCircle,
  MessageCircle,
  MapPin,
  ExternalLink,
  Truck,
  Calendar,
  ShieldCheck,
  Clock,
  Store
} from 'lucide-react';
import { Order } from '../types/index.ts';
import { formatRWF, formatDate } from '../utils/formatters.ts';
import { resolveLogoUrl } from '../utils/assetUrl.ts';
import { useApp } from '../context/AppContext.tsx';
import { generateWhatsAppOrderAlertUrl } from '../services/visitorTracking.ts';
import { buildGoogleMapsPinLink } from '../data/rwandaLocations.ts';

interface ReceiptModalProps {
  order: Order | null;
  onClose: () => void;
}

const STATUS_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  PAID: { label: 'PAID', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  PENDING_VERIFICATION: {
    label: 'PENDING VERIFICATION',
    cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40'
  },
  COD_PENDING: {
    label: 'CASH ON DELIVERY (PENDING)',
    cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40'
  },
  WAITING_FOR_WHATSAPP_CONFIRMATION: {
    label: 'WAITING FOR WHATSAPP CONFIRMATION',
    cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
  },
  PAYMENT_FAILED: {
    label: 'PAYMENT FAILED',
    cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40'
  }
};

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ order, onClose }) => {
  const { settings } = useApp();

  if (!order) return null;

  const productSummary =
    order.items && order.items.length > 0
      ? order.items
          .map((i) => (i.quantity > 1 ? `${i.product_name} (x${i.quantity})` : i.product_name))
          .join(', ')
      : 'Atlas Store Order';

  const whatsappOrderUrl = generateWhatsAppOrderAlertUrl(
    {
      orderNumber: order.order_number,
      customerName: order.full_name || order.customer_name,
      customerPhone: order.phone || order.customer_phone,
      customerEmail: order.customer_email,
      deliveryAddress: order.address || order.delivery_address,
      district: order.district,
      productSummary,
      totalAmount: order.total_amount,
      paymentMethod: order.payment_method
    },
    settings.whatsapp || settings.phone || '0784712373'
  );

  const mapsLink =
    order.maps_link ||
    buildGoogleMapsPinLink(order.latitude ?? order.delivery_lat, order.longitude ?? order.delivery_lng);

  const heavyFee = Math.max(0, Number(order.heavy_fee) || 0);
  const totalDeliveryFee = Math.max(0, Number(order.delivery_fee) || 0);
  const baseDeliveryFee = Math.max(0, totalDeliveryFee - heavyFee);
  const isPickup =
    order.delivery_method === 'pickup' ||
    String(order.district || '').trim().toLowerCase() === 'shop pickup' ||
    String(order.address || order.delivery_address || '').trim().toLowerCase().startsWith('shop pickup');
  const feeStatus = order.delivery_fee_status;
  const statusKey = (order.status || (order.payment_status === 'paid' ? 'PAID' : 'PENDING_VERIFICATION')).toUpperCase();
  const statusBadge = STATUS_BADGE_MAP[statusKey] || {
    label: statusKey.replace(/_/g, ' '),
    cls: 'bg-slate-700 text-slate-200 border-slate-600'
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-xl bg-[#0F172A] border border-[#2A2A2A] rounded-2xl shadow-2xl overflow-hidden my-3 sm:my-6 print:bg-white print:border-none print:shadow-none print:text-black">
        {/* Header Actions (No-print) */}
        <div className="no-print px-4 sm:px-6 py-3.5 sm:py-4 bg-[#0B1220] border-b border-[#262626] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>Order Recorded · {order.order_number}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg bg-[#262626] hover:bg-[#2A3F63] text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Receipt</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div className="p-4 sm:p-8 space-y-5 text-slate-100 print:text-black print:p-0">
          {/* Business Header */}
          <div className="text-center space-y-1 pb-4 border-b border-[#2A2A2A] print:border-slate-300">
            <div className="flex justify-center mb-2">
              <img
                src={resolveLogoUrl(settings.logo_url)}
                alt={settings.business_name || 'Lambert Wamamaye Shop'}
                className="h-14 w-auto max-w-[160px] object-contain rounded-lg bg-black border border-neutral-800 print:bg-black"
              />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white print:text-black">
              {settings.business_name || 'ATLAS STORE LTD'}
            </h2>
            <p className="text-[13px] sm:text-[11px] font-semibold text-red-400 print:text-slate-700">
              {settings.owner_name || 'Mwizerwa Lambert (Chez Lambert Wamamaye ku Kiranguzo)'}
            </p>
            <p className="text-[13px] sm:text-xs text-slate-400 print:text-slate-600">
              {settings.address ||
                'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04'}
            </p>
            <p className="text-[13px] sm:text-xs text-slate-400 print:text-slate-600 font-mono break-words">
              Call / WhatsApp: {settings.phone || '0784712373'} / {settings.secondary_phone || '0787392648'} ·{' '}
              {settings.email || 'atlasstoreltd@gmail.com'}
            </p>
          </div>

          {/* Order Number & Status Highlight */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1C1C1C] print:bg-slate-100 p-3.5 rounded-xl border border-[#2A2A2A] print:border-slate-300">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 print:text-slate-500 block">
                Order Number
              </span>
              <strong className="text-lg font-mono font-black text-white print:text-black">
                {order.order_number}
              </strong>
            </div>
            <div className="text-right">
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[10px] font-extrabold uppercase tracking-wide ${statusBadge.cls}`}
              >
                {statusBadge.label}
              </span>
              <div className="text-[10px] font-mono text-slate-400 print:text-slate-600 mt-1">
                {formatDate(order.created_at)}
              </div>
            </div>
          </div>

          {/* Customer, Address & Payment Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13.5px] sm:text-xs">
            <div className="space-y-1">
              <span className="text-slate-400 print:text-slate-500 block text-[10px] uppercase font-bold">
                {isPickup ? 'Customer & Shop Pickup' : 'Customer & Delivery Details'}
              </span>
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-[#1C1C1C] border border-[#2A2A2A] text-white print:bg-slate-100 print:text-black print:border-slate-300">
                {isPickup ? (
                  <>
                    <Store className="w-3 h-3 text-emerald-400 print:text-emerald-700" />
                    <span>Shop Pickup (FREE)</span>
                  </>
                ) : (
                  <>
                    <Truck className="w-3 h-3 text-[#DC2626] print:text-red-700" />
                    <span>Home Delivery</span>
                  </>
                )}
              </div>
              <div className="font-bold text-white print:text-black">
                {order.full_name || order.customer_name}
              </div>
              <div className="text-slate-300 print:text-slate-700 font-mono">
                {order.phone || order.customer_phone}
              </div>
              <div className="text-slate-300 print:text-slate-700">
                {order.address || order.delivery_address}
              </div>
              {!isPickup && order.district && order.district !== 'Flexible' && (
                <div className="text-[11px] text-slate-400 print:text-slate-600">
                  Area: <strong className="text-slate-200 print:text-black">{order.district}</strong>
                  {order.sector ? (
                    <>
                      {' '}
                      · Sector/Town: <strong className="text-slate-200 print:text-black">{order.sector}</strong>
                    </>
                  ) : null}
                </div>
              )}
              {mapsLink && !isPickup && (
                <a
                  href={mapsLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-red-400 hover:text-red-300 font-semibold print:text-blue-700"
                >
                  <MapPin className="w-3 h-3" />
                  <span>Open Pin on Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <div className="space-y-1 sm:text-right">
              <span className="text-slate-400 print:text-slate-500 block text-[10px] uppercase font-bold">
                Payment &amp; Fulfillment
              </span>
              <div className="font-bold uppercase text-[#DC2626] print:text-black">
                {order.payment_method}
                {order.payment_mode ? ` (${order.payment_mode})` : ''}
              </div>
              {order.transaction_id && (
                <div className="text-[12.5px] sm:text-[11px] text-amber-300 print:text-slate-700 break-words">
                  Paid by: <strong className="font-semibold">{order.transaction_id}</strong>
                </div>
              )}
              {order.payment_message && (
                <div className="text-[12px] sm:text-[10.5px] text-slate-300 print:text-slate-600 break-words">
                  Msg: {order.payment_message}
                </div>
              )}
              {order.payment_screenshot_url && (
                <div className="flex sm:justify-end pt-1">
                  <img
                    src={order.payment_screenshot_url}
                    alt="Payment screenshot"
                    className="w-16 h-16 rounded-lg object-cover border border-[#2A2A2A] print:border-slate-300"
                  />
                </div>
              )}
              {order.delivery_vehicle && (
                <div className="text-[11px] text-slate-200 print:text-black flex sm:justify-end items-center gap-1">
                  {isPickup ? (
                    <Store className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Truck className="w-3.5 h-3.5 text-red-400" />
                  )}
                  <span>{order.delivery_vehicle}</span>
                </div>
              )}
              <div className="text-[11px] text-slate-300 print:text-slate-700 flex sm:justify-end items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  {order.delivery_date
                    ? `Preferred Date: ${order.delivery_date}`
                    : isPickup
                    ? 'Collect at shop after confirmation'
                    : 'Flexible schedule / confirmed on call'}
                </span>
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="pt-2 overflow-x-auto">
            <table className="w-full text-[13px] sm:text-xs text-left min-w-[280px]">
              <thead>
                <tr className="border-b border-[#2A2A2A] print:border-slate-300 text-slate-400 print:text-slate-600 font-medium">
                  <th className="py-2">Item</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Price</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626] print:divide-slate-200">
                {order.items && order.items.length > 0 ? (
                  order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5">
                        <div className="font-medium text-white print:text-black">{item.product_name}</div>
                        <div className="text-[11.5px] sm:text-[10px] text-slate-400 print:text-slate-500 font-mono break-all">
                          {item.product_sku}
                        </div>
                      </td>
                      <td className="py-2.5 text-center font-mono">{item.quantity}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">
                        {formatRWF(item.unit_price)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-medium tabular-nums">
                        {formatRWF(item.total_price)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-3 text-center text-slate-400">
                      Order items recorded
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Shipment Split Summary if Applicable */}
          {Array.isArray(order.shipment_plan) && order.shipment_plan.length > 1 && (
            <div className="p-3 rounded-xl bg-[#1C1C1C] print:bg-slate-50 border border-[#2A2A2A] print:border-slate-300 space-y-1 text-[11px]">
              <div className="font-bold text-red-400 print:text-slate-800">
                Split Dispatch Plan ({order.shipment_plan.length} Shipments):
              </div>
              {order.shipment_plan.map((sh) => (
                <div key={sh.shipmentIndex} className="flex justify-between text-slate-300 print:text-slate-700">
                  <span>
                    #{sh.shipmentIndex}: {sh.vehicle}
                  </span>
                  <span className="font-mono">{sh.totalWeightKg} kg</span>
                </div>
              ))}
            </div>
          )}

          {/* Financial Breakdown */}
          <div className="pt-3 border-t border-[#2A2A2A] print:border-slate-300 space-y-1.5 text-[13.5px] sm:text-xs">
            <div className="flex justify-between text-slate-400 print:text-slate-600">
              <span>Products Subtotal</span>
              <span className="font-mono tabular-nums">{formatRWF(order.subtotal)}</span>
            </div>
            {order.discount_amount > 0 && (
              <div className="flex justify-between text-emerald-400 print:text-emerald-700">
                <span>Promo Discount</span>
                <span className="font-mono tabular-nums">-{formatRWF(order.discount_amount)}</span>
              </div>
            )}
            {isPickup ? (
              <div className="flex justify-between text-emerald-400 print:text-emerald-700 font-semibold">
                <span>Delivery Method (Shop Pickup)</span>
                <span className="font-mono">FREE (0 RWF)</span>
              </div>
            ) : statusKey === 'WAITING_FOR_WHATSAPP_CONFIRMATION' || feeStatus === 'to_confirm' ? (
              <div className="flex justify-between text-slate-300 print:text-slate-700">
                <span>Delivery Fee ({order.district || 'Custom Area'})</span>
                <span className="font-mono">0 RWF now (confirm if extra needed)</span>
              </div>
            ) : feeStatus === 'free_delivery' || totalDeliveryFee === 0 ? (
              <div className="flex justify-between text-emerald-400 print:text-emerald-700 font-semibold">
                <span>Delivery Fee</span>
                <span className="font-mono">FREE (0 RWF)</span>
              </div>
            ) : (
              <>
                <div className="flex justify-between text-slate-400 print:text-slate-600">
                  <span>Delivery Base ({order.district})</span>
                  <span className="font-mono tabular-nums">{formatRWF(baseDeliveryFee)}</span>
                </div>
                {heavyFee > 0 && (
                  <div className="flex justify-between text-slate-400 print:text-slate-600">
                    <span>Category / Weight Fee</span>
                    <span className="font-mono tabular-nums">+{formatRWF(heavyFee)}</span>
                  </div>
                )}
              </>
            )}
            <div className="flex justify-between text-base font-bold text-white print:text-black pt-2 border-t border-[#262626] print:border-slate-300">
              <span>
                {statusKey === 'WAITING_FOR_WHATSAPP_CONFIRMATION'
                  ? 'Products Subtotal (Delivery Quote Pending)'
                  : 'Total Amount'}
              </span>
              <span className="font-mono tabular-nums text-[#DC2626] print:text-black">
                {formatRWF(order.total_amount)}
              </span>
            </div>
          </div>

          {/* 3 Trust Badges */}
          <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2 pt-2 text-center text-[12px] sm:text-[10px] font-bold text-slate-300 print:text-slate-700">
            <div className="p-2 rounded-lg bg-[#1C1C1C] print:bg-slate-100 border border-[#2A2A2A] print:border-slate-300 flex flex-row min-[380px]:flex-col items-center justify-center gap-1.5 min-[380px]:gap-1">
              <ShieldCheck className="w-4 h-4 text-emerald-400 print:text-emerald-700 shrink-0" />
              <span>Secure Payment</span>
            </div>
            <div className="p-2 rounded-lg bg-[#1C1C1C] print:bg-slate-100 border border-[#2A2A2A] print:border-slate-300 flex flex-row min-[380px]:flex-col items-center justify-center gap-1.5 min-[380px]:gap-1">
              <Clock className="w-4 h-4 text-red-400 print:text-red-700 shrink-0" />
              <span>{isPickup ? 'Free Shop Pickup' : 'Flexible Delivery & Pickup'}</span>
            </div>
            <div className="p-2 rounded-lg bg-[#1C1C1C] print:bg-slate-100 border border-[#2A2A2A] print:border-slate-300 flex flex-row min-[380px]:flex-col items-center justify-center gap-1.5 min-[380px]:gap-1">
              <Truck className="w-4 h-4 text-sky-400 print:text-sky-700 shrink-0" />
              <span>MTN MoMo Accepted</span>
            </div>
          </div>

          {/* Footer Notice */}
          <div className="pt-3 border-t border-[#2A2A2A] print:border-slate-300 text-center text-[13px] sm:text-[11px] text-slate-400 print:text-slate-600">
            <p className="font-medium text-slate-300 print:text-black mb-1">
              Murakoze Cyane / Thank you for shopping with Atlas Store!
            </p>
            <p>Goods purchased in genuine packaging are covered by 1-Year Local Warranty in Rwanda.</p>
          </div>
        </div>

        {/* Actions at Bottom (No-print) */}
        <div className="no-print p-4 bg-[#0B1220] border-t border-[#262626] flex flex-col sm:flex-row gap-2">
          <a
            href={whatsappOrderUrl}
            target="_blank"
            rel="noreferrer"
            className="flex-1 py-3 sm:py-2.5 min-h-[46px] sm:min-h-0 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[13.5px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Track on WhatsApp ({settings.whatsapp || settings.phone || '0784712373'})</span>
          </a>
          <button
            onClick={onClose}
            className="sm:w-28 py-2.5 rounded-xl bg-[#1C1C1C] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
