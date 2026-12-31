import React from 'react';
import {
  MapPin,
  Keyboard,
  Store,
  Truck,
  CheckCircle2,
  ArrowRight,
  MessageCircle,
  SkipForward
} from 'lucide-react';
import { CheckoutDeliveryConfig } from '../../types/index.ts';
import { DeliveryMapPicker, MapGeocodeResult } from '../DeliveryMapPicker.tsx';
import {
  validateRwandanMobile,
  buildOutsideKigaliWhatsAppUrl,
  getConfiguredDeliveryDistricts,
  DEFAULT_PICKUP_ADDRESS
} from '../../utils/deliveryCalculator.ts';
import { formatRWF } from '../../utils/formatters.ts';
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

export const StepAddress: React.FC<StepAddressProps> = ({
  form,
  config,
  amountRwf,
  productSummary,
  onChange,
  onNextToPayment
}) => {
  const phoneCheck = validateRwandanMobile(form.phone);
  const configuredDistricts = getConfiguredDeliveryDistricts(config);
  const districtOptions = [...configuredDistricts, 'Outside Kigali'];
  const isPickup = form.deliveryMethod === 'pickup';
  const freeDeliveryGlobally =
    Boolean(config.freeDeliveryEnabled) || config.chargeDeliveryFees === false;

  const availableSectors = form.district ? config.locations[form.district] || [] : [];
  const isOutsideByDistrict = form.district === 'Outside Kigali';
  const isOutsideByMapPin =
    form.addressTab === 'map' && form.hasMapInteraction && !form.isMapInKigali;
  const isOutsideArea = !isPickup && (isOutsideByDistrict || isOutsideByMapPin);

  const pickupAddress = config.pickupAddress || DEFAULT_PICKUP_ADDRESS;

  const handleSelectMethod = (method: 'pickup' | 'delivery') => {
    if (method === 'pickup') {
      onChange({ deliveryMethod: 'pickup', deliveryDate: '' });
    } else {
      onChange({ deliveryMethod: 'delivery' });
    }
  };

  const handleDistrictChange = (nextDistrict: string) => {
    if (!nextDistrict) {
      onChange({
        district: '',
        sector: '',
        customLocation: '',
        city: ''
      });
      return;
    }
    const nextSectors = config.locations[nextDistrict] || [];
    onChange({
      district: nextDistrict,
      sector: nextDistrict === 'Outside Kigali' ? '' : nextSectors[0] || '',
      city: nextDistrict === 'Outside Kigali' ? 'Rwanda' : 'Kigali',
      ...(nextDistrict !== 'Outside Kigali' ? { customLocation: '' } : {})
    });
  };

  const handleSectorChange = (nextSector: string) => {
    onChange({ sector: nextSector });
  };

  const handleMapPinResolved = (res: MapGeocodeResult) => {
    const matchedDistrict =
      res.district && districtOptions.includes(res.district)
        ? res.district
        : res.isInKigali
        ? 'Nyarugenge'
        : 'Outside Kigali';
    const districtSectors = config.locations[matchedDistrict] || [];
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
      city: res.isInKigali ? 'Kigali' : 'Rwanda',
      district: matchedDistrict,
      sector: res.isInKigali ? matchedSector : '',
      customLocation: res.isInKigali
        ? form.customLocation
        : [res.street, res.landmark].filter(Boolean).join(', ') || form.customLocation,
      geocodeMetadata: res.geocodeMetadata,
      geocodeFallbackToManual: Boolean(res.fallbackToManual)
    });
  };

  // Only Full Name + valid Phone Number are required! Location & fees are optional.
  const canAdvance = form.fullName.trim().length >= 2 && phoneCheck.valid;

  const manualLocationPreview = [
    form.customLocation,
    form.street,
    form.landmark,
    form.sector,
    form.district
  ]
    .filter(Boolean)
    .join(', ');

  const whatsAppUrl = buildOutsideKigaliWhatsAppUrl({
    whatsappNumber: config.whatsappNumber,
    customerName: form.fullName,
    location: manualLocationPreview || 'Outside configured area',
    productSummary,
    amountRwf
  });

  const selectedAreaFee =
    form.district && form.district !== 'Outside Kigali'
      ? Math.max(0, Math.round(Number(config.baseFees[form.district] ?? 0)))
      : 0;

  return (
    <div className="space-y-4 text-[14px] sm:text-xs">
      {/* Sub-Header */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 sm:p-3 flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h3 className="text-[16px] sm:text-sm font-extrabold text-slate-900">
            Step 1: Contact &amp; Delivery Method
          </h3>
          <p className="text-[13px] sm:text-[11px] text-slate-600 mt-0.5">
            Choose Shop Pickup (Free) or Home Delivery. Location selection is optional.
          </p>
        </div>
        {freeDeliveryGlobally && (
          <span className="text-[11px] sm:text-[10px] font-bold uppercase px-2 py-1 rounded-md bg-emerald-100 text-emerald-800 shrink-0">
            Free Delivery Active
          </span>
        )}
      </div>

      {/* Prominent Delivery Method Selector: Shop Pickup vs Home Delivery */}
      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => handleSelectMethod('pickup')}
          className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
            isPickup
              ? 'border-[#DC2626] bg-red-50/70 shadow-xs'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              isPickup ? 'bg-[#DC2626] text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <Store className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-extrabold text-slate-900 text-[14px] sm:text-xs">
                Shop Pickup
              </span>
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase">
                Free
              </span>
            </div>
            <p className="text-[12px] sm:text-[10.5px] text-slate-600 mt-0.5 leading-snug">
              Collect directly from our shop. No location or fee needed.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleSelectMethod('delivery')}
          className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
            !isPickup
              ? 'border-[#DC2626] bg-red-50/70 shadow-xs'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              !isPickup ? 'bg-[#DC2626] text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <Truck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-extrabold text-slate-900 text-[14px] sm:text-xs">
                Home Delivery
              </span>
              {freeDeliveryGlobally && (
                <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase">
                  Free
                </span>
              )}
            </div>
            <p className="text-[12px] sm:text-[10.5px] text-slate-600 mt-0.5 leading-snug">
              We deliver to your address. Location is optional.
            </p>
          </div>
        </button>
      </div>

      {/* Required Customer Contact Fields */}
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
            className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-red-500"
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
                : 'border-slate-300 focus:border-red-500'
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
              <p className="mt-1 text-[12px] sm:text-[10px] text-rose-600 font-semibold">
                {phoneCheck.error}
              </p>
            )
          ) : (
            <p className="mt-1 text-[12px] sm:text-[10px] text-slate-500">
              Accepts 078, 079, 072, 073 or +2507...
            </p>
          )}
        </div>
      </div>

      {/* SHOP PICKUP INFO CARD */}
      {isPickup ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 space-y-1.5 text-emerald-950">
          <div className="flex items-center gap-2 font-extrabold text-[14px] sm:text-xs text-emerald-900">
            <Store className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>Pickup Location — Free (0 RWF)</span>
          </div>
          <p className="text-[13px] sm:text-[11.5px] text-emerald-900 leading-relaxed">
            {pickupAddress}
          </p>
          {config.pickupInstructions && (
            <p className="text-[12px] sm:text-[11px] text-emerald-800">
              {config.pickupInstructions}
            </p>
          )}
          <p className="text-[12px] sm:text-[11px] font-semibold text-emerald-800 pt-1">
            No delivery location or delivery fee required. Proceed directly to payment.
          </p>
        </div>
      ) : (
        /* HOME DELIVERY: OPTIONAL LOCATION ENTRY */
        <div className="space-y-3">
          {/* Mode Switch Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => onChange({ addressTab: 'manual' })}
              className={`min-h-[42px] sm:min-h-0 py-2 px-2 rounded-lg font-bold text-[12px] sm:text-[11px] flex items-center justify-center gap-1 transition-all cursor-pointer ${
                form.addressTab === 'manual'
                  ? 'bg-white text-red-700 shadow-xs border border-red-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5 shrink-0" />
              <span>Type</span>
            </button>
            <button
              type="button"
              onClick={() => onChange({ addressTab: 'map' })}
              className={`min-h-[42px] sm:min-h-0 py-2 px-2 rounded-lg font-bold text-[12px] sm:text-[11px] flex items-center justify-center gap-1 transition-all cursor-pointer ${
                form.addressTab === 'map'
                  ? 'bg-white text-red-700 shadow-xs border border-red-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>Map Pin</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({
                  addressTab: 'skip',
                  district: '',
                  sector: '',
                  street: '',
                  landmark: '',
                  customLocation: '',
                  latitude: null,
                  longitude: null,
                  hasMapInteraction: false
                })
              }
              className={`min-h-[42px] sm:min-h-0 py-2 px-2 rounded-lg font-bold text-[12px] sm:text-[11px] flex items-center justify-center gap-1 transition-all cursor-pointer ${
                form.addressTab === 'skip'
                  ? 'bg-white text-red-700 shadow-xs border border-red-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SkipForward className="w-3.5 h-3.5 shrink-0" />
              <span>Add Later</span>
            </button>
          </div>

          {form.addressTab === 'skip' ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px] sm:text-xs text-slate-700 space-y-1">
              <div className="font-bold text-slate-900">
                Location skipped (Optional)
              </div>
              <p className="text-[12.5px] sm:text-[11px] text-slate-600">
                You can place your order now without entering a location or paying a delivery fee upfront. We will call or WhatsApp you on <strong>{form.phone || 'your phone'}</strong> to arrange delivery.
              </p>
            </div>
          ) : form.addressTab === 'manual' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Delivery Area / District{' '}
                    <span className="text-[11px] font-semibold text-slate-400">(Optional)</span>
                  </label>
                  <select
                    value={form.district}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 font-semibold focus:outline-none focus:border-red-500 cursor-pointer"
                  >
                    <option value="">No area selected (Optional · 0 RWF)</option>
                    {configuredDistricts.map((d) => {
                      const fee = freeDeliveryGlobally
                        ? 0
                        : Math.max(0, Math.round(Number(config.baseFees[d] ?? 0)));
                      return (
                        <option key={d} value={d}>
                          {d} {fee === 0 ? '(Free)' : `(${formatRWF(fee)} base)`}
                        </option>
                      );
                    })}
                    <option value="Outside Kigali">Outside Kigali / Other Area (Type Manually)</option>
                  </select>
                </div>

                {form.district && !isOutsideByDistrict && (
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Sector / Neighborhood{' '}
                      <span className="text-[11px] font-semibold text-slate-400">(Optional)</span>
                    </label>
                    {availableSectors.length > 0 ? (
                      <select
                        value={form.sector}
                        onChange={(e) => handleSectorChange(e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 font-semibold focus:outline-none focus:border-red-500 cursor-pointer"
                      >
                        <option value="">Any sector (Optional)</option>
                        {availableSectors.map((sec) => (
                          <option key={sec} value={sec}>
                            {sec}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={form.sector}
                        onChange={(e) => handleSectorChange(e.target.value)}
                        placeholder="Enter sector or neighborhood"
                        className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-red-500"
                      />
                    )}
                  </div>
                )}

                {isOutsideByDistrict && (
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Your District / Town / Area{' '}
                      <span className="text-[11px] font-semibold text-slate-400">(Manual)</span>
                    </label>
                    <input
                      type="text"
                      value={form.customLocation}
                      onChange={(e) => onChange({ customLocation: e.target.value })}
                      placeholder="e.g. Musanze, Rubavu, Huye, Bugesera..."
                      className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-red-500"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Street Address{' '}
                    <span className="text-[11px] font-semibold text-slate-400">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={form.street}
                    onChange={(e) => onChange({ street: e.target.value })}
                    placeholder="e.g. KN 4 Ave, House 18"
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Landmark / Directions{' '}
                    <span className="text-[11px] font-semibold text-slate-400">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={form.landmark}
                    onChange={(e) => onChange({ landmark: e.target.value })}
                    placeholder="e.g. Near Simba Supermarket"
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              {form.district && !isOutsideByDistrict && (
                <div className="text-[12px] sm:text-[11px] font-semibold text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                  Base delivery fee for <strong>{form.district}</strong>:{' '}
                  <strong className={freeDeliveryGlobally || selectedAreaFee === 0 ? 'text-emerald-700' : 'text-red-700'}>
                    {freeDeliveryGlobally || selectedAreaFee === 0
                      ? 'FREE (0 RWF)'
                      : formatRWF(selectedAreaFee)}
                  </strong>
                </div>
              )}
            </div>
          ) : (
            /* TAB 2: PICK ON MAP */
            <div className="space-y-3">
              <DeliveryMapPicker
                lat={form.latitude}
                lng={form.longitude}
                street={form.street}
                landmark={form.landmark}
                district={form.district || 'Nyarugenge'}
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

              <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
                <div className="text-[13px] sm:text-[11px] font-bold text-slate-700">
                  Detected Location (Optional — edit if needed)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[13px] sm:text-[11px] text-slate-600 font-semibold mb-1">
                      Street Address (Optional)
                    </label>
                    <input
                      type="text"
                      value={form.street}
                      onChange={(e) => onChange({ street: e.target.value })}
                      placeholder="Auto-filled from map pin..."
                      className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-base sm:text-xs text-slate-900 focus:outline-none focus:border-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] sm:text-[11px] text-slate-600 font-semibold mb-1">
                      Landmark (Optional)
                    </label>
                    <input
                      type="text"
                      value={form.landmark}
                      onChange={(e) => onChange({ landmark: e.target.value })}
                      placeholder="Auto-filled neighborhood..."
                      className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-base sm:text-xs text-slate-900 focus:outline-none focus:border-red-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Friendly NON-BLOCKING Notice for Outside Configured Areas */}
          {isOutsideArea && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 space-y-2 text-emerald-950">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold text-[13.5px] sm:text-xs text-emerald-900">
                    Outside our automatic fee area — you can still place your order!
                  </p>
                  <p className="text-[12.5px] sm:text-[11px] text-emerald-800 mt-0.5">
                    {freeDeliveryGlobally
                      ? 'Free delivery is active. Continue to payment with 0 RWF delivery fee.'
                      : `No automatic delivery fee is added now. Continue to complete your order, and we will confirm any extra transport fee if needed via WhatsApp (${config.whatsappNumber}).`}
                  </p>
                </div>
              </div>

              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Ask Delivery Cost on WhatsApp (Optional)</span>
              </a>
            </div>
          )}
        </div>
      )}

      {/* Always allow advancing to Step 2 once Name & Phone are valid */}
      <button
        type="button"
        disabled={!canAdvance}
        onClick={onNextToPayment}
        className="w-full min-h-[48px] sm:min-h-0 py-3.5 sm:py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-[15px] sm:text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-45 cursor-pointer shadow-sm"
      >
        <span>Continue to Step 2: Payment Method</span>
        <ArrowRight className="w-4 h-4 shrink-0" />
      </button>
    </div>
  );
};
