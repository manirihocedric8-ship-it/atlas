import React, { useMemo, useState, useRef } from 'react';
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
import {
  createOrderInFirestore,
  saveAuditLogToFirestore
} from '../services/firestoreSync.ts';
import {
  calculateCartDeliveryForItems,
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
  const idempotencyKeyRef = useRef<string>(
    `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );

  if (!isCartOpen) return null;

  const discountAmount = appliedPromo ? Math.round((cartTotal * appliedPromo.percent) / 100) : 0;

  // Live Kigali estimate for Step 1 & Step 2 displays
  const estimatedCalc = calculateCartDeliveryForItems(cart, {
    district: form.district,
    sector: form.sector,
    latitude: form.latitude,
    longitude: form.longitude,
    geocodeMetadata: form.geocodeMetadata,
    config: checkoutConfig
  });
  const estimatedTotalRwf = estimatedCalc.isOutsideKigali
    ? Math.max(0, cartTotal - discountAmount)
    : Math.max(0, cartTotal - discountAmount + estimatedCalc.totalDeliveryFee);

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

    if (!form.street.trim() || !form.landmark.trim()) {
      setErrorMsg('Please provide both street address and neighborhood/landmark.');
      goToStep(1);
      return;
    }

    if (calculation.isOutsideKigali && !isOutsideWhatsappSave) {
      setErrorMsg('Outside Kigali deliveries can only be saved for WhatsApp confirmation.');
      return;
    }

    if (!calculation.isOutsideKigali && calculation.requiresDateBooking && !form.deliveryDate) {
      setErrorMsg('Please select a delivery date for Very Heavy items.');
      return;
    }

    const chosenPaymentMethod = isOutsideWhatsappSave
      ? 'cash'
      : form.paymentChoice === 'cod'
      ? 'cash'
      : form.paymentChoice;

    const chosenPaymentMode = isOutsideWhatsappSave
      ? 'whatsapp_quote'
      : form.paymentChoice === 'cod'
      ? 'cod'
      : form.mobilePayMode;

    const effectiveMomoPhone = form.useSamePhoneForMomo ? form.phone : form.momoPhone;
    if (chosenPaymentMode === 'manual') {
      if (!validateRwandanMobile(effectiveMomoPhone).valid) {
        setErrorMsg('Please provide a valid Rwandan MoMo number to charge.');
        goToStep(2);
        return;
      }
      if (form.transactionId.trim().length < 4) {
        setErrorMsg('Please enter your Mobile Money Transaction ID in Step 2.');
        goToStep(2);
        return;
      }
    }

    const fullAddress = [form.street.trim(), form.landmark.trim(), form.sector, form.district, form.city]
      .filter(Boolean)
      .join(', ');

    const expectedTotal = calculation.isOutsideKigali
      ? Math.max(0, cartTotal - discountAmount)
      : Math.max(0, cartTotal - discountAmount + calculation.totalDeliveryFee);

    try {
      setIsSubmitting(true);

      const res = await createOrderInFirestore({
        full_name: form.fullName.trim(),
        customer_name: form.fullName.trim(),
        phone: phoneCheck.local,
        customer_phone: phoneCheck.local,
        customer_email: form.email.trim() || undefined,
        address: fullAddress,
        delivery_address: fullAddress,
        street: form.street.trim(),
        landmark: form.landmark.trim(),
        city: calculation.isOutsideKigali ? 'Rwanda' : 'Kigali',
        district: form.district,
        sector: form.sector,
        latitude: form.latitude,
        longitude: form.longitude,
        delivery_lat: form.latitude,
        delivery_lng: form.longitude,
        geocode_metadata: form.geocodeMetadata,
        order_type: 'online_delivery',
        payment_method: chosenPaymentMethod,
        payment_mode: chosenPaymentMode,
        payment_phone: chosenPaymentMode === 'manual' ? validateRwandanMobile(effectiveMomoPhone).local : undefined,
        transaction_id: chosenPaymentMode === 'manual' ? form.transactionId.trim() : undefined,
        payment_reference: chosenPaymentMode === 'gateway' ? form.gatewayReference || undefined : undefined,
        delivery_date: form.deliveryDate || undefined,
        discount_amount: discountAmount,
        delivery_fee: calculation.totalDeliveryFee,
        idempotency_key: idempotencyKeyRef.current,
        items: cart.map((item) => ({
          product_id: item.product.id,
          product_name: item.product.name,
          quantity: item.quantity
        })),
        created_by: currentUser?.fullName || 'Customer Self-Checkout',
        notes: form.notes.trim() || `3-Step Checkout (${chosenPaymentMode})`
      });

      const createdOrder = res.order;

      saveAuditLogToFirestore({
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
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={() => setIsCartOpen(false)}
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className={`w-screen ${
            viewMode === 'checkout' ? 'max-w-xl' : 'max-w-md'
          } bg-white border-l border-slate-200 text-slate-900 flex flex-col shadow-2xl transition-all duration-200`}
        >
          {/* Drawer Header */}
          <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2.5">
              {viewMode === 'checkout' && (
                <button
                  type="button"
                  onClick={() => setViewMode('cart')}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 cursor-pointer"
                  title="Back to Shopping Cart"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="w-8 h-8 rounded-lg bg-orange-600 text-white flex items-center justify-center font-bold">
                <ShoppingBag className="w-4 h-4 text-white" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {viewMode === 'cart' ? `${t.cart} (${cart.length})` : 'Atlas Store Checkout'}
                </h2>
                <div className="text-[11px] text-slate-500">
                  {viewMode === 'cart'
                    ? t.sameDayDispatch
                    : `Step ${checkoutStep} of 3 · All prices in FRW (RWF)`}
                </div>
              </div>
            </div>
            <button
              onClick={() => setIsCartOpen(false)}
              className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 3-Step Top Progress Indicator (Visible during checkout) */}
          {viewMode === 'checkout' && cart.length > 0 && (
            <CheckoutProgress
              currentStep={checkoutStep}
              maxReachedStep={maxReachedStep}
              onSelectStep={(s) => goToStep(s)}
            />
          )}

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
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
                  className="px-5 py-2.5 text-xs font-bold rounded-xl bg-orange-600 text-white hover:bg-orange-700 transition-colors cursor-pointer shadow-xs"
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
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3.5 hover:border-slate-300 transition-colors"
                  >
                    <div className="w-16 h-16 rounded-lg bg-white border border-slate-200 overflow-hidden shrink-0 p-1 flex items-center justify-center">
                      <img
                        src={item.product.image_url}
                        alt={item.product.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] text-slate-400 uppercase font-mono font-medium">
                        {item.product.sku}
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 truncate leading-snug">
                        {item.product.name}
                      </h4>
                      <div className="text-xs font-mono font-extrabold text-orange-600 mt-1">
                        {formatRWF(item.product.selling_price)}
                      </div>
                    </div>

                    {/* Quantity Stepper & Delete */}
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="flex items-center border border-slate-300 rounded-lg bg-white text-xs shadow-2xs">
                        <button
                          onClick={() => updateCartQuantity(item.product.id, item.quantity - 1)}
                          className="px-2 py-0.5 text-slate-500 hover:text-slate-900 font-bold cursor-pointer"
                        >
                          -
                        </button>
                        <span className="px-2 font-mono font-bold text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateCartQuantity(item.product.id, item.quantity + 1)}
                          className="px-2 py-0.5 text-slate-500 hover:text-slate-900 font-bold cursor-pointer"
                          disabled={item.quantity >= item.product.stock_quantity}
                        >
                          +
                        </button>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.product.id)}
                        className="text-slate-400 hover:text-rose-600 transition-colors p-0.5 cursor-pointer"
                        title="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
                      className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-xs font-bold rounded-xl text-white transition-colors cursor-pointer"
                    >
                      {t.applyBtn}
                    </button>
                  </div>
                  {appliedPromo && (
                    <div className="text-xs text-emerald-700 mt-1.5 flex items-center justify-between bg-emerald-50 p-2 rounded-lg border border-emerald-200">
                      <span className="font-medium">
                        {t.discountLabel}: <strong>{appliedPromo.code}</strong> ({appliedPromo.percent}%)
                      </span>
                      <button
                        onClick={() => setAppliedPromo(null)}
                        className="text-slate-500 hover:text-slate-800 text-[11px] underline"
                      >
                        {t.removeBtn}
                      </button>
                    </div>
                  )}
                  {promoError && <p className="text-xs text-rose-600 mt-1">{promoError}</p>}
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
            <div className="p-4 sm:p-6 border-t border-slate-200 bg-slate-50 space-y-3.5">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>{t.subtotal}</span>
                  <span className="font-mono font-semibold tabular-nums">{formatRWF(cartTotal)}</span>
                </div>
                {appliedPromo && (
                  <div className="flex justify-between text-emerald-700">
                    <span>
                      {t.discountLabel} ({appliedPromo.percent}%)
                    </span>
                    <span className="font-mono font-bold tabular-nums">
                      -{formatRWF(discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Products Total</span>
                  <span className="font-mono tabular-nums text-orange-600 font-black">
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
                className="w-full py-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 shadow-md cursor-pointer"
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
