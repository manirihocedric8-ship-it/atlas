import React from 'react';
import {
  MapPin,
  Keyboard,
  Lock,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  MessageCircle
} from 'lucide-react';
import { CheckoutDeliveryConfig } from '../../types/index.ts';
import { DeliveryMapPicker, MapGeocodeResult } from '../DeliveryMapPicker.tsx';
import {
  validateRwandanMobile,
  buildOutsideKigaliWhatsAppUrl
} from '../../utils/deliveryCalculator.ts';
import { CheckoutFormState } from './types.ts';

interface StepAddressProps {
  form: CheckoutFormState;
  config: CheckoutDeliveryConfig;
  amountRwf: number;
  productSummary: string;
  onChange: (patch: Partial<CheckoutFormState>) => void;
  onNextToPayment: () => void;
  onJumpToOutsideKigaliSummary: () => void;
}

const DISTRICT_OPTIONS = ['Nyarugenge', 'Gasabo', 'Kicukiro', 'Outside Kigali'] as const;

export const StepAddress: React.FC<StepAddressProps> = ({
  form,
  config,
  amountRwf,
  productSummary,
  onChange,
  onNextToPayment,
  onJumpToOutsideKigaliSummary
}) => {
  const phoneCheck = validateRwandanMobile(form.phone);
  const availableSectors = config.locations[form.district] || [];
  const isOutsideByDistrict = form.district === 'Outside Kigali';
  const isOutsideByMapPin =
    form.addressTab === 'map' && form.hasMapInteraction && !form.isMapInKigali;
  const isOutsideKigali = isOutsideByDistrict || isOutsideByMapPin;

  const handleDistrictChange = (nextDistrict: string) => {
    const nextSectors = config.locations[nextDistrict] || [];
    // Strictly reset sector whenever district changes so a sector from another district can never stay selected
    onChange({
      district: nextDistrict,
      sector: nextSectors[0] || '',
      city: 'Kigali'
    });
  };

  const handleSectorChange = (nextSector: string) => {
    if (!availableSectors.includes(nextSector)) return;
    onChange({ sector: nextSector });
  };

  const handleMapPinResolved = (res: MapGeocodeResult) => {
    const validDistrict =
      res.district && DISTRICT_OPTIONS.includes(res.district as any)
        ? res.district
        : res.isInKigali
        ? 'Nyarugenge'
        : 'Outside Kigali';
    const districtSectors = config.locations[validDistrict] || [];
    const matchedSector =
      districtSectors.find((s) => s.toLowerCase() === String(res.sector || '').toLowerCase()) ||
      districtSectors[0] ||
      '';

    onChange({
      latitude: res.latitude,
      longitude: res.longitude,
      mapsLink: res.mapsLink,
      hasMapInteraction: true,
      isMapInKigali: res.isInKigali,
      mapOutsideReason: res.outsideReason,
      street: res.street || form.street,
      landmark: res.landmark || form.landmark,
      city: 'Kigali',
      district: validDistrict,
      sector: matchedSector,
      geocodeMetadata: res.geocodeMetadata,
      geocodeFallbackToManual: Boolean(res.fallbackToManual)
    });
  };

  const canProceedManual =
    form.fullName.trim().length >= 2 &&
    phoneCheck.valid &&
    form.street.trim().length >= 2 &&
    form.landmark.trim().length >= 2 &&
    Boolean(form.district) &&
    Boolean(form.sector) &&
    availableSectors.includes(form.sector);

  const canProceedMap =
    form.fullName.trim().length >= 2 &&
    phoneCheck.valid &&
    form.hasMapInteraction &&
    form.latitude !== null &&
    form.longitude !== null &&
    form.street.trim().length >= 2 &&
    form.landmark.trim().length >= 2;

  const canAdvance = form.addressTab === 'manual' ? canProceedManual : canProceedMap;

  const whatsAppUrl = buildOutsideKigaliWhatsAppUrl({
    whatsappNumber: config.whatsappNumber,
    customerName: form.fullName,
    location: [form.street, form.landmark, form.sector, form.district].filter(Boolean).join(', '),
    productSummary,
    amountRwf
  });

  return (
    <div className="space-y-4 text-[14px] sm:text-xs">
      {/* Sub-Header + Kigali Policy Banner */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 sm:p-3 flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h3 className="text-[16px] sm:text-sm font-extrabold text-slate-900">Step 1: Shipping Address</h3>
          <p className="text-[13px] sm:text-[11px] text-slate-600 mt-0.5">
            Automatic delivery pricing applies inside Kigali (Nyarugenge, Gasabo, Kicukiro).
          </p>
        </div>
        <span className="text-[11px] sm:text-[10px] font-bold uppercase px-2 py-1 rounded-md bg-emerald-100 text-emerald-800 shrink-0">
          Kigali Only
        </span>
      </div>

      {/* Mode Switch Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
        <button
          type="button"
          onClick={() => onChange({ addressTab: 'manual' })}
          className={`min-h-[44px] sm:min-h-0 py-2 px-2.5 sm:px-3 rounded-lg font-bold text-[13px] sm:text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            form.addressTab === 'manual'
              ? 'bg-white text-orange-700 shadow-xs border border-orange-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Keyboard className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
          <span className="leading-tight">Type Address</span>
        </button>
        <button
          type="button"
          onClick={() => onChange({ addressTab: 'map' })}
          className={`min-h-[44px] sm:min-h-0 py-2 px-2.5 sm:px-3 rounded-lg font-bold text-[13px] sm:text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            form.addressTab === 'map'
              ? 'bg-white text-orange-700 shadow-xs border border-orange-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <MapPin className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
          <span className="leading-tight">Pick on Map</span>
        </button>
      </div>

      {/* Shared Customer Contact Fields (Shown at Top in Both Tabs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-slate-700 font-bold mb-1">
            Full Name <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            value={form.fullName}
            onChange={(e) => onChange({ fullName: e.target.value })}
            placeholder="e.g. Jean Claude Habimana"
            className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500"
          />
        </div>

        <div>
          <label className="block text-slate-700 font-bold mb-1">
            Phone Number <span className="text-rose-600">*</span>
          </label>
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => {
              const nextPhone = e.target.value;
              onChange({
                phone: nextPhone,
                ...(form.useSamePhoneForMomo ? { momoPhone: nextPhone } : {})
              });
            }}
            placeholder="078... / 079... / 072... / 073... or +250..."
            className={`w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none ${
              form.phone && !phoneCheck.valid
                ? 'border-rose-400 focus:border-rose-500'
                : 'border-slate-300 focus:border-orange-500'
            }`}
          />
          {form.phone ? (
            phoneCheck.valid ? (
              <div className="mt-1 text-[12px] sm:text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
                <span className="break-words">
                  Valid {phoneCheck.network} Rwanda number ({phoneCheck.e164})
                </span>
              </div>
            ) : (
              <p className="mt-1 text-[12px] sm:text-[10px] text-rose-600 font-semibold">{phoneCheck.error}</p>
            )
          ) : (
            <p className="mt-1 text-[12px] sm:text-[10px] text-slate-500">
              Accepts 078, 079, 072, 073 or +2507...
            </p>
          )}
        </div>
      </div>

      {/* TAB 1: TYPE ADDRESS MANUALLY */}
      {form.addressTab === 'manual' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-bold mb-1">
                Street Address <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={form.street}
                onChange={(e) => onChange({ street: e.target.value })}
                placeholder="e.g. KN 4 Ave, House 18"
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">
                Address / Landmark <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={form.landmark}
                onChange={(e) => onChange({ landmark: e.target.value })}
                placeholder="e.g. Near Kigali Heights / Simba"
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-700 font-bold mb-1 flex items-center gap-1">
                <span>City</span>
                <Lock className="w-3 h-3 text-slate-400" />
              </label>
              <input
                type="text"
                value="Kigali"
                readOnly
                disabled
                aria-label="City (Locked to Kigali)"
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-slate-100 border border-slate-300 rounded-xl text-base sm:text-xs text-slate-600 font-bold cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">
                District <span className="text-rose-600">*</span>
              </label>
              <select
                value={form.district}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 font-semibold focus:outline-none focus:border-orange-500 cursor-pointer"
              >
                {DISTRICT_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">
                {isOutsideByDistrict ? 'Location / Town' : 'Sector'}{' '}
                <span className="text-rose-600">*</span>
              </label>
              <select
                value={form.sector}
                onChange={(e) => handleSectorChange(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 font-semibold focus:outline-none focus:border-orange-500 cursor-pointer"
              >
                {availableSectors.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      ) : (
        /* TAB 2: PICK ON MAP */
        <div className="space-y-3">
          <DeliveryMapPicker
            lat={form.latitude}
            lng={form.longitude}
            street={form.street}
            landmark={form.landmark}
            district={form.district}
            sector={form.sector}
            isInKigali={form.isMapInKigali}
            hasMapInteraction={form.hasMapInteraction}
            customerName={form.fullName}
            amountRwf={amountRwf}
            productSummary={productSummary}
            whatsappNumber={config.whatsappNumber}
            onPinResolved={handleMapPinResolved}
            onSwitchToManual={() => onChange({ addressTab: 'manual' })}
          />

          {/* Auto-retrieved / Editable Address Confirmation Fields */}
          <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
            <div className="text-[13px] sm:text-[11px] font-bold text-slate-700">
              Detected Delivery Address {form.hasMapInteraction ? '(Confirm or refine)' : '(Move pin or use GPS to populate)'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[13px] sm:text-[11px] text-slate-600 font-semibold mb-1">
                  Street Address *
                </label>
                <input
                  type="text"
                  value={form.street}
                  onChange={(e) => onChange({ street: e.target.value })}
                  placeholder="Auto-filled from map pin..."
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-base sm:text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-[13px] sm:text-[11px] text-slate-600 font-semibold mb-1">
                  Neighborhood / Landmark *
                </label>
                <input
                  type="text"
                  value={form.landmark}
                  onChange={(e) => onChange({ landmark: e.target.value })}
                  placeholder="Auto-filled neighborhood..."
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-base sm:text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] sm:text-[10px] text-slate-500 font-bold uppercase mb-0.5">
                  City (Locked)
                </label>
                <input
                  type="text"
                  value="Kigali"
                  readOnly
                  disabled
                  className="w-full px-2.5 py-2 sm:py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-[13px] sm:text-[11px] font-bold text-slate-600"
                />
              </div>
              <div>
                <label className="block text-[11px] sm:text-[10px] text-slate-500 font-bold uppercase mb-0.5">
                  District
                </label>
                <div className="px-2.5 py-2 sm:py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-[13px] sm:text-[11px] font-bold text-slate-800 truncate">
                  {form.district}
                </div>
              </div>
              <div>
                <label className="block text-[11px] sm:text-[10px] text-slate-500 font-bold uppercase mb-0.5">
                  Sector
                </label>
                <div className="px-2.5 py-2 sm:py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-[13px] sm:text-[11px] font-bold text-slate-800 truncate">
                  {form.sector || '—'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Outside Kigali WhatsApp Warning Banner */}
      {isOutsideKigali && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 space-y-2 text-emerald-950">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold text-[13.5px] sm:text-xs text-emerald-900">
                We deliver only in Kigali with automatic price.
              </p>
              <p className="text-[12.5px] sm:text-[11px] text-emerald-800 mt-0.5">
                For delivery outside Kigali, automatic checkout is disabled. Contact us on WhatsApp ({config.whatsappNumber}) or save your order as a WhatsApp confirmation request.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Chat on WhatsApp ({config.whatsappNumber})</span>
            </a>

            <button
              type="button"
              disabled={!canAdvance}
              onClick={onJumpToOutsideKigaliSummary}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <span>Continue to WhatsApp Quote Summary</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Standard Step 1 -> Step 2 Navigation (Blocked for Outside Kigali) */}
      {!isOutsideKigali && (
        <button
          type="button"
          disabled={!canAdvance}
          onClick={onNextToPayment}
          className="w-full min-h-[48px] sm:min-h-0 py-3.5 sm:py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-[15px] sm:text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-45 cursor-pointer shadow-sm"
        >
          <span>Continue to Step 2: Payment Method</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      )}
    </div>
  );
};
