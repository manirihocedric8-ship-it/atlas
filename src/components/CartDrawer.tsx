import React, { useEffect, useMemo, useState, useRef } from 'react';
import {
  X,
  Trash2,
  ShoppingBag,
  ArrowRight,
  AlertCircle,
  ArrowLeft
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatRWF } from '../utils/formatters.ts';
import { resolveAssetUrl } from '../utils/assetUrl.ts';
import {
  createOrderInSupabase,
  saveAuditLogToSupabase
} from '../services/supabaseData.ts';
import {
  calculateCartDeliveryForItems,
  DEFAULT_PICKUP_ADDRESS,
  getCheckoutDeliveryConfig,
  validateRwandanMobile
} from '../utils/deliveryCalculator.ts';
import { DeliveryCalculationResult } from '../types/index.ts';
import { CheckoutProgress } from './checkout/CheckoutProgress.tsx';
import { StepAddress } from './checkout/StepAddress.tsx';
import { StepPayment } from './checkout/StepPayment.tsx';
import { StepSummary } from './checkout/StepSummary.tsx';
import {
  CheckoutFormState,
  CheckoutStepNumber,
  createInitialCheckoutState
} from './checkout/types.ts';

export const CartDrawer: React.FC = () => {
  const {
    isCartOpen,
    setIsCartOpen,
    cart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    cartTotal,
    settings,
    promotions,
    setCompletedOrder,
    refreshData,
    currentUser,
    triggerNewOrderAlert,
    t
  } = useApp();

  const checkoutConfig = useMemo(() => getCheckoutDeliveryConfig(settings), [settings]);

  const [viewMode, setViewMode] = useState<'cart' | 'checkout'>('cart');
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStepNumber>(1);
  const [maxReachedStep, setMaxReachedStep] = useState<CheckoutStepNumber>(1);

  const [form, setForm] = useState<CheckoutFormState>(() =>
    createInitialCheckoutState({
      fullName: currentUser?.fullName || '',
      phone: currentUser?.phone || '',
      email: currentUser?.email || '',
      defaultSectorNyarugenge: checkoutConfig.locations.Nyarugenge[0] || 'Nyarugenge'
    })
  );

  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; percent: number } | null>(null);
  const [promoError, setPromoError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const idempotencyKeyRef = useRef<string>(
    `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );

  // Lock background page scroll while cart/checkout drawer is open on mobile
  useEffect(() => {
    if (!isCartOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [isCartOpen]);

  // Reset scroll to top when switching between cart and checkout steps
  useEffect(() => {
    if (!isCartOpen) return;
    scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [isCartOpen, viewMode, checkoutStep]);

  if (!isCartOpen) return null;

  const discountAmount = appliedPromo ? Math.round((cartTotal * appliedPromo.percent) / 100) : 0;

  // Live delivery / pickup estimate for Step 1 & Step 2 displays
  const estimatedCalc = calculateCartDeliveryForItems(cart, {
    deliveryMethod: form.deliveryMethod,
    district: form.district,
    sector: form.sector,
    customLocation: form.customLocation,
    latitude: form.latitude,
    longitude: form.longitude,
    geocodeMetadata: form.geocodeMetadata,
    config: checkoutConfig
  });
  const estimatedTotalRwf = Math.max(0, cartTotal - discountAmount + estimatedCalc.totalDeliveryFee);
  const deliveryFeeLabel =
    estimatedCalc.deliveryFeeStatus === 'free_pickup'
      ? 'FREE'
      : estimatedCalc.deliveryFeeStatus === 'free_delivery'
      ? 'FREE'
      : estimatedCalc.deliveryFeeStatus === 'to_confirm'
      ? 'Fee to confirm'
      : estimatedCalc.totalDeliveryFee === 0
      ? '0 RWF'
      : formatRWF(estimatedCalc.totalDeliveryFee);

  const productSummary = cart
    .map((c) => (c.quantity > 1 ? `${c.product.name} (x${c.quantity})` : c.product.name))
    .join(', ');

  const patchForm = (patch: Partial<CheckoutFormState>) => {
    setErrorMsg('');
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const handleApplyPromo = () => {
    setPromoError('');
    const promo = promotions.find(
      (p) => p.is_active === 1 && p.promo_code?.toUpperCase() === promoCodeInput.trim().toUpperCase()
    );
    if (promo) {
      setAppliedPromo({ code: promo.promo_code!, percent: promo.discount_percent });
      setPromoCodeInput('');
    } else {
      setPromoError('Invalid or expired promo code.');
    }
  };

  const goToStep = (next: CheckoutStepNumber) => {
    setErrorMsg('');
    setCheckoutStep(next);
    setMaxReachedStep((prev) => (next > prev ? next : prev));
  };

  const handleConfirmOrder = async (
    calculation: DeliveryCalculationResult,
    isOutsideWhatsappSave: boolean
  ) => {
    setErrorMsg('');

    const phoneCheck = validateRwandanMobile(form.phone);
    if (!form.fullName.trim() || !phoneCheck.valid) {
      setErrorMsg('Please provide a valid customer full name and Rwandan phone number.');
      goToStep(1);
      return;
    }

    const isPickup = calculation.deliveryMethod === 'pickup' || form.deliveryMethod === 'pickup';
    const chosenPaymentMethod = isOutsideWhatsappSave ? 'cash' : 'momo';
    const chosenPaymentMode = isOutsideWhatsappSave ? 'whatsapp_quote' : form.mobilePayMode;

    const effectiveMomoPhone = form.useSamePhoneForMomo ? form.phone : form.momoPhone;
    if (chosenPaymentMode === 'manual') {
      if (!validateRwandanMobile(effectiveMomoPhone).valid) {
        setErrorMsg('Please provide a valid Rwandan MoMo number to charge.');
        goToStep(2);
        return;
      }
      if (form.transactionId.trim().length < 2) {
        setErrorMsg('Please enter the name of the person who paid in Step 2.');
        goToStep(2);
        return;
      }
    }

    const pickupAddr = checkoutConfig.pickupAddress || DEFAULT_PICKUP_ADDRESS;
    const customerTypedAddress = [
      form.customLocation.trim(),
      form.street.trim(),
      form.landmark.trim(),
      form.sector,
      form.district && form.district !== 'Outside Kigali' ? form.district : '',
      form.district && form.district !== 'Outside Kigali' ? form.city : ''
    ]
      .filter(Boolean)
      .join(', ');

    const fullAddress = isPickup
      ? `Shop Pickup — ${pickupAddr}`
      : customerTypedAddress || 'Home Delivery (Location to be confirmed)';

    const expectedTotal = Math.max(0, cartTotal - discountAmount + calculation.totalDeliveryFee);

    try {
      setIsSubmitting(true);

      const res = await createOrderInSupabase({
        full_name: form.fullName.trim(),
        customer_name: form.fullName.trim(),
        phone: phoneCheck.local,
        customer_phone: phoneCheck.local,
        customer_email: form.email.trim() || undefined,
        address: fullAddress,
        delivery_address: fullAddress,
        street: isPickup ? '' : form.street.trim(),
        landmark: isPickup ? '' : form.landmark.trim(),
        city: isPickup
          ? 'Kigali'
          : calculation.isOutsideKigali
          ? 'Rwanda'
          : form.district
          ? form.city || 'Kigali'
          : 'Flexible',
        district: isPickup ? 'Shop Pickup' : form.district || (form.customLocation.trim() ? 'Outside Kigali' : 'Flexible'),
        sector: isPickup ? '' : form.sector || form.customLocation.trim(),
        custom_location: isPickup ? '' : form.customLocation.trim(),
        delivery_method: isPickup ? 'pickup' : 'delivery',
        latitude: isPickup ? null : form.latitude,
        longitude: isPickup ? null : form.longitude,
        delivery_lat: isPickup ? null : form.latitude,
        delivery_lng: isPickup ? null : form.longitude,
        geocode_metadata: isPickup ? null : form.geocodeMetadata,
        order_type: 'online_delivery',
        payment_method: chosenPaymentMethod,
        payment_mode: chosenPaymentMode,
        payment_phone: chosenPaymentMode === 'manual' ? validateRwandanMobile(effectiveMomoPhone).local : undefined,
        transaction_id: chosenPaymentMode === 'manual' ? form.transactionId.trim() : undefined,
        payment_message: chosenPaymentMode === 'manual' ? form.paymentMessage.trim() || undefined : undefined,
        payment_screenshot_data_url: chosenPaymentMode === 'manual' ? form.paymentScreenshotDataUrl || undefined : undefined,
        payment_reference: chosenPaymentMode === 'gateway' ? form.gatewayReference || undefined : undefined,
        delivery_date: isPickup ? null : form.deliveryDate || undefined,
        discount_amount: discountAmount,
        delivery_fee: calculation.totalDeliveryFee,
        idempotency_key: idempotencyKeyRef.current,
        items: cart.map((item) => ({
          product_id: item.product.id,
          product_name: item.product.name,
          quantity: item.quantity
        })),
        created_by: currentUser?.fullName || 'Customer Self-Checkout',
        notes: form.notes.trim() || `3-Step Checkout (${isPickup ? 'Shop Pickup' : 'Home Delivery'})`
      });

      const createdOrder = res.order;

      saveAuditLogToSupabase({
        id: `aud-${Date.now()}`,
        user_id: currentUser?.id,
        user_name: form.fullName.trim(),
        action: 'CREATE_ORDER',
        entity_type: 'orders',
        entity_id: createdOrder.id,
        details: `Order ${createdOrder.order_number} (${createdOrder.status || createdOrder.order_status}) placed for FRW ${expectedTotal.toLocaleString()}`,
        created_at: new Date().toISOString()
      }).catch(() => {});

      setCompletedOrder(createdOrder);
      triggerNewOrderAlert(createdOrder);
      clearCart();
      setForm((prev) => ({
        ...prev,
        paymentChoice: 'momo',
        mobilePayMode: 'manual',
        transactionId: '',
        paymentMessage: '',
        paymentScreenshotDataUrl: '',
        paymentScreenshotName: '',
        gatewayReference: null,
        gatewayStatus: 'IDLE'
      }));
      idempotencyKeyRef.current = `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setIsCartOpen(false);
      setViewMode('cart');
      setCheckoutStep(1);
      setMaxReachedStep(1);
      await refreshData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not process order. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden h-[100dvh] max-h-[100dvh]">
      {/* Backdrop */}
      <div
        onClick={() => setIsCartOpen(false)}
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 w-full sm:w-auto max-w-full h-[100dvh] max-h-[100dvh] flex justify-end pl-0 sm:pl-10">
        <div
          className={`w-full sm:w-screen h-full max-h-[100dvh] min-h-0 overflow-hidden ${
            viewMode === 'checkout' ? 'sm:max-w-xl' : 'sm:max-w-md'
          } bg-white border-l border-slate-200 text-slate-900 flex flex-col shadow-2xl transition-all duration-200`}
        >
          {/* Drawer Header */}
          <div className="shrink-0 px-4 sm:px-6 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
            <div className="flex items-center gap-2.5 min-w-0">
              {viewMode === 'checkout' && (
                <button
                  type="button"
                  onClick={() => setViewMode('cart')}
                  className="w-10 h-10 sm:w-auto sm:h-auto sm:p-1.5 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 cursor-pointer shrink-0"
                  title="Back to Shopping Cart"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-red-600 text-white flex items-center justify-center font-bold shrink-0">
                <ShoppingBag className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <h2 className="text-[16px] sm:text-sm font-extrabold text-slate-900 truncate">
                  {viewMode === 'cart' ? `${t.cart} (${cart.length})` : 'Atlas Store Checkout'}
                </h2>
                <div className="text-[13px] sm:text-[11px] text-slate-500 truncate">
                  {viewMode === 'cart'
                    ? t.sameDayDispatch
                    : `Step ${checkoutStep} of 3 · All prices in FRW (RWF)`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              aria-label="Close cart"
              className="w-10 h-10 sm:w-auto sm:h-auto sm:p-2 flex items-center justify-center rounded-full text-slate-500 sm:text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 3-Step Top Progress Indicator (Visible during checkout) */}
          {viewMode === 'checkout' && cart.length > 0 && (
            <CheckoutProgress
              currentStep={checkoutStep}
              maxReachedStep={maxReachedStep}
              deliveryMethod={form.deliveryMethod}
              onSelectStep={(s) => goToStep(s)}
            />
          )}

          {/* Drawer Body */}
          <div
            ref={scrollBodyRef}
            className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y px-4 sm:px-6 pt-4 space-y-4 ${
              viewMode === 'checkout' ? 'pb-[max(2rem,env(safe-area-inset-bottom))]' : 'pb-4'
            }`}
          >
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[13.5px] sm:text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {cart.length === 0 ? (
              <div className="py-20 text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <h3 className="font-bold text-slate-800 text-base">{t.emptyCartTitle}</h3>
                <p className="text-slate-500 text-xs max-w-xs mx-auto">{t.emptyCartDesc}</p>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="px-5 py-2.5 text-xs font-bold rounded-xl bg-red-600 text-white hover:bg-red-700 transition-colors cursor-pointer shadow-xs"
                >
                  {t.startShopping}
                </button>
              </div>
            ) : viewMode === 'cart' ? (
              /* Cart Items View */
              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.product.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3 hover:border-slate-300 transition-colors min-w-0"
                  >
                    <div className="w-16 h-16 sm:w-16 sm:h-16 rounded-lg bg-white border border-slate-200 overflow-hidden shrink-0 p-1 flex items-center justify-center">
                      <img
                        src={resolveAssetUrl(item.product.image_url)}
                        alt={item.product.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[12px] sm:text-[10px] text-slate-500 sm:text-slate-400 uppercase font-mono font-medium break-all">
                        {item.product.sku}
                      </div>
                      <h4 className="text-[14px] sm:text-xs font-bold text-slate-900 line-clamp-2 sm:truncate leading-snug">
                        {item.product.name}
                      </h4>
                      <div className="text-[15px] sm:text-xs font-mono font-extrabold text-red-600 mt-1">
                        {formatRWF(item.product.selling_price)}
                      </div>
                    </div>

                    {/* Quantity Stepper & Delete */}
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="flex items-center border border-slate-300 rounded-lg bg-white text-[14px] sm:text-xs shadow-2xs overflow-hidden">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.product.id, item.quantity - 1)}
                          className="w-8 h-8 sm:w-auto sm:h-auto sm:px-2 sm:py-0.5 flex items-center justify-center text-slate-600 hover:text-slate-900 font-bold cursor-pointer"
                          aria-label="Decrease item quantity"
                        >
                          −
                        </button>
                        <span className="px-2 font-mono font-bold text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.product.id, item.quantity + 1)}
                          className="w-8 h-8 sm:w-auto sm:h-auto sm:px-2 sm:py-0.5 flex items-center justify-center text-slate-600 hover:text-slate-900 font-bold cursor-pointer"
                          disabled={item.quantity >= item.product.stock_quantity}
                          aria-label="Increase item quantity"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id)}
                        className="text-slate-400 hover:text-rose-600 transition-colors p-1.5 sm:p-0.5 cursor-pointer"
                        title="Remove item"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {/* Promo Code Input */}
                <div className="pt-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoCodeInput}
                      onChange={(e) => setPromoCodeInput(e.target.value)}
                      placeholder={t.promoPlaceholder}
                      className="flex-1 min-w-0 px-3 py-2.5 sm:py-2 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-red-500"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="px-4 min-h-[44px] sm:min-h-0 py-2 bg-slate-900 hover:bg-slate-800 text-[14px] sm:text-xs font-bold rounded-xl text-white transition-colors cursor-pointer shrink-0"
                    >
                      {t.applyBtn}
                    </button>
                  </div>
                  {appliedPromo && (
                    <div className="text-[13px] sm:text-xs text-emerald-700 mt-1.5 flex items-center justify-between gap-2 bg-emerald-50 p-2.5 sm:p-2 rounded-lg border border-emerald-200">
                      <span className="font-medium break-words min-w-0">
                        {t.discountLabel}: <strong>{appliedPromo.code}</strong> ({appliedPromo.percent}%)
                      </span>
                      <button
                        type="button"
                        onClick={() => setAppliedPromo(null)}
                        className="text-slate-500 hover:text-slate-800 text-[13px] sm:text-[11px] underline shrink-0"
                      >
                        {t.removeBtn}
                      </button>
                    </div>
                  )}
                  {promoError && <p className="text-[13px] sm:text-xs text-rose-600 mt-1">{promoError}</p>}
                </div>
              </div>
            ) : checkoutStep === 1 ? (
              <StepAddress
                form={form}
                config={checkoutConfig}
                amountRwf={estimatedTotalRwf}
                productSummary={productSummary}
                onChange={patchForm}
                onNextToPayment={() => goToStep(2)}
                onJumpToOutsideKigaliSummary={() => goToStep(3)}
              />
            ) : checkoutStep === 2 ? (
              <StepPayment
                form={form}
                config={checkoutConfig}
                cart={cart}
                discountAmount={discountAmount}
                estimatedTotalRwf={estimatedTotalRwf}
                deliveryFeeLabel={deliveryFeeLabel}
                onChange={patchForm}
                onBackToAddress={() => goToStep(1)}
                onNextToSummary={() => goToStep(3)}
              />
            ) : (
              <StepSummary
                form={form}
                config={checkoutConfig}
                cart={cart}
                subtotal={cartTotal}
                discountAmount={discountAmount}
                isSubmitting={isSubmitting}
                onChange={patchForm}
                onBackToAddress={() => goToStep(1)}
                onBackToPayment={() => goToStep(2)}
                onConfirmOrder={handleConfirmOrder}
              />
            )}
          </div>

          {/* Drawer Footer (Cart mode only; Checkout steps render their own navigation & totals) */}
          {cart.length > 0 && viewMode === 'cart' && (
            <div className="shrink-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 border-t border-slate-200 bg-slate-50 space-y-3.5">
              <div className="space-y-1.5 text-[14px] sm:text-xs">
                <div className="flex justify-between gap-2 text-slate-600">
                  <span>{t.subtotal}</span>
                  <span className="font-mono font-semibold tabular-nums">{formatRWF(cartTotal)}</span>
                </div>
                {appliedPromo && (
                  <div className="flex justify-between gap-2 text-emerald-700">
                    <span>
                      {t.discountLabel} ({appliedPromo.percent}%)
                    </span>
                    <span className="font-mono font-bold tabular-nums">
                      -{formatRWF(discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap justify-between gap-2 text-[17px] sm:text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Products Total</span>
                  <span className="font-mono tabular-nums text-red-600 font-black">
                    {formatRWF(Math.max(0, cartTotal - discountAmount))}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setViewMode('checkout');
                  setErrorMsg('');
                }}
                className="w-full min-h-[48px] sm:min-h-0 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-[15px] sm:text-xs transition-colors flex items-center justify-center gap-2 shadow-md cursor-pointer"
              >
                <span>{t.proceedCheckout}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
