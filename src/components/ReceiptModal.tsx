import React from 'react';
import { X, Printer, CheckCircle, MessageCircle } from 'lucide-react';
import { Order } from '../types/index.ts';
import { formatRWF, formatDate } from '../utils/formatters.ts';
import { useApp } from '../context/AppContext.tsx';
import { generateWhatsAppOrderAlertUrl } from '../services/visitorTracking.ts';

interface ReceiptModalProps {
  order: Order | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ order, onClose }) => {
  const { settings } = useApp();

  if (!order) return null;

  const productSummary =
    order.items && order.items.length > 0
      ? order.items.map((i) => (i.quantity > 1 ? `${i.product_name} (x${i.quantity})` : i.product_name)).join(', ')
      : 'Atlas Store Order';

  const whatsappOrderUrl = generateWhatsAppOrderAlertUrl(
    {
      orderNumber: order.order_number,
      customerName: order.customer_name,
      customerPhone: order.customer_phone,
      customerEmail: order.customer_email,
      deliveryAddress: order.delivery_address,
      district: order.district,
      productSummary,
      totalAmount: order.total_amount,
      paymentMethod: order.payment_method
    },
    settings.whatsapp || settings.phone
  );

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-lg bg-[#0F172A] border border-[#233554] rounded-2xl shadow-2xl overflow-hidden my-6 print:bg-white print:border-none print:shadow-none print:text-black">
        {/* Header Actions (No-print) */}
        <div className="no-print px-6 py-4 bg-[#0B1220] border-b border-[#1E2E48] flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
            <CheckCircle className="w-4 h-4" />
            <span>Order Confirmed & Logged</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg bg-[#1E2E48] hover:bg-[#2A3F63] text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Receipt</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div className="p-8 space-y-6 text-slate-100 print:text-black print:p-0">
          {/* Business Header */}
          <div className="text-center space-y-1 pb-4 border-b border-[#233554] print:border-slate-300">
            {settings.logo_url && (
              <div className="flex justify-center mb-2">
                <img
                  src={settings.logo_url}
                  alt={settings.business_name || 'Atlas Store'}
                  className="h-12 w-auto max-w-[160px] object-contain rounded-lg bg-white p-1"
                />
              </div>
            )}
            <h2 className="text-xl font-bold tracking-tight text-white print:text-black">
              {settings.business_name || 'ATLAS STORE LTD'}
            </h2>
            <p className="text-[11px] font-semibold text-orange-400 print:text-slate-700">
              {settings.owner_name || 'Mwizerwa Lambert (Chez Lambert Wamamaye ku Kiranguzo)'}
            </p>
            <p className="text-xs text-slate-400 print:text-slate-600">
              {settings.address || 'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04'}
            </p>
            <p className="text-xs text-slate-400 print:text-slate-600 font-mono">
              Call / WhatsApp: {settings.phone || '0784712373'} / {settings.secondary_phone || '0787392648'} · {settings.email || 'atlasstoreltd@gmail.com'}
            </p>
            <p className="text-[11px] text-slate-500 font-mono">
              MoMo / Airtel Payment: {settings.momo_number || '0784712373'} ({settings.momo_name || 'Mwizerwa Lambert / Atlas Store Ltd'}) · TIN: {settings.tin_number || '108922340'}
            </p>
          </div>

          {/* Receipt Metadata */}
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-slate-400 print:text-slate-500 block">Receipt / Order No.</span>
              <strong className="text-white print:text-black font-mono text-sm">{order.order_number}</strong>
            </div>
            <div className="text-right">
              <span className="text-slate-400 print:text-slate-500 block">Date & Time</span>
              <span className="font-mono text-slate-200 print:text-black">{formatDate(order.created_at)}</span>
            </div>
            <div>
              <span className="text-slate-400 print:text-slate-500 block">Customer</span>
              <span className="font-medium text-white print:text-black">{order.customer_name}</span>
              <div className="text-slate-400 print:text-slate-600 font-mono">{order.customer_phone}</div>
            </div>
            <div className="text-right">
              <span className="text-slate-400 print:text-slate-500 block">Payment Method</span>
              <span className="font-medium uppercase text-[#E5890A] print:text-black">{order.payment_method}</span>
              <div className="text-slate-400 print:text-slate-600 uppercase">Status: {order.payment_status}</div>
            </div>
          </div>

          {/* Items Table */}
          <div className="pt-2">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#233554] print:border-slate-300 text-slate-400 print:text-slate-600 font-medium">
                  <th className="py-2">Item</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Price</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2E48] print:divide-slate-200">
                {order.items && order.items.length > 0 ? (
                  order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5">
                        <div className="font-medium text-white print:text-black">{item.product_name}</div>
                        <div className="text-[10px] text-slate-400 print:text-slate-500 font-mono">{item.product_sku}</div>
                      </td>
                      <td className="py-2.5 text-center font-mono">{item.quantity}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{formatRWF(item.unit_price)}</td>
                      <td className="py-2.5 text-right font-mono font-medium tabular-nums">{formatRWF(item.total_price)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-3 text-center text-slate-400">Order items recorded</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Financial Breakdown */}
          <div className="pt-3 border-t border-[#233554] print:border-slate-300 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-400 print:text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatRWF(order.subtotal)}</span>
            </div>
            {order.discount_amount > 0 && (
              <div className="flex justify-between text-emerald-400 print:text-emerald-700">
                <span>Discount</span>
                <span className="font-mono tabular-nums">-{formatRWF(order.discount_amount)}</span>
              </div>
            )}
            {order.delivery_fee > 0 && (
              <div className="flex justify-between text-slate-400 print:text-slate-600">
                <span>Delivery ({order.district})</span>
                <span className="font-mono tabular-nums">{formatRWF(order.delivery_fee)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-white print:text-black pt-2 border-t border-[#1E2E48] print:border-slate-300">
              <span>Total Paid / Owed</span>
              <span className="font-mono tabular-nums text-[#E5890A] print:text-black">{formatRWF(order.total_amount)}</span>
            </div>
          </div>

          {/* Footer Notice */}
          <div className="pt-4 border-t border-[#233554] print:border-slate-300 text-center text-[11px] text-slate-400 print:text-slate-600">
            <p className="font-medium text-slate-300 print:text-black mb-1">Murakoze Cyane / Thank you for shopping with Atlas Store!</p>
            <p>Goods purchased in genuine packaging are covered by 1-Year Local Warranty in Rwanda.</p>
          </div>
        </div>

        {/* Actions at Bottom (No-print) */}
        <div className="no-print p-4 bg-[#0B1220] border-t border-[#1E2E48] flex flex-col sm:flex-row gap-2">
          <a
            href={whatsappOrderUrl}
            target="_blank"
            rel="noreferrer"
            className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Send Order to WhatsApp ({settings.whatsapp || settings.phone || '0784712373'})</span>
          </a>
          <button
            onClick={onClose}
            className="sm:w-28 py-2.5 rounded-xl bg-[#16233B] hover:bg-[#1E2E48] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
