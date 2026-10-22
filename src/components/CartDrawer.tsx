import React, { useState } from 'react';
import { X, Trash2, ShoppingBag, ArrowRight, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatRWF, validateRwandaPhone } from '../utils/formatters.ts';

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
    refreshData
  } = useApp();

  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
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
        delivery_address: district === 'pickup' ? 'In-Store Pickup (CHIC Nyarugenge Showroom)' : deliveryAddress.trim(),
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
        notes: `Online checkout order. Payment chosen: ${paymentMethod.toUpperCase()}`
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to place order');
      }

      // Fetch the full order details for receipt
      const orderRes = await fetch(`/api/orders/${data.order.id}`);
      if (orderRes.ok) {
        const fullOrder = await orderRes.json();
        setCompletedOrder(fullOrder);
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
        className="absolute inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-[#0B1320] border-l border-[#1E2E48] text-white flex flex-col shadow-2xl">
          {/* Drawer Header */}
          <div className="px-6 py-5 border-b border-[#1E2E48] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#E5890A]" />
              <h2 className="text-base font-bold tracking-tight">
                {step === 'cart' ? `Shopping Cart (${cart.length})` : 'Delivery & Payment'}
              </h2>
            </div>
            <button
              onClick={() => setIsCartOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#16233B] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {cart.length === 0 ? (
              <div className="py-20 text-center space-y-3">
                <ShoppingBag className="w-12 h-12 text-slate-600 mx-auto" />
                <p className="text-slate-400 text-sm">Your shopping cart is empty.</p>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#16233B] text-slate-200 hover:text-white transition-colors"
                >
                  Explore Products
                </button>
              </div>
            ) : step === 'cart' ? (
              /* Step 1: Cart Items List */
              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.product.id}
                    className="p-3 rounded-xl bg-[#0F1A2C] border border-[#1C2C45] flex items-center gap-3"
                  >
                    <img
                      src={item.product.image_url}
                      alt={item.product.name}
                      className="w-16 h-16 rounded-lg object-cover bg-[#080E1A] border border-[#19273D] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] text-slate-400 uppercase font-mono">{item.product.sku}</div>
                      <h4 className="text-xs font-semibold text-white truncate">{item.product.name}</h4>
                      <div className="text-xs font-mono font-bold text-[#E5890A] mt-1">
                        {formatRWF(item.product.selling_price)}
                      </div>
                    </div>

                    {/* Quantity Stepper & Delete */}
                    <div className="flex flex-col items-end gap-2">
                      <div className="flex items-center border border-[#233554] rounded-md bg-[#080E1A] text-xs">
                        <button
                          onClick={() => updateCartQuantity(item.product.id, item.quantity - 1)}
                          className="px-2 py-0.5 text-slate-400 hover:text-white"
                        >
                          -
                        </button>
                        <span className="px-2 font-mono font-bold text-white">{item.quantity}</span>
                        <button
                          onClick={() => updateCartQuantity(item.product.id, item.quantity + 1)}
                          className="px-2 py-0.5 text-slate-400 hover:text-white"
                          disabled={item.quantity >= item.product.stock_quantity}
                        >
                          +
                        </button>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.product.id)}
                        className="text-slate-500 hover:text-rose-400 transition-colors p-0.5"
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
                      className="flex-1 px-3 py-2 bg-[#0F1A2C] border border-[#233554] rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#E5890A]"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="px-3 py-2 bg-[#16233B] hover:bg-[#1E2E48] border border-[#2B3E60] text-xs font-medium rounded-lg text-slate-200"
                    >
                      Apply
                    </button>
                  </div>
                  {appliedPromo && (
                    <div className="text-xs text-emerald-400 mt-1 flex items-center justify-between">
                      <span>Applied: {appliedPromo.code} ({appliedPromo.percent}% discount)</span>
                      <button onClick={() => setAppliedPromo(null)} className="text-slate-400 hover:text-white text-[10px]">Remove</button>
                    </div>
                  )}
                  {promoError && <p className="text-xs text-rose-400 mt-1">{promoError}</p>}
                </div>
              </div>
            ) : (
              /* Step 2: Customer & Delivery Details */
              <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Eric Manzi"
                    className="w-full px-3 py-2 bg-[#0F1A2C] border border-[#233554] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-[#E5890A]"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Phone Number (MTN / Airtel) *</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. 0788 123 456 or +250 788 123 456"
                    className="w-full px-3 py-2 bg-[#0F1A2C] border border-[#233554] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-[#E5890A]"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Email Address (Optional)</label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="e.g. eric.manzi@example.rw"
                    className="w-full px-3 py-2 bg-[#0F1A2C] border border-[#233554] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-[#E5890A]"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Destination / District *</label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0F1A2C] border border-[#233554] rounded-lg text-white focus:outline-none focus:border-[#E5890A]"
                  >
                    <option value="Gasabo">Gasabo District (Kigali Express — 2,500 RWF)</option>
                    <option value="Kicukiro">Kicukiro District (Kigali Express — 2,500 RWF)</option>
                    <option value="Nyarugenge">Nyarugenge District (Kigali Express — 2,500 RWF)</option>
                    <option value="Upcountry">Upcountry Provinces (Musanze, Huye, Rubavu — 6,000 RWF)</option>
                    <option value="pickup">Self-Pickup at CHIC Showroom Nyarugenge (Free)</option>
                  </select>
                </div>

                {district !== 'pickup' && (
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Delivery Street & Landmark *</label>
                    <input
                      type="text"
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="e.g. KG 9 Ave, House 42, Near RDB"
                      className="w-full px-3 py-2 bg-[#0F1A2C] border border-[#233554] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-[#E5890A]"
                    />
                  </div>
                )}

                {/* Payment Method Selection */}
                <div>
                  <label className="block text-slate-300 font-medium mb-2">Payment Method</label>
                  <div className="space-y-2">
                    <label className={`flex items-center gap-3 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      paymentMethod === 'momo' ? 'border-[#E5890A] bg-[#1A263C]' : 'border-[#1E2E48] bg-[#0F1A2C]'
                    }`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="momo"
                        checked={paymentMethod === 'momo'}
                        onChange={() => setPaymentMethod('momo')}
                        className="text-[#E5890A]"
                      />
                      <div className="flex-1">
                        <div className="font-semibold text-white">MTN Mobile Money (MoMo)</div>
                        <div className="text-[11px] text-slate-400">Dial: {settings.momo_merchant_code || '*182*8*1*889900#'}</div>
                      </div>
                    </label>

                    <label className={`flex items-center gap-3 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      paymentMethod === 'airtel' ? 'border-[#E5890A] bg-[#1A263C]' : 'border-[#1E2E48] bg-[#0F1A2C]'
                    }`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="airtel"
                        checked={paymentMethod === 'airtel'}
                        onChange={() => setPaymentMethod('airtel')}
                        className="text-[#E5890A]"
                      />
                      <div className="flex-1">
                        <div className="font-semibold text-white">Airtel Money</div>
                        <div className="text-[11px] text-slate-400">Send to official merchant number</div>
                      </div>
                    </label>

                    <label className={`flex items-center gap-3 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      paymentMethod === 'bank_transfer' ? 'border-[#E5890A] bg-[#1A263C]' : 'border-[#1E2E48] bg-[#0F1A2C]'
                    }`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="bank_transfer"
                        checked={paymentMethod === 'bank_transfer'}
                        onChange={() => setPaymentMethod('bank_transfer')}
                        className="text-[#E5890A]"
                      />
                      <div className="flex-1">
                        <div className="font-semibold text-white">Bank of Kigali (BK Transfer)</div>
                        <div className="text-[11px] text-slate-400">{settings.bank_account_info || 'BK A/C: 00045-09887766-12'}</div>
                      </div>
                    </label>

                    <label className={`flex items-center gap-3 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      paymentMethod === 'cash' ? 'border-[#E5890A] bg-[#1A263C]' : 'border-[#1E2E48] bg-[#0F1A2C]'
                    }`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="cash"
                        checked={paymentMethod === 'cash'}
                        onChange={() => setPaymentMethod('cash')}
                        className="text-[#E5890A]"
                      />
                      <div className="flex-1">
                        <div className="font-semibold text-white">Cash on Delivery / Pickup</div>
                        <div className="text-[11px] text-slate-400">Pay upon physical inspection in Kigali</div>
                      </div>
                    </label>
                  </div>
                </div>
              </form>
            )}
          </div>

          {/* Drawer Footer / Summary */}
          {cart.length > 0 && (
            <div className="p-6 border-t border-[#1E2E48] bg-[#080E1A] space-y-3">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatRWF(cartTotal)}</span>
                </div>
                {appliedPromo && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Discount ({appliedPromo.percent}%)</span>
                    <span className="font-mono tabular-nums">-{formatRWF(discountAmount)}</span>
                  </div>
                )}
                {step === 'checkout' && (
                  <div className="flex justify-between text-slate-400">
                    <span>Delivery ({district})</span>
                    <span className="font-mono tabular-nums">{deliveryFee === 0 ? 'FREE' : formatRWF(deliveryFee)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-[#1C2C45]">
                  <span>Total Amount</span>
                  <span className="font-mono tabular-nums text-[#E5890A]">{formatRWF(grandTotal)}</span>
                </div>
              </div>

              {step === 'cart' ? (
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="w-full py-3 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 font-semibold text-xs transition-colors flex items-center justify-center gap-2 shadow-sm"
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
                    className="w-full py-3 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 font-semibold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
                  >
                    {isSubmitting ? (
                      <span>Verifying & Recording Order...</span>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Confirm & Place Order ({formatRWF(grandTotal)})</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('cart')}
                    className="w-full py-2 text-xs text-slate-400 hover:text-white transition-colors"
                  >
                    ← Back to Cart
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
