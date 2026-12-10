import React, { useState } from 'react';
import { X, Trash2, ShoppingBag, ArrowRight, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatRWF, validateRwandaPhone } from '../utils/formatters.ts';
import {
  saveOrderToFirestore,
  saveProductToFirestore,
  saveAuditLogToFirestore
} from '../services/firestoreSync.ts';
import { syncCheckoutToBrowserSupabase } from '../services/supabaseClient.ts';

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
    triggerNewOrderAlert
  } = useApp();

  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [customerName, setCustomerName] = useState(currentUser?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(currentUser?.email || '');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [district, setDistrict] = useState('Gasabo');
  const [paymentMethod, setPaymentMethod] = useState<'momo' | 'airtel' | 'bank_transfer' | 'cash'>('momo');
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; percent: number } | null>(null);
  const [promoError, setPromoError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isCartOpen) return null;

  const deliveryFee = district === 'pickup' ? 0 : (district === 'Upcountry' ? Number(settings.delivery_fee_upcountry) || 6000 : Number(settings.delivery_fee_kigali) || 2500);
  const discountAmount = appliedPromo ? Math.round((cartTotal * appliedPromo.percent) / 100) : 0;
  const grandTotal = Math.max(0, cartTotal - discountAmount + deliveryFee);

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

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!customerName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!customerPhone.trim() || !validateRwandaPhone(customerPhone)) {
      setErrorMsg('Please enter a valid Rwandan phone number (e.g. 0788123456 or +250 788 123 456).');
      return;
    }
    if (district !== 'pickup' && !deliveryAddress.trim()) {
      setErrorMsg('Please provide a delivery address or landmark in Rwanda.');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        customer_email: customerEmail.trim() || undefined,
        delivery_address:
          district === 'pickup'
            ? `In-Store Pickup (${settings.address || 'Kigali - Nyarugenge / Cartier Mateus, Legacy Mateus Bldg F1 Room 04'})`
            : deliveryAddress.trim(),
        district,
        order_type: district === 'pickup' ? 'in_store' : 'online_delivery',
        payment_method: paymentMethod,
        discount_amount: discountAmount,
        delivery_fee: deliveryFee,
        items: cart.map((item) => ({
          product_id: item.product.id,
          product_name: item.product.name,
          quantity: item.quantity
        })),
        checkout_date: new Date().toISOString(),
        notes: `Online checkout order. Payment chosen: ${paymentMethod.toUpperCase()}`
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(() => null);

      if (!res || res.status === 404) {
        const now = new Date().toISOString();
        const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const orderNumber = `ATL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const offlineOrder: any = {
          id: orderId,
          order_number: orderNumber,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          customer_email: customerEmail.trim() || undefined,
          delivery_address: payload.delivery_address,
          district,
          order_type: payload.order_type as 'in_store' | 'online_delivery',
          payment_method: paymentMethod,
          payment_status: 'pending',
          order_status: 'pending',
          tracking_stage: 'order_placed',
          subtotal: cartTotal,
          discount_amount: discountAmount,
          delivery_fee: deliveryFee,
          tax_amount: 0,
          total_amount: grandTotal,
          amount_paid: 0,
          checkout_date: payload.checkout_date,
          notes: payload.notes,
          created_by: 'online_checkout',
          created_at: now,
          items: cart.map((item, idx) => ({
            id: `oi-${Date.now()}-${idx}`,
            order_id: orderId,
            product_id: item.product.id,
            product_name: item.product.name,
            product_sku: item.product.sku,
            quantity: item.quantity,
            unit_price: item.product.selling_price,
            unit_cost: item.product.purchase_cost,
            total_price: item.product.selling_price * item.quantity
          }))
        };

        await saveOrderToFirestore(offlineOrder);
        syncCheckoutToBrowserSupabase(offlineOrder).catch(() => {});
        for (const item of cart) {
          const nextStock = Math.max(0, item.product.stock_quantity - item.quantity);
          saveProductToFirestore({ ...item.product, stock_quantity: nextStock }).catch(() => {});
        }
        saveAuditLogToFirestore({
          id: `aud-${Date.now()}`,
          user_id: undefined,
          user_name: customerName.trim(),
          action: 'CREATE_ORDER',
          entity_type: 'orders',
          entity_id: orderId,
          details: `Online order ${orderNumber} placed (${grandTotal.toLocaleString()} RWF)`,
          created_at: now
        }).catch(() => {});

        setCompletedOrder(offlineOrder);
        triggerNewOrderAlert(offlineOrder);
        clearCart();
        setIsCartOpen(false);
        setStep('cart');
        await refreshData();
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to place order');
      }

      // Fetch the full order details for receipt & dispatch instant web/WhatsApp alerts
      const orderRes = await fetch(`/api/orders/${data.order.id}`);
      if (orderRes.ok) {
        const fullOrder = await orderRes.json();
        setCompletedOrder(fullOrder);
        saveOrderToFirestore(fullOrder).catch((e) => console.warn('Firestore order save:', e));
        triggerNewOrderAlert(fullOrder, data.order_notification_id);
      } else {
        triggerNewOrderAlert(
          {
            id: data.order.id,
            order_number: data.order.order_number,
            customer_name: customerName.trim(),
            customer_phone: customerPhone.trim(),
            customer_email: customerEmail.trim() || undefined,
            delivery_address: payload.delivery_address,
            district,
            order_type: payload.order_type as 'in_store' | 'online_delivery',
            payment_method: paymentMethod,
            payment_status: data.order.payment_status,
            order_status: data.order.order_status,
            subtotal: cartTotal,
            discount_amount: discountAmount,
            delivery_fee: deliveryFee,
            tax_amount: 0,
            total_amount: grandTotal,
            amount_paid: 0,
            created_at: new Date().toISOString(),
            items: cart.map((item, idx) => ({
              id: `item-${idx}`,
              order_id: data.order.id,
              product_id: item.product.id,
              product_name: item.product.name,
              product_sku: item.product.sku,
              quantity: item.quantity,
              unit_price: item.product.selling_price,
              unit_cost: item.product.purchase_cost,
              total_price: item.product.selling_price * item.quantity
            }))
          },
          data.order_notification_id
        );
      }

      // Clear cart, close drawer, and refresh catalog stock!
      clearCart();
      setIsCartOpen(false);
      setStep('cart');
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

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white border-l border-slate-200 text-slate-900 flex flex-col shadow-2xl">
          {/* Drawer Header */}
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-orange-600 text-white flex items-center justify-center font-bold">
                <ShoppingBag className="w-4 h-4 text-white" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {step === 'cart' ? `Shopping Cart (${cart.length})` : 'Delivery & Payment'}
                </h2>
                <div className="text-[11px] text-slate-500">Same-Day Dispatch in Kigali</div>
              </div>
            </div>
            <button
              onClick={() => setIsCartOpen(false)}
              className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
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
                <h3 className="font-bold text-slate-800 text-base">Your shopping cart is empty</h3>
                <p className="text-slate-500 text-xs max-w-xs mx-auto">
                  Browse cooking gas, induction stoves, espresso machines, blenders, and home appliances.
                </p>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="px-5 py-2.5 text-xs font-bold rounded-xl bg-orange-600 text-white hover:bg-orange-700 transition-colors cursor-pointer shadow-xs"
                >
                  Start Shopping
                </button>
              </div>
            ) : step === 'cart' ? (
              /* Step 1: Cart Items List */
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
                      <div className="text-[10px] text-slate-400 uppercase font-mono font-medium">{item.product.sku}</div>
                      <h4 className="text-xs font-bold text-slate-900 truncate leading-snug">{item.product.name}</h4>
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
                        <span className="px-2 font-mono font-bold text-slate-900">{item.quantity}</span>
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
                      placeholder="Promo code (e.g. KIGALI2026)"
                      className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-xs font-bold rounded-xl text-white transition-colors cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {appliedPromo && (
                    <div className="text-xs text-emerald-700 mt-1.5 flex items-center justify-between bg-emerald-50 p-2 rounded-lg border border-emerald-200">
                      <span className="font-medium">Applied: <strong>{appliedPromo.code}</strong> ({appliedPromo.percent}% discount)</span>
                      <button onClick={() => setAppliedPromo(null)} className="text-slate-500 hover:text-slate-800 text-[11px] underline">Remove</button>
                    </div>
                  )}
                  {promoError && <p className="text-xs text-rose-600 mt-1">{promoError}</p>}
                </div>
              </div>
            ) : (
              /* Step 2: Customer & Delivery Details */
              <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Eric Manzi"
                    className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500 shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Phone Number (MTN / Airtel) *</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. 0788 123 456 or +250 788 123 456"
                    className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500 shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Email Address (Optional)</label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="e.g. eric.manzi@example.rw"
                    className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500 shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Destination / District *</label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-orange-500 shadow-2xs font-medium cursor-pointer"
                  >
                    <option value="Gasabo">Gasabo District (Kigali Express — 2,500 RWF)</option>
                    <option value="Kicukiro">Kicukiro District (Kigali Express — 2,500 RWF)</option>
                    <option value="Nyarugenge">Nyarugenge District (Kigali Express — 2,500 RWF)</option>
                    <option value="Upcountry">Upcountry Provinces (Musanze, Huye, Rubavu — 6,000 RWF)</option>
                    <option value="pickup">Self-Pickup at Cartier Mateus Showroom Nyarugenge (0 RWF)</option>
                  </select>
                </div>

                {district !== 'pickup' && (
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Delivery Street & Landmark *</label>
                    <input
                      type="text"
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="e.g. KG 9 Ave, House 42, Near RDB"
                      className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500 shadow-2xs"
                    />
                  </div>
                )}

                {/* Payment Method Selection */}
                <div>
                  <label className="block text-slate-700 font-bold mb-2">Payment Option in Rwanda</label>
                  <div className="space-y-2">
                    <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      paymentMethod === 'momo' ? 'border-orange-500 bg-orange-50/50' : 'border-slate-200 bg-white'
                    }`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="momo"
                        checked={paymentMethod === 'momo'}
                        onChange={() => setPaymentMethod('momo')}
                        className="text-orange-600 mt-1"
                      />
                      <div className="flex-1">
                        <div className="font-bold text-slate-900 flex items-center justify-between">
                          <span>MTN Mobile Money (MoMo)</span>
                          <span className="text-[10px] bg-yellow-100 text-yellow-800 px-1.5 py-0.5 rounded font-bold">RECOMMENDED</span>
                        </div>
                        <div className="text-xs font-mono font-bold text-slate-900 mt-0.5">
                          Pay to: <span className="text-orange-600">{settings.momo_number || '0784712373'}</span>
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Account: <strong>{settings.momo_name || 'Mwizerwa Lambert / Atlas Store Ltd'}</strong>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                          Dial code: {settings.momo_merchant_code || '*182*8*1*0784712373#'}
                        </div>
                      </div>
                    </label>

                    <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      paymentMethod === 'airtel' ? 'border-orange-500 bg-orange-50/50' : 'border-slate-200 bg-white'
                    }`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="airtel"
                        checked={paymentMethod === 'airtel'}
                        onChange={() => setPaymentMethod('airtel')}
                        className="text-orange-600 mt-1"
                      />
                      <div className="flex-1">
                        <div className="font-bold text-slate-900">Airtel Money</div>
                        <div className="text-xs font-mono font-bold text-slate-900 mt-0.5">
                          Pay to: <span className="text-orange-600">{settings.airtel_number || '0784712373'}</span>
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Account: <strong>{settings.airtel_name || 'Mwizerwa Lambert'}</strong>
                        </div>
                      </div>
                    </label>

                    <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      paymentMethod === 'cash' ? 'border-orange-500 bg-orange-50/50' : 'border-slate-200 bg-white'
                    }`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="cash"
                        checked={paymentMethod === 'cash'}
                        onChange={() => setPaymentMethod('cash')}
                        className="text-orange-600 mt-1"
                      />
                      <div className="flex-1">
                        <div className="font-bold text-slate-900">Cash on Delivery / Pickup</div>
                        <div className="text-[11px] text-slate-500">Pay after inspecting your appliances in Kigali</div>
                      </div>
                    </label>

                    <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      paymentMethod === 'bank_transfer' ? 'border-orange-500 bg-orange-50/50' : 'border-slate-200 bg-white'
                    }`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="bank_transfer"
                        checked={paymentMethod === 'bank_transfer'}
                        onChange={() => setPaymentMethod('bank_transfer')}
                        className="text-orange-600 mt-1"
                      />
                      <div className="flex-1">
                        <div className="font-bold text-slate-900">Bank of Kigali (BK Transfer)</div>
                        <div className="text-[11px] text-slate-500">{settings.bank_account_info || 'BK A/C: 00045-09887766-12'}</div>
                      </div>
                    </label>
                  </div>

                  {/* Call Help Box */}
                  <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-xs">
                    <div className="font-bold text-slate-800 flex items-center justify-between">
                      <span>Need Assistance with Order or Payment?</span>
                      <span className="text-[10px] text-emerald-600 font-bold uppercase">Online Now</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600 flex-wrap">
                      <span>Call / WhatsApp Help:</span>
                      <a
                        href={`tel:+250${(settings.phone || '0784712373').replace(/^0/, '').replace(/[^0-9]/g, '')}`}
                        className="font-mono font-bold text-orange-600 hover:underline"
                      >
                        {settings.phone || '0784712373'}
                      </a>
                      <span>/</span>
                      <a
                        href={`tel:+250${(settings.secondary_phone || '0787392648').replace(/^0/, '').replace(/[^0-9]/g, '')}`}
                        className="font-mono font-bold text-orange-600 hover:underline"
                      >
                        {settings.secondary_phone || '0787392648'}
                      </a>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600 flex-wrap">
                      <span>Support Email:</span>
                      <a
                        href={`mailto:${settings.email || 'atlasstoreltd@gmail.com'}`}
                        className="font-mono text-slate-700 hover:underline"
                      >
                        {settings.email || 'atlasstoreltd@gmail.com'}
                      </a>
                    </div>
                  </div>
                </div>
              </form>
            )}
          </div>

          {/* Drawer Footer / Summary */}
          {cart.length > 0 && (
            <div className="p-6 border-t border-slate-200 bg-slate-50 space-y-3.5">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono font-semibold tabular-nums">{formatRWF(cartTotal)}</span>
                </div>
                {appliedPromo && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount ({appliedPromo.percent}%)</span>
                    <span className="font-mono font-bold tabular-nums">-{formatRWF(discountAmount)}</span>
                  </div>
                )}
                {step === 'checkout' && (
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery ({district})</span>
                    <span className="font-mono font-semibold tabular-nums">{deliveryFee === 0 ? '0 RWF (In-Store Pickup)' : formatRWF(deliveryFee)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Total Due</span>
                  <span className="font-mono tabular-nums text-orange-600 font-black">{formatRWF(grandTotal)}</span>
                </div>
              </div>

              {step === 'cart' ? (
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="w-full py-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 shadow-md cursor-pointer"
                >
                  <span>Proceed to Delivery & Payment</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <div className="space-y-2">
                  <button
                    type="submit"
                    form="checkout-form"
                    disabled={isSubmitting}
                    className="w-full py-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-md cursor-pointer"
                  >
                    {isSubmitting ? (
                      <span>Verifying & Recording Order...</span>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Place Order ({formatRWF(grandTotal)})</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('cart')}
                    className="w-full py-2 text-xs text-slate-500 hover:text-slate-800 transition-colors font-medium cursor-pointer"
                  >
                    ← Back to Cart Items
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
