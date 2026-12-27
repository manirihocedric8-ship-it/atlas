import React from 'react';
import {
  Truck,
  Bike,
  Calendar,
  AlertTriangle,
  MessageCircle,
  CheckCircle2,
  ArrowLeft,
  Package,
  MapPin,
  CreditCard,
  ShieldCheck,
  Loader2,
  BookmarkCheck
} from 'lucide-react';
import {
  CartItem,
  CheckoutDeliveryConfig,
  DeliveryCalculationResult
} from '../../types/index.ts';
import { formatRWF } from '../../utils/formatters.ts';
import {
  calculateCartDeliveryForItems,
  getSelectableDeliveryDates,
  buildOutsideKigaliWhatsAppUrl
} from '../../utils/deliveryCalculator.ts';
import { CheckoutFormState } from './types.ts';

interface StepSummaryProps {
  form: CheckoutFormState;
  config: CheckoutDeliveryConfig;
  cart: CartItem[];
  subtotal: number;
  discountAmount: number;
  isSubmitting: boolean;
  onChange: (patch: Partial<CheckoutFormState>) => void;
  onBackToAddress: () => void;
  onBackToPayment: () => void;
  onConfirmOrder: (calculation: DeliveryCalculationResult, isOutsideWhatsappSave: boolean) => void;
}

