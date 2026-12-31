import React from 'react';
import {
  Truck,
  Bike,
  Store,
  Calendar,
  MessageCircle,
  CheckCircle2,
  ArrowLeft,
  Package,
  MapPin,
  CreditCard,
  ShieldCheck,
  Loader2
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
  buildOutsideKigaliWhatsAppUrl,
  DEFAULT_PICKUP_ADDRESS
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
  const delivery = calculateCartDeliveryForItems(cart, {
    deliveryMethod: form.deliveryMethod,
    district: form.district,
    sector: form.sector,
    customLocation: form.customLocation,
    latitude: form.latitude,
    longitude: form.longitude,
    geocodeMetadata: form.geocodeMetadata,
    config
  });

  const isPickup = delivery.deliveryMethod === 'pickup';
  const totalToPay = Math.max(0, subtotal - discountAmount + delivery.totalDeliveryFee);
  const selectableDates = getSelectableDeliveryDates(config, 21, 1);
  const showDatePicker = !isPickup && delivery.showDateCalendar;
  const pickupAddress = config.pickupAddress || DEFAULT_PICKUP_ADDRESS;

  const formattedCustomerLocation = [
    form.customLocation,
    form.street,
    form.landmark,
    form.sector,
    form.district && form.district !== 'Outside Kigali' ? form.district : '',
    form.district && form.district !== 'Outside Kigali' && form.city ? form.city : ''
  ]
    .filter(Boolean)
    .join(', ');

  const productSummary = cart
    .map((c) => (c.quantity > 1 ? `${c.product.name} (x${c.quantity})` : c.product.name))
    .join(', ');

  const whatsAppUrl = buildOutsideKigaliWhatsAppUrl({
    whatsappNumber: config.whatsappNumber,
    customerName: form.fullName,
    location: formattedCustomerLocation || form.district || 'Outside configured area',
    productSummary,
    amountRwf: Math.max(0, subtotal - discountAmount)
  });

  const paymentLabel = `MTN Mobile Money (${
    form.mobilePayMode === 'gateway' ? 'Gateway Verified' : `Paid by: ${form.transactionId}`
  })`;

  const deliveryFeeBadgeText =
    delivery.deliveryFeeStatus === 'free_pickup'
      ? 'FREE (Shop Pickup)'
      : delivery.deliveryFeeStatus === 'free_delivery'
      ? 'FREE (0 RWF)'
      : delivery.deliveryFeeStatus === 'to_confirm'
      ? '0 RWF now (confirm if extra needed)'
      : delivery.totalDeliveryFee === 0
      ? 'FREE / Optional (0 RWF)'
      : formatRWF(delivery.totalDeliveryFee);

  return (
    <div className="space-y-4 text-[14px] sm:text-xs">
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 sm:p-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[16px] sm:text-sm font-extrabold text-slate-900">
            Step 3: Review &amp; Confirm Order
          </h3>
          <p className="text-[13px] sm:text-[11px] text-slate-600">
            Check your delivery method, applicable fees, and payment details before placing your order.
          </p>
        </div>
      </div>

      {/* Editable Summary of Step 1 & Step 2 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-slate-800 flex items-center gap-1">
              {isPickup ? (
                <Store className="w-3.5 h-3.5 text-red-600" />
              ) : (
                <MapPin className="w-3.5 h-3.5 text-red-600" />
              )}
              <span>{isPickup ? 'Shop Pickup' : 'Home Delivery'}</span>
            </span>
            <button
              type="button"
              onClick={onBackToAddress}
              className="text-[13px] sm:text-[11px] font-bold text-red-600 hover:underline cursor-pointer shrink-0 py-1 px-1"
            >
              Edit
            </button>
          </div>
          <div className="text-slate-900 font-bold break-words">{form.fullName}</div>
          <div className="text-slate-600 font-mono break-all">{form.phone}</div>
          <div className="text-slate-600 break-words">
            {isPickup
              ? `Collect at: ${pickupAddress}`
              : formattedCustomerLocation || 'Location not provided (Optional — confirm later)'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-extrabold text-slate-800 flex items-center gap-1 min-w-0">
              <CreditCard className="w-3.5 h-3.5 text-red-600 shrink-0" /> Payment Method
            </span>
            <button
              type="button"
              onClick={onBackToPayment}
              className="text-[13px] sm:text-[11px] font-bold text-red-600 hover:underline cursor-pointer shrink-0 py-1 px-1"
            >
              Edit
            </button>
          </div>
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
        </div>
      </div>

      {/* Delivery Method Banner */}
      <div
        className={`rounded-xl border p-3.5 space-y-2 ${
          isPickup || delivery.freeDeliveryApplied
            ? 'border-emerald-200 bg-emerald-50/70'
            : 'border-red-200 bg-red-50/70'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 ${
                isPickup || delivery.freeDeliveryApplied ? 'bg-emerald-600' : 'bg-red-600'
              }`}
            >
              {isPickup ? (
                <Store className="w-5 h-5" />
              ) : delivery.category === 'light' || delivery.category === 'medium' ? (
                <Bike className="w-5 h-5" />
              ) : (
                <Truck className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] sm:text-[10px] font-extrabold uppercase tracking-wide text-slate-700">
                {isPickup
                  ? 'Shop Pickup · Free'
                  : `Home Delivery · ${delivery.locationProvided ? `${delivery.totalWeightKg} kg` : 'Flexible Location'}`}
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

        {delivery.isOutsideKigali && !delivery.freeDeliveryApplied && (
          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-[12px] sm:text-[11px] font-bold text-emerald-800 hover:underline pt-1"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Optional: Confirm outside-area transport cost on WhatsApp</span>
          </a>
        )}

        {/* Split Shipment Plan when applicable */}
        {!isPickup && delivery.splitRequired && delivery.shipments.length > 1 && (
          <div className="pt-2 border-t border-red-200/80 space-y-1.5">
            <div className="text-[13px] sm:text-[11px] font-extrabold text-red-950 flex items-center gap-1">
              <Package className="w-3.5 h-3.5 shrink-0" />
              <span>Multi-Shipment Dispatch ({delivery.shipments.length} Vehicles):</span>
            </div>
            {delivery.shipments.map((sh) => (
              <div
                key={sh.shipmentIndex}
                className="bg-white rounded-lg border border-red-200 px-2.5 py-2 sm:py-1.5 text-[13px] sm:text-[11px] flex flex-wrap items-center justify-between gap-2"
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

      {/* Optional Delivery Date Picker (never blocks checkout) */}
      {showDatePicker && (
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="font-extrabold text-slate-900 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-red-600" />
              <span>Preferred Delivery Date (Optional)</span>
            </label>
            {form.deliveryDate && (
              <button
                type="button"
                onClick={() => onChange({ deliveryDate: '' })}
                className="text-[11px] text-slate-500 hover:text-red-600 underline cursor-pointer"
              >
                Clear
              </button>
            )}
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
                  className={`p-2 min-h-[48px] sm:min-h-0 rounded-lg border text-center transition-all ${
                    !slot.available
                      ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed'
                      : selected
                      ? 'bg-red-600 border-red-600 text-white font-bold shadow-xs cursor-pointer'
                      : 'bg-white border-slate-300 text-slate-800 hover:border-red-400 cursor-pointer'
                  }`}
                >
                  <div className="text-[12px] sm:text-[10px] font-bold">{dayLabel}</div>
                  <div className="text-[11px] sm:text-[9px] opacity-80 font-mono">
                    {slot.date.slice(5)}
                  </div>
                </button>
              );
            })}
          </div>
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
          <span>Delivery Method:</span>
          <span className="font-bold text-slate-900">
            {isPickup ? 'Shop Pickup' : 'Home Delivery'}
          </span>
        </div>

        {!isPickup && delivery.baseFee > 0 && (
          <div className="flex justify-between text-slate-700">
            <span>Base Delivery ({delivery.district}):</span>
            <span className="font-mono font-semibold">{formatRWF(delivery.baseFee)}</span>
          </div>
        )}
        {!isPickup && delivery.weightFee > 0 && (
          <div className="flex justify-between text-slate-700">
            <span>Weight / Category Fee ({delivery.category.replace('_', ' ')}):</span>
            <span className="font-mono font-semibold">+{formatRWF(delivery.weightFee)}</span>
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-2 text-slate-800 font-bold pt-1 border-t border-slate-100">
          <span>Delivery Fee:</span>
          <span
            className={`font-mono ${
              delivery.totalDeliveryFee === 0 ? 'text-emerald-700' : 'text-slate-900'
            }`}
          >
            {deliveryFeeBadgeText}
          </span>
        </div>
        <div className="flex justify-between items-center text-base font-black text-slate-900 pt-2 border-t border-slate-200">
          <span>TOTAL TO PAY:</span>
          <span className="font-mono text-red-600">{formatRWF(totalToPay)}</span>
        </div>
      </div>

      {/* Optional Notes */}
      <div>
        <label className="block text-[13px] sm:text-[11px] font-bold text-slate-700 mb-1">
          {isPickup ? 'Pickup Notes (Optional)' : 'Delivery / Rider Notes (Optional)'}
        </label>
        <input
          type="text"
          value={form.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder={
            isPickup
              ? 'e.g. Time you plan to pick up, person collecting...'
              : 'Gate color, floor number, call on arrival...'
          }
          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-red-500"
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
          disabled={isSubmitting}
          onClick={() => onConfirmOrder(delivery, false)}
          className="flex-1 py-3 min-h-[48px] sm:min-h-0 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-[14px] sm:text-xs flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer shadow-md"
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
          {isPickup ? (
            <Store className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-emerald-600 shrink-0" />
          ) : (
            <Truck className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-red-600 shrink-0" />
          )}
          <span>{isPickup ? 'Free Shop Pickup' : 'Flexible Delivery'}</span>
        </div>
        <div className="p-2 sm:p-1.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-row min-[360px]:flex-col items-center justify-center gap-1.5 min-[360px]:gap-0.5">
          <CheckCircle2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-blue-600 shrink-0" />
          <span>MTN MoMo</span>
        </div>
      </div>
    </div>
  );
};
