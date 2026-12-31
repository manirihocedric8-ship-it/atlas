import React, { useEffect, useState } from 'react';
import {
  Smartphone,
  ArrowRight,
  ArrowLeft,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  Copy,
  Check,
  PhoneCall,
  ImagePlus,
  MessageSquareText,
  Trash2
} from 'lucide-react';
import { CartItem, CheckoutDeliveryConfig } from '../../types/index.ts';
import { formatRWF } from '../../utils/formatters.ts';
import {
  buildManualMomoUssd,
  validateRwandanMobile
} from '../../utils/deliveryCalculator.ts';
import { CheckoutFormState } from './types.ts';

interface StepPaymentProps {
  form: CheckoutFormState;
  config: CheckoutDeliveryConfig;
  cart: CartItem[];
  discountAmount: number;
  estimatedTotalRwf: number;
  deliveryFeeLabel?: string;
  onChange: (patch: Partial<CheckoutFormState>) => void;
  onBackToAddress: () => void;
  onNextToSummary: () => void;
}

const MtnLogoBadge: React.FC = () => (
  <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-[#FFCC00] text-slate-950 font-black text-[10px] tracking-wide border border-amber-400">
    MTN MoMo
  </span>
);

export const StepPayment: React.FC<StepPaymentProps> = ({
  form,
  config,
  cart,
  discountAmount,
  estimatedTotalRwf,
  deliveryFeeLabel,
  onChange,
  onBackToAddress,
  onNextToSummary
}) => {
  const [gatewayConfigured, setGatewayConfigured] = useState(false);
  const [gatewayProvider, setGatewayProvider] = useState<string | null>(null);
  const [checkingGateway, setCheckingGateway] = useState(true);
  const [initiatingGateway, setInitiatingGateway] = useState(false);
  const [gatewayError, setGatewayError] = useState('');
  const [copiedUssd, setCopiedUssd] = useState(false);
  const [screenshotError, setScreenshotError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/payments/momo/capabilities')
      .then((r) => {
        const ct = (r.headers.get('content-type') || '').toLowerCase();
        return r.ok && ct.includes('application/json') ? r.json() : null;
      })
      .then((data) => {
        if (!active || !data) return;
        setGatewayConfigured(Boolean(data.gatewayConfigured));
        setGatewayProvider(data.provider || null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingGateway(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Poll payment gateway status if a live reference is pending
  useEffect(() => {
    if (!form.gatewayReference || form.gatewayStatus !== 'PENDING') return;
    const interval = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/payments/momo/status/${encodeURIComponent(form.gatewayReference!)}`);
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok || !ct.includes('application/json')) return;
        const data = await res.json();
        if (data.status === 'SUCCESSFUL') {
          onChange({ gatewayStatus: 'SUCCESSFUL' });
        } else if (data.status === 'FAILED') {
          onChange({ gatewayStatus: 'FAILED' });
          setGatewayError('Mobile Money prompt was declined or expired. You can retry or pay manually below.');
        }
      } catch {
        // retry on next interval
      }
    }, 3500);

    return () => window.clearInterval(interval);
  }, [form.gatewayReference, form.gatewayStatus, onChange]);

  // Always enforce MTN Mobile Money as the sole payment method
  useEffect(() => {
    if (form.paymentChoice !== 'momo') {
      onChange({ paymentChoice: 'momo' });
    }
  }, [form.paymentChoice, onChange]);

  const effectiveMomoNumber = form.useSamePhoneForMomo ? form.phone : form.momoPhone;
  const momoPhoneCheck = validateRwandanMobile(effectiveMomoNumber);
  const manualUssdDynamic = buildManualMomoUssd(estimatedTotalRwf, config.ussdPrefix);

  const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setScreenshotError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setScreenshotError('Please select an image file (JPG, PNG, or WebP).');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setScreenshotError('Screenshot must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({
          paymentScreenshotDataUrl: reader.result,
          paymentScreenshotName: file.name,
          mobilePayMode: 'manual'
        });
      }
    };
    reader.onerror = () => {
      setScreenshotError('Could not read the selected image. Please try another screenshot.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleTriggerLiveGateway = async () => {
    setGatewayError('');
    if (!momoPhoneCheck.valid) {
      setGatewayError(momoPhoneCheck.error || 'Enter a valid MoMo number to charge.');
      return;
    }

    try {
      setInitiatingGateway(true);
      const res = await fetch('/api/payments/momo/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payment_method: 'momo',
          phone: momoPhoneCheck.local,
          delivery_method: form.deliveryMethod,
          district: form.district,
          sector: form.sector,
          custom_location: form.customLocation,
          latitude: form.latitude,
          longitude: form.longitude,
          discount_amount: discountAmount,
          items: cart.map((c) => ({ product_id: c.product.id, quantity: c.quantity }))
        })
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) {
        setGatewayError('Live Mobile Money prompt is unavailable right now. Please pay manually with MTN MoMo below.');
        onChange({ mobilePayMode: 'manual' });
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setGatewayError(data.error || 'Failed to push Mobile Money payment prompt.');
        if (data.gatewayConfigured === false) {
          onChange({ mobilePayMode: 'manual' });
        }
        return;
      }

      onChange({
        mobilePayMode: 'gateway',
        gatewayReference: data.reference,
        gatewayStatus: 'PENDING'
      });
    } catch {
      setGatewayError('Network error contacting payment gateway. You can pay manually using the MTN MoMo USSD code below.');
    } finally {
      setInitiatingGateway(false);
    }
  };

  const handleCopyUssd = () => {
    navigator.clipboard?.writeText(manualUssdDynamic).catch(() => {});
    setCopiedUssd(true);
    window.setTimeout(() => setCopiedUssd(false), 1800);
  };

  const canProceedToSummary = (() => {
    if (form.mobilePayMode === 'gateway') {
      return form.gatewayStatus === 'SUCCESSFUL' && Boolean(form.gatewayReference);
    }
    // Manual MTN Mobile Money requires the payer's name and valid MoMo phone.
    // Payment message and screenshot are optional.
    return momoPhoneCheck.valid && form.transactionId.trim().length >= 2;
  })();

  return (
    <div className="space-y-4 text-[14px] sm:text-xs">
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 sm:p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[16px] sm:text-sm font-extrabold text-slate-900">Step 2: Payment Method</h3>
          <p className="text-[13px] sm:text-[11px] text-slate-600">
            Estimated total: <strong className="font-mono text-slate-900">{formatRWF(estimatedTotalRwf)}</strong>
            {' · '}
            <span className="font-semibold text-slate-700">
              {form.deliveryMethod === 'pickup' ? 'Shop Pickup' : 'Home Delivery'}
              {deliveryFeeLabel ? ` (${deliveryFeeLabel})` : ''}
            </span>
          </p>
        </div>
        <span className="text-[11px] sm:text-[10px] font-bold px-2 py-1 rounded-md bg-slate-200 text-slate-700 shrink-0">
          No PIN Ever Stored
        </span>
      </div>

      {/* Sole Payment Method: MTN Mobile Money */}
      <div className="rounded-xl border-2 border-[#FFCC00] bg-yellow-50/60 shadow-xs p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <MtnLogoBadge />
              <span className="font-extrabold text-slate-900">MTN Mobile Money</span>
            </div>
            <p className="text-[13px] sm:text-[11px] text-slate-600 mt-0.5">
              Pay using MTN MoMo ({config.manualMomoNumber})
            </p>
          </div>
        </div>
        <Smartphone className="w-5 h-5 text-amber-600 shrink-0" />
      </div>

      {/* MOBILE MONEY DETAILS (MTN MOMO) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3.5">
          <div>
            <label className="block font-bold text-slate-800 mb-1">
              MoMo Number to Charge <span className="text-rose-600">*</span>
            </label>
            <input
              type="tel"
              value={effectiveMomoNumber}
              disabled={form.useSamePhoneForMomo}
              onChange={(e) => onChange({ momoPhone: e.target.value })}
              placeholder="e.g. 078XXXXXXX or +25078XXXXXXX"
              className={`w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 rounded-xl border text-base sm:text-xs text-slate-900 font-mono focus:outline-none ${
                form.useSamePhoneForMomo
                  ? 'bg-slate-100 border-slate-300 text-slate-700'
                  : 'bg-white border-slate-300 focus:border-red-500'
              }`}
            />

            <label className="inline-flex items-center gap-2 mt-2 cursor-pointer text-[13px] sm:text-[11px] font-semibold text-slate-700 min-h-[36px] sm:min-h-0">
              <input
                type="checkbox"
                checked={form.useSamePhoneForMomo}
                onChange={(e) => {
                  const checked = e.target.checked;
                  onChange({
                    useSamePhoneForMomo: checked,
                    momoPhone: checked ? form.phone : form.momoPhone
                  });
                }}
                className="rounded border-slate-300 text-red-600 w-4 h-4 sm:w-3.5 sm:h-3.5"
              />
              <span>Use same number as shipping phone</span>
            </label>
            {effectiveMomoNumber && !momoPhoneCheck.valid && (
              <p className="text-[12.5px] sm:text-[11px] text-rose-600 font-semibold mt-1">{momoPhoneCheck.error}</p>
            )}
          </div>

          {/* Required Yellow Information Box */}
          <div className="p-3 rounded-xl bg-[#FEF08A] border border-amber-400 text-amber-950 font-semibold text-[13.5px] sm:text-xs leading-relaxed">
            You&apos;ll receive a payment prompt on this number for{' '}
            <strong className="font-mono font-black">
              FRW {Math.round(estimatedTotalRwf).toLocaleString('en-US')}
            </strong>
            . Enter your PIN to approve.
          </div>

          {/* Automatic Payment Gateway Mode */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-slate-800">Automatic Mobile Money Prompt</span>
              {checkingGateway ? (
                <span className="text-[11px] sm:text-[10px] text-slate-500 flex items-center gap-1 shrink-0">
                  <Loader2 className="w-3 h-3 animate-spin" /> Checking gateway...
                </span>
              ) : gatewayConfigured ? (
                <span className="text-[11px] sm:text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">
                  Live ({gatewayProvider})
                </span>
              ) : (
                <span className="text-[11px] sm:text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                  Gateway Keys Required on Server
                </span>
              )}
            </div>

            {gatewayError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold">
                {gatewayError}
              </div>
            )}

            {form.gatewayStatus === 'SUCCESSFUL' ? (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Payment approved on gateway (Ref: <span className="font-mono">{form.gatewayReference}</span>)
                </span>
              </div>
            ) : form.gatewayStatus === 'PENDING' ? (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
                <span>
                  Waiting for your PIN approval on <strong>{momoPhoneCheck.local}</strong> (Ref:{' '}
                  <span className="font-mono">{form.gatewayReference}</span>)...
                </span>
              </div>
            ) : (
              <button
                type="button"
                disabled={!gatewayConfigured || initiatingGateway || !momoPhoneCheck.valid}
                onClick={handleTriggerLiveGateway}
                className={`w-full py-3 sm:py-2.5 min-h-[46px] sm:min-h-0 px-3 rounded-xl font-bold text-[13.5px] sm:text-xs flex items-center justify-center gap-2 text-center transition-colors ${
                  gatewayConfigured
                    ? 'bg-[#FFCC00] hover:bg-amber-400 text-slate-950 cursor-pointer'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                {initiatingGateway ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending Prompt...</span>
                  </>
                ) : (
                  <span>
                    {gatewayConfigured
                      ? `Send MTN MoMo Prompt (FRW ${Math.round(estimatedTotalRwf).toLocaleString('en-US')})`
                      : 'Gateway Unavailable — Pay Manually with MTN MoMo Below'}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* MANUAL MOBILE MONEY PAYMENT SECTION */}
          <div className="rounded-xl border-2 border-dashed border-red-300 bg-red-50/40 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-slate-900 text-[14px] sm:text-xs">Or pay manually:</span>
              <button
                type="button"
                onClick={() => onChange({ mobilePayMode: 'manual' })}
                className={`text-[11.5px] sm:text-[10px] font-bold px-2.5 py-1.5 sm:px-2 sm:py-0.5 min-h-[34px] sm:min-h-0 rounded-md cursor-pointer ${
                  form.mobilePayMode === 'manual'
                    ? 'bg-red-600 text-white'
                    : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                {form.mobilePayMode === 'manual' ? 'Manual Mode Selected' : 'Switch to Manual Pay'}
              </button>
            </div>

            <div className="bg-white rounded-lg border border-red-200 p-2.5 space-y-1.5 text-[13px] sm:text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-slate-600 font-semibold">Pay to:</span>
                <span className="font-mono font-black text-slate-900 text-[15px] sm:text-sm">
                  {config.manualMomoNumber}
                </span>
              </div>

              <div className="pt-1 border-t border-slate-100 space-y-1">
                <div className="text-slate-600 font-semibold">Or dial:</div>
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-amber-300 px-2.5 py-2 sm:py-1.5 rounded-lg font-mono font-bold text-[13px] sm:text-xs">
                  <span className="break-all min-w-0">{manualUssdDynamic}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopyUssd}
                      className="min-w-[34px] min-h-[34px] sm:min-w-0 sm:min-h-0 p-1.5 sm:p-1 flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                      title="Copy USSD code"
                    >
                      {copiedUssd ? <Check className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 sm:w-3 sm:h-3" />}
                    </button>
                    <a
                      href={`tel:${encodeURIComponent(manualUssdDynamic)}`}
                      className="px-2.5 py-1.5 sm:px-2 sm:py-0.5 rounded bg-red-600 hover:bg-red-500 text-white text-[12px] sm:text-[10px] font-sans font-bold inline-flex items-center gap-1"
                    >
                      <PhoneCall className="w-3 h-3" />
                      Dial
                    </a>
                  </div>
                </div>
                <div className="text-[12px] sm:text-[10px] text-slate-500 font-mono break-all">
                  Template: {config.ussdPrefix}[amount]# · Example for 185,000:{' '}
                  <strong className="text-slate-700">*182*8*1*55011224*185000#</strong>
                </div>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">
                After paying, enter the name of the person who paid. <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                autoComplete="name"
                required
                value={form.transactionId}
                onChange={(e) =>
                  onChange({
                    transactionId: e.target.value,
                    mobilePayMode: 'manual'
                  })
                }
                placeholder="e.g. Jean Claude Habimana"
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-red-500"
              />
            </div>

            {/* Optional Payment Confirmation Message */}
            <div className="pt-2 border-t border-red-200/80 space-y-1.5">
              <label className="flex items-center gap-1.5 font-bold text-slate-800 text-[13.5px] sm:text-xs">
                <MessageSquareText className="w-4 h-4 text-red-600 shrink-0" />
                <span>Paste payment confirmation message</span>
                <span className="text-[11px] font-semibold text-slate-500">(Optional)</span>
              </label>
              <textarea
                rows={3}
                value={form.paymentMessage}
                onChange={(e) =>
                  onChange({
                    paymentMessage: e.target.value,
                    mobilePayMode: 'manual'
                  })
                }
                placeholder="Paste the MTN MoMo SMS confirmation message here (optional)..."
                className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-red-500 resize-y"
              />
            </div>

            {/* Optional Payment Screenshot Upload */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-800 text-[13.5px] sm:text-xs">
                <ImagePlus className="w-4 h-4 text-red-600 shrink-0" />
                <span>Upload payment screenshot</span>
                <span className="text-[11px] font-semibold text-slate-500">(Optional)</span>
              </div>

              {form.paymentScreenshotDataUrl ? (
                <div className="flex items-center gap-3 p-2.5 bg-white border border-emerald-200 rounded-xl">
                  <img
                    src={form.paymentScreenshotDataUrl}
                    alt="Payment screenshot preview"
                    className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] sm:text-xs font-bold text-slate-900 truncate">
                      {form.paymentScreenshotName || 'Payment screenshot attached'}
                    </div>
                    <div className="text-[12px] sm:text-[10px] text-emerald-700 font-semibold">
                      Screenshot ready to send
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setScreenshotError('');
                      onChange({ paymentScreenshotDataUrl: '', paymentScreenshotName: '' });
                    }}
                    className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                    title="Remove screenshot"
                    aria-label="Remove payment screenshot"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2 min-h-[48px] px-3 py-2.5 bg-white border-2 border-dashed border-slate-300 hover:border-red-400 rounded-xl text-[13.5px] sm:text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                  <ImagePlus className="w-4 h-4 text-red-600 shrink-0" />
                  <span>Choose screenshot image (Optional)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleScreenshotChange}
                    className="sr-only"
                  />
                </label>
              )}

              {screenshotError && (
                <p className="text-[12.5px] sm:text-[11px] text-rose-600 font-semibold">
                  {screenshotError}
                </p>
              )}

              <div className="mt-1.5 flex items-start gap-1.5 text-[12px] sm:text-[10px] text-amber-800 font-medium">
                <ShieldAlert className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0 text-amber-600 mt-0.5" />
                <span>
                  Manual payment is recorded as <strong>PENDING VERIFICATION</strong> until our team confirms the payment under this payer name.
                </span>
              </div>
            </div>
          </div>
      </div>

      {/* Navigation Buttons */}
      <div className="flex flex-col-reverse min-[400px]:flex-row items-stretch min-[400px]:items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onBackToAddress}
          className="px-4 py-3 min-h-[46px] sm:min-h-0 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-[14px] sm:text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Edit Address</span>
        </button>

        <button
          type="button"
          disabled={!canProceedToSummary}
          onClick={onNextToSummary}
          className="flex-1 py-3 min-h-[48px] sm:min-h-0 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-[14px] sm:text-xs flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer shadow-sm"
        >
          <span>Continue to Step 3: Order Summary</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </div>
  );
};
