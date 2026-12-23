import React, { useEffect, useState } from 'react';
import {
  Smartphone,
  Banknote,
  ArrowRight,
  ArrowLeft,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  Copy,
  Check,
  PhoneCall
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
  onChange: (patch: Partial<CheckoutFormState>) => void;
  onBackToAddress: () => void;
  onNextToSummary: () => void;
}

const MtnLogoBadge: React.FC = () => (
  <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-[#FFCC00] text-slate-950 font-black text-[10px] tracking-wide border border-amber-400">
    MTN MoMo
  </span>
);

const AirtelLogoBadge: React.FC = () => (
  <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-[#ED1C24] text-white font-black text-[10px] tracking-wide">
    airtel money
  </span>
);

export const StepPayment: React.FC<StepPaymentProps> = ({
  form,
  config,
  cart,
  discountAmount,
  estimatedTotalRwf,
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

  // If admin disabled COD while user had COD selected, fallback cleanly
  useEffect(() => {
    if (!config.codEnabled && form.paymentChoice === 'cod') {
      onChange({ paymentChoice: 'momo' });
    }
  }, [config.codEnabled, form.paymentChoice, onChange]);

  const effectiveMomoNumber = form.useSamePhoneForMomo ? form.phone : form.momoPhone;
  const momoPhoneCheck = validateRwandanMobile(effectiveMomoNumber);
  const manualUssdDynamic = buildManualMomoUssd(estimatedTotalRwf, config.ussdPrefix);
  const isMomoOrAirtel = form.paymentChoice === 'momo' || form.paymentChoice === 'airtel';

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
          payment_method: form.paymentChoice === 'airtel' ? 'airtel' : 'momo',
          phone: momoPhoneCheck.local,
          district: form.district,
          sector: form.sector,
          latitude: form.latitude,
          longitude: form.longitude,
          discount_amount: discountAmount,
          items: cart.map((c) => ({ product_id: c.product.id, quantity: c.quantity }))
        })
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) {
        setGatewayError('Live Mobile Money gateway is available on Netlify production. Please pay manually below or select Cash on Delivery.');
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
      setGatewayError('Network error contacting payment gateway. You can pay manually using the USSD code below.');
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
    if (form.paymentChoice === 'cod') {
      return config.codEnabled;
    }
    if (form.mobilePayMode === 'gateway') {
      return form.gatewayStatus === 'SUCCESSFUL' && Boolean(form.gatewayReference);
    }
    // Manual mobile money requires a valid Transaction ID and valid MoMo phone
    return momoPhoneCheck.valid && form.transactionId.trim().length >= 4;
  })();

  return (
    <div className="space-y-4 text-xs">
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">Step 2: Payment Method</h3>
          <p className="text-[11px] text-slate-600">
            Estimated total: <strong className="font-mono text-slate-900">{formatRWF(estimatedTotalRwf)}</strong>
          </p>
        </div>
        <span className="text-[10px] font-bold px-2 py-1 rounded-md bg-slate-200 text-slate-700">
          No PIN Ever Stored
        </span>
      </div>

      {/* 3 Payment Option Cards */}
      <div className="space-y-2.5">
        {/* 1. MTN Mobile Money (Yellow) */}
        <label
          className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
            form.paymentChoice === 'momo'
              ? 'border-[#FFCC00] bg-yellow-50/60 shadow-xs'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center gap-3">
            <input
              type="radio"
              name="paymentChoice"
              checked={form.paymentChoice === 'momo'}
              onChange={() => onChange({ paymentChoice: 'momo' })}
              className="accent-amber-600 w-4 h-4"
            />
            <div>
              <div className="flex items-center gap-2">
                <MtnLogoBadge />
                <span className="font-extrabold text-slate-900">MTN Mobile Money</span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Instant prompt or manual MoMo Pay ({config.manualMomoNumber})
              </p>
            </div>
          </div>
          <Smartphone className="w-5 h-5 text-amber-600 shrink-0" />
        </label>

        {/* 2. Airtel Money (Red) */}
        <label
          className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
            form.paymentChoice === 'airtel'
              ? 'border-[#ED1C24] bg-rose-50/60 shadow-xs'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center gap-3">
            <input
              type="radio"
              name="paymentChoice"
              checked={form.paymentChoice === 'airtel'}
              onChange={() => onChange({ paymentChoice: 'airtel' })}
              className="accent-rose-600 w-4 h-4"
            />
            <div>
              <div className="flex items-center gap-2">
                <AirtelLogoBadge />
                <span className="font-extrabold text-slate-900">Airtel Money</span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Pay with Airtel Money Rwanda wallet or manual transfer
              </p>
            </div>
          </div>
          <Smartphone className="w-5 h-5 text-rose-600 shrink-0" />
        </label>

        {/* 3. Cash on Delivery */}
        {config.codEnabled ? (
          <label
            className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
              form.paymentChoice === 'cod'
                ? 'border-emerald-600 bg-emerald-50/60 shadow-xs'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center gap-3">
              <input
                type="radio"
                name="paymentChoice"
                checked={form.paymentChoice === 'cod'}
                onChange={() => onChange({ paymentChoice: 'cod' })}
                className="accent-emerald-600 w-4 h-4"
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-700 text-white font-black text-[10px] uppercase">
                    COD
                  </span>
                  <span className="font-extrabold text-slate-900">Cash on Delivery</span>
                </div>
                <p className="text-[11px] text-slate-700 font-medium mt-0.5">
                  You will pay when your order arrives.
                </p>
              </div>
            </div>
            <Banknote className="w-5 h-5 text-emerald-700 shrink-0" />
          </label>
        ) : (
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 flex items-center justify-between">
            <span>Cash on Delivery is currently disabled by store administration.</span>
          </div>
        )}
      </div>

      {/* MOBILE MONEY DETAILS (MTN OR AIRTEL) */}
      {isMomoOrAirtel && (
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
              className={`w-full px-3 py-2.5 rounded-xl border text-slate-900 font-mono focus:outline-none ${
                form.useSamePhoneForMomo
                  ? 'bg-slate-100 border-slate-300 text-slate-700'
                  : 'bg-white border-slate-300 focus:border-orange-500'
              }`}
            />

            <label className="inline-flex items-center gap-2 mt-2 cursor-pointer text-[11px] font-semibold text-slate-700">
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
                className="rounded border-slate-300 text-orange-600"
              />
              <span>Use same number as shipping phone</span>
            </label>
            {effectiveMomoNumber && !momoPhoneCheck.valid && (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">{momoPhoneCheck.error}</p>
            )}
          </div>

          {/* Required Yellow Information Box */}
          <div className="p-3 rounded-xl bg-[#FEF08A] border border-amber-400 text-amber-950 font-semibold text-xs leading-relaxed">
            You&apos;ll receive a payment prompt on this number for{' '}
            <strong className="font-mono font-black">
              FRW {Math.round(estimatedTotalRwf).toLocaleString('en-US')}
            </strong>
            . Enter your PIN to approve.
          </div>

          {/* Automatic Payment Gateway Mode */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-slate-800">Automatic Mobile Money Prompt</span>
              {checkingGateway ? (
                <span className="text-[10px] text-slate-500 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> Checking gateway...
                </span>
              ) : gatewayConfigured ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                  Live ({gatewayProvider})
                </span>
              ) : (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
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
                className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-colors ${
                  gatewayConfigured
                    ? form.paymentChoice === 'airtel'
                      ? 'bg-[#ED1C24] hover:bg-rose-700 text-white cursor-pointer'
                      : 'bg-[#FFCC00] hover:bg-amber-400 text-slate-950 cursor-pointer'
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
                      ? `Send ${form.paymentChoice === 'airtel' ? 'Airtel Money' : 'MTN MoMo'} Prompt (FRW ${Math.round(estimatedTotalRwf).toLocaleString('en-US')})`
                      : 'Gateway Unavailable — Use Manual MoMo Below or Cash on Delivery'}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* MANUAL MOBILE MONEY PAYMENT SECTION */}
          <div className="rounded-xl border-2 border-dashed border-orange-300 bg-orange-50/40 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-slate-900 text-xs">Or pay manually:</span>
              <button
                type="button"
                onClick={() => onChange({ mobilePayMode: 'manual' })}
                className={`text-[10px] font-bold px-2 py-0.5 rounded-md cursor-pointer ${
                  form.mobilePayMode === 'manual'
                    ? 'bg-orange-600 text-white'
                    : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                {form.mobilePayMode === 'manual' ? 'Manual Mode Selected' : 'Switch to Manual Pay'}
              </button>
            </div>

            <div className="bg-white rounded-lg border border-orange-200 p-2.5 space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-semibold">Pay to:</span>
                <span className="font-mono font-black text-slate-900 text-sm">
                  {config.manualMomoNumber}
                </span>
              </div>

              <div className="pt-1 border-t border-slate-100 space-y-1">
                <div className="text-slate-600 font-semibold">Or dial:</div>
                <div className="flex items-center justify-between gap-2 bg-slate-900 text-amber-300 px-2.5 py-1.5 rounded-lg font-mono font-bold text-xs">
                  <span className="truncate">{manualUssdDynamic}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopyUssd}
                      className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                      title="Copy USSD code"
                    >
                      {copiedUssd ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                    <a
                      href={`tel:${encodeURIComponent(manualUssdDynamic)}`}
                      className="px-2 py-0.5 rounded bg-orange-600 hover:bg-orange-500 text-white text-[10px] font-sans font-bold inline-flex items-center gap-1"
                    >
                      <PhoneCall className="w-3 h-3" />
                      Dial
                    </a>
                  </div>
                </div>
                <div className="text-[10px] text-slate-500 font-mono">
                  Template: {config.ussdPrefix}[amount]# · Example for 185,000:{' '}
                  <strong className="text-slate-700">*182*8*1*55011224*185000#</strong>
                </div>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">
                After paying, enter your Transaction ID here. <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={form.transactionId}
                onChange={(e) =>
                  onChange({
                    transactionId: e.target.value,
                    mobilePayMode: 'manual'
                  })
                }
                placeholder="e.g. MP261218.1422.A91823"
                className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500"
              />
              <div className="mt-1.5 flex items-start gap-1.5 text-[10px] text-amber-800 font-medium">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-amber-600 mt-0.5" />
                <span>
                  Manual payment is recorded as <strong>PENDING VERIFICATION</strong> until our team verifies your Transaction ID against Mobile Money records.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onBackToAddress}
          className="px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Edit Address</span>
        </button>

        <button
          type="button"
          disabled={!canProceedToSummary}
          onClick={onNextToSummary}
          className="flex-1 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer shadow-sm"
        >
          <span>Continue to Step 3: Order Summary</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