export const StepSummary: React.FC<StepSummaryProps> = ({
  form,
  config,
  cart,
  subtotal,
  discountAmount,
  isSubmitting,
  onChange,
  onBackToAddress,
  onBackToPayment,
  onConfirmOrder
}) => {
  const localCalc = calculateCartDeliveryForItems(cart, {
    district: form.district,
    sector: form.sector,
    latitude: form.latitude,
    longitude: form.longitude,
    geocodeMetadata: form.geocodeMetadata,
    config
  });

  const delivery = localCalc;
  const totalToPay = delivery.isOutsideKigali
    ? Math.max(0, subtotal - discountAmount)
    : Math.max(0, subtotal - discountAmount + delivery.totalDeliveryFee);

  const selectableDates = getSelectableDeliveryDates(config, 21, 1);
  const needsDateSelection = delivery.requiresDateBooking;
  const showDatePicker = delivery.showDateCalendar;
  const dateMissing = needsDateSelection && !form.deliveryDate;

  const productSummary = cart
    .map((c) => (c.quantity > 1 ? `${c.product.name} (x${c.quantity})` : c.product.name))
    .join(', ');

  const whatsAppUrl = buildOutsideKigaliWhatsAppUrl({
    whatsappNumber: config.whatsappNumber,
    customerName: form.fullName,
    location: [form.street, form.landmark, form.sector, form.district].filter(Boolean).join(', '),
    productSummary,
    amountRwf: Math.max(0, subtotal - discountAmount)
  });

  const paymentLabel = `MTN Mobile Money (${
    form.mobilePayMode === 'gateway' ? 'Gateway Verified' : `Paid by: ${form.transactionId}`
  })`;

  return (
    <div className="space-y-4 text-[14px] sm:text-xs">
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 sm:p-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[16px] sm:text-sm font-extrabold text-slate-900">
            Step 3: Order Summary &amp; Delivery Calculation
          </h3>
          <p className="text-[13px] sm:text-[11px] text-slate-600">
            Review delivery vehicle, weight tier fee, and confirm your order.
          </p>
        </div>
      </div>

      {/* Quick Editable Summary of Step 1 & Step 2 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-slate-800 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-orange-600" /> Delivery Address
            </span>
            <button
              type="button"
              onClick={onBackToAddress}
              className="text-[13px] sm:text-[11px] font-bold text-orange-600 hover:underline cursor-pointer shrink-0 py-1 px-1"
            >
              Edit
            </button>
          </div>
          <div className="text-slate-900 font-bold break-words">{form.fullName}</div>
          <div className="text-slate-600 font-mono break-all">{form.phone}</div>
          <div className="text-slate-600 break-words">
            {[form.street, form.landmark, form.sector, form.district, 'Kigali']
              .filter(Boolean)
              .join(', ')}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-extrabold text-slate-800 flex items-center gap-1 min-w-0">
              <CreditCard className="w-3.5 h-3.5 text-orange-600 shrink-0" /> Payment Method
            </span>
            {!delivery.isOutsideKigali && (
              <button
                type="button"
                onClick={onBackToPayment}
                className="text-[13px] sm:text-[11px] font-bold text-orange-600 hover:underline cursor-pointer shrink-0 py-1 px-1"
              >
                Edit
              </button>
            )}
          </div>
          {delivery.isOutsideKigali ? (
            <div className="text-emerald-800 font-semibold break-words">
              WhatsApp Quotation Only (No auto charge outside Kigali)
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="text-slate-800 font-semibold break-words">{paymentLabel}</div>
              {form.paymentMessage.trim() && (
                <div className="text-[12px] sm:text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-2 break-words">
                  {form.paymentMessage.trim()}
                </div>
              )}
              {form.paymentScreenshotDataUrl && (
                <div className="flex items-center gap-2 pt-0.5">
                  <img
                    src={form.paymentScreenshotDataUrl}
                    alt="Payment screenshot"
                    className="w-10 h-10 rounded-md object-cover border border-slate-200 shrink-0"
                  />
                  <span className="text-[12px] sm:text-[11px] font-semibold text-emerald-700 truncate">
                    Screenshot attached
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* OUTSIDE KIGALI -> HIDE AUTO PRICING & PAYMENT; SHOW GREEN WHATSAPP BOX */}
      {delivery.isOutsideKigali ? (
        <div className="rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-4 space-y-3 text-emerald-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-extrabold text-sm text-emerald-900">
                Outside Kigali Delivery — WhatsApp Quotation
              </h4>
              <p className="text-[13.5px] sm:text-xs text-emerald-900 mt-1 leading-relaxed">
                We deliver only in Kigali with automatic price. For delivery outside Kigali, please contact us on WhatsApp for help.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-emerald-200 p-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-slate-700">WhatsApp Customer Care:</span>
            <span className="font-mono font-black text-[15px] sm:text-sm text-emerald-800">
              {config.whatsappNumber}
            </span>
          </div>

          <div className="bg-white rounded-xl border border-emerald-200 p-3 space-y-1 text-[13.5px] sm:text-xs">
            <div className="flex justify-between gap-2 text-slate-700">
              <span>Products Subtotal:</span>
              <span className="font-mono font-bold">{formatRWF(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between gap-2 text-emerald-700">
                <span>Discount:</span>
                <span className="font-mono font-bold">-{formatRWF(discountAmount)}</span>
              </div>
            )}
            <div className="flex flex-wrap justify-between gap-2 font-bold text-slate-900 pt-1 border-t border-slate-100">
              <span>Delivery Price:</span>
              <span className="text-emerald-700">Confirmed on WhatsApp</span>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noreferrer"
              className="w-full min-h-[48px] sm:min-h-0 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[14px] sm:text-xs flex items-center justify-center gap-2 shadow-sm"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Chat on WhatsApp</span>
            </a>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onConfirmOrder(delivery, true)}
              className="w-full min-h-[48px] sm:min-h-0 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[14px] sm:text-xs flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving Quote Request...</span>
                </>
              ) : (
                <>
                  <BookmarkCheck className="w-4 h-4" />
                  <span>Save Order (Waiting for WhatsApp Confirmation)</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        /* KIGALI AUTOMATIC DELIVERY BREAKDOWN */
        <>
          {/* Assigned Vehicle Banner */}
          <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3.5 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0">
                  {delivery.category === 'light' || delivery.category === 'medium' ? (
                    <Bike className="w-5 h-5" />
                  ) : (
                    <Truck className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-[10px] font-extrabold uppercase tracking-wide text-orange-800">
                    Assigned Delivery Vehicle · {delivery.category.replace('_', ' ')} ({delivery.totalWeightKg} kg)
                  </div>
                  <div className="font-extrabold text-[15px] sm:text-sm text-slate-900">
                    {delivery.assignedVehicle}
                  </div>
                  <div className="text-[13px] sm:text-[11px] font-medium text-slate-700 mt-0.5">
                    {delivery.deliveryMessage}
                  </div>
                </div>
              </div>
            </div>

            {/* Split Shipment Plan (when combined weight > 100kg or heavy items mixed) */}
            {delivery.splitRequired && delivery.shipments.length > 1 && (
              <div className="pt-2 border-t border-orange-200/80 space-y-1.5">
                <div className="text-[13px] sm:text-[11px] font-extrabold text-orange-950 flex items-center gap-1">
                  <Package className="w-3.5 h-3.5 shrink-0" />
                  <span>Multi-Shipment Safe Dispatch ({delivery.shipments.length} Vehicles):</span>
                </div>
                {delivery.shipments.map((sh) => (
                  <div
                    key={sh.shipmentIndex}
                    className="bg-white rounded-lg border border-orange-200 px-2.5 py-2 sm:py-1.5 text-[13px] sm:text-[11px] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900">
                        Shipment #{sh.shipmentIndex}: {sh.vehicle}
                      </span>
                      <div className="text-[12px] sm:text-[10px] text-slate-500">
                        {sh.items.map((it) => `${it.product_name} (x${it.quantity})`).join(', ')}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-slate-700 shrink-0">
                      {sh.totalWeightKg} kg
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Delivery Date Section */}
          {delivery.isSameDay && !showDatePicker ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex items-center gap-2.5 text-emerald-900">
              <Calendar className="w-4 h-4 text-emerald-700 shrink-0" />
              <div>
                <div className="font-bold text-[14px] sm:text-xs">Same Day Kigali Express</div>
                <div className="text-[13px] sm:text-[11px] text-emerald-800">
                  Your order qualifies for Same Day Motorcycle dispatch in Kigali.
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-orange-600" />
                  <span>
                    {needsDateSelection
                      ? 'Book Required Delivery Date (Very Heavy) *'
                      : 'Choose Available Delivery Date (Heavy — Next Day+)'}
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-1.5 max-h-48 sm:max-h-40 overflow-y-auto pr-1">
                {selectableDates.map((slot) => {
                  const selected = form.deliveryDate === slot.date;
                  const dt = new Date(`${slot.date}T12:00:00`);
                  const dayLabel = dt.toLocaleDateString('en-RW', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric'
                  });
                  return (
                    <button
                      key={slot.date}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => onChange({ deliveryDate: slot.date })}
                      title={slot.reason || `Book delivery on ${slot.date}`}
                      className={`p-2 min-h-[48px] sm:min-h-0 rounded-lg border text-center transition-all ${
                        !slot.available
                          ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed'
                          : selected
                          ? 'bg-orange-600 border-orange-600 text-white font-bold shadow-xs cursor-pointer'
                          : 'bg-white border-slate-300 text-slate-800 hover:border-orange-400 cursor-pointer'
                      }`}
                    >
                      <div className="text-[12px] sm:text-[10px] font-bold">{dayLabel}</div>
                      <div className="text-[11px] sm:text-[9px] opacity-80 font-mono">{slot.date.slice(5)}</div>
                    </button>
                  );
                })}
              </div>
              {dateMissing && (
                <p className="text-[12.5px] sm:text-[11px] text-rose-600 font-bold">
                  Please select a delivery date above for Very Heavy appliances before placing your order.
                </p>
              )}
            </div>
          )}

          {/* Clear Financial Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
            <div className="flex justify-between text-slate-700">
              <span>Products ({cart.reduce((s, c) => s + c.quantity, 0)} items):</span>
              <span className="font-mono font-bold text-slate-900">{formatRWF(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Promo Discount:</span>
                <span className="font-mono font-bold">-{formatRWF(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-700">
              <span>Delivery Base ({delivery.district}):</span>
              <span className="font-mono font-semibold">{formatRWF(delivery.baseFee)}</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>
                Weight / Category Fee ({delivery.category.replace('_', ' ')}):
              </span>
              <span className="font-mono font-semibold">+{formatRWF(delivery.weightFee)}</span>
            </div>
            <div className="flex justify-between text-slate-800 font-bold pt-1 border-t border-slate-100">
              <span>Total Delivery:</span>
              <span className="font-mono">{formatRWF(delivery.totalDeliveryFee)}</span>
            </div>
            <div className="flex justify-between items-center text-base font-black text-slate-900 pt-2 border-t border-slate-200">
              <span>TOTAL TO PAY:</span>
              <span className="font-mono text-orange-600">{formatRWF(totalToPay)}</span>
            </div>
          </div>

          {/* Optional Delivery Notes */}
          <div>
            <label className="block text-[13px] sm:text-[11px] font-bold text-slate-700 mb-1">
              Rider Notes (Optional)
            </label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => onChange({ notes: e.target.value })}
              placeholder="Gate color, floor number, call on arrival..."
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col-reverse min-[400px]:flex-row items-stretch min-[400px]:items-center gap-2">
            <button
              type="button"
              onClick={onBackToPayment}
              className="px-4 py-3 min-h-[46px] sm:min-h-0 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-[14px] sm:text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Edit Payment</span>
            </button>

            <button
              type="button"
              disabled={isSubmitting || dateMissing}
              onClick={() => onConfirmOrder(delivery, false)}
              className="flex-1 py-3 min-h-[48px] sm:min-h-0 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-[14px] sm:text-xs flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer shadow-md"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>Completing Order...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Place Order ({formatRWF(totalToPay)})</span>
                </>
              )}
            </button>
          </div>

          {/* Trust Badges Footer */}
          <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-1.5 pt-1 text-[11.5px] sm:text-[10px] text-center font-bold text-slate-600">
            <div className="p-2 sm:p-1.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-row min-[360px]:flex-col items-center justify-center gap-1.5 min-[360px]:gap-0.5">
              <ShieldCheck className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-emerald-600 shrink-0" />
              <span>Secure Payment</span>
            </div>
            <div className="p-2 sm:p-1.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-row min-[360px]:flex-col items-center justify-center gap-1.5 min-[360px]:gap-0.5">
              <Truck className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-orange-600 shrink-0" />
              <span>Fast Kigali Delivery</span>
            </div>
            <div className="p-2 sm:p-1.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-row min-[360px]:flex-col items-center justify-center gap-1.5 min-[360px]:gap-0.5">
              <CheckCircle2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-blue-600 shrink-0" />
              <span>MTN MoMo Only</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
