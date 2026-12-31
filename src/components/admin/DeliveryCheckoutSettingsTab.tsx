import React, { useMemo, useState } from 'react';
import {
  Truck,
  Save,
  MapPin,
  Calendar,
  CreditCard,
  CheckCircle2,
  XCircle,
  MessageCircle,
  Plus,
  Trash2,
  ExternalLink,
  ShieldCheck,
  Store
} from 'lucide-react';
import {
  BusinessSettings,
  CheckoutDeliveryConfig,
  Order
} from '../../types/index.ts';
import { useApp } from '../../context/AppContext.tsx';
import {
  verifyManualPaymentInSupabase,
  confirmCodPaymentInSupabase,
  saveWhatsappQuoteInSupabase
} from '../../services/supabaseData.ts';
import {
  DEFAULT_CHECKOUT_DELIVERY_CONFIG,
  DEFAULT_PICKUP_ADDRESS,
  getCheckoutDeliveryConfig,
  getConfiguredDeliveryDistricts,
  buildOutsideKigaliWhatsAppUrl
} from '../../utils/deliveryCalculator.ts';
import { DEFAULT_CHECKOUT_LOCATIONS } from '../../data/rwandaLocations.ts';
import { formatRWF } from '../../utils/formatters.ts';

interface DeliveryCheckoutSettingsTabProps {
  settings: BusinessSettings;
  orders: Order[];
  onRefreshOrders: () => Promise<void>;
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (msg: string) => void;
}

const DEFAULT_KIGALI_AREAS = ['Nyarugenge', 'Gasabo', 'Kicukiro'];

export const DeliveryCheckoutSettingsTab: React.FC<DeliveryCheckoutSettingsTabProps> = ({
  settings,
  orders,
  onRefreshOrders,
  onNotifySuccess,
  onNotifyError
}) => {
  const { authToken, saveSettings } = useApp();
  const initialConfig = useMemo(() => getCheckoutDeliveryConfig(settings), [settings]);

  const [config, setConfig] = useState<CheckoutDeliveryConfig>(initialConfig);
  const [selectedLocDistrict, setSelectedLocDistrict] = useState<string>('Nyarugenge');
  const [newSectorInput, setNewSectorInput] = useState('');
  const [newAreaName, setNewAreaName] = useState('');
  const [newAreaFee, setNewAreaFee] = useState('0');
  const [newBlockedDate, setNewBlockedDate] = useState('');
  const [newAvailDate, setNewAvailDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [processingOrderId, setProcessingOrderId] = useState<string | null>(null);
  const [quoteFeeDrafts, setQuoteFeeDrafts] = useState<Record<string, string>>({});

  const configuredDistricts = useMemo(() => getConfiguredDeliveryDistricts(config), [config]);
  const locationTabs = useMemo(
    () => [...configuredDistricts, 'Outside Kigali'],
    [configuredDistricts]
  );

  const pendingVerificationOrders = orders.filter(
    (o) => String(o.status || '').toUpperCase() === 'PENDING_VERIFICATION'
  );
  const codPendingOrders = orders.filter(
    (o) => String(o.status || '').toUpperCase() === 'COD_PENDING'
  );
  const outsideWhatsappOrders = orders.filter(
    (o) => String(o.status || '').toUpperCase() === 'WAITING_FOR_WHATSAPP_CONFIRMATION'
  );

  const handleSaveConfig = async () => {
    setSaving(true);
    const payload: BusinessSettings = {
      ...settings,
      cod_enabled: config.codEnabled ? '1' : '0',
      momo_number: config.manualMomoNumber,
      ussd_prefix: config.ussdPrefix,
      whatsapp: config.whatsappNumber,
      checkout_locations_json: JSON.stringify(config.locations),
      available_delivery_dates_json: JSON.stringify(config.availableDates),
      blocked_delivery_dates_json: JSON.stringify(config.blockedDates),
      checkout_delivery_config_json: JSON.stringify(config)
    };
    const res = await saveSettings(payload);
    setSaving(false);
    if (!res.success) {
      onNotifyError(res.error || 'Failed to save checkout delivery settings');
      return;
    }
    onNotifySuccess('Saved flexible delivery, shop pickup, areas, fees & checkout settings!');
  };

  const handleAddDeliveryArea = () => {
    const clean = newAreaName.trim();
    if (!clean) return;
    if (clean.toLowerCase() === 'outside kigali' || clean.toLowerCase() === 'shop pickup') {
      onNotifyError('Please enter a specific area or district name.');
      return;
    }
    const exists = configuredDistricts.some((d) => d.toLowerCase() === clean.toLowerCase());
    if (exists) {
      onNotifyError(`Area "${clean}" is already in your delivery list.`);
      return;
    }
    const fee = Math.max(0, Math.round(Number(newAreaFee) || 0));
    setConfig((prev) => ({
      ...prev,
      baseFees: { ...prev.baseFees, [clean]: fee },
      locations: { ...prev.locations, [clean]: prev.locations[clean] || [] }
    }));
    setSelectedLocDistrict(clean);
    setNewAreaName('');
    setNewAreaFee('0');
  };

  const handleRemoveDeliveryArea = (area: string) => {
    if (DEFAULT_KIGALI_AREAS.includes(area)) return;
    setConfig((prev) => {
      const nextBaseFees = { ...prev.baseFees };
      delete nextBaseFees[area];
      const nextLocations = { ...prev.locations };
      delete nextLocations[area];
      return { ...prev, baseFees: nextBaseFees, locations: nextLocations };
    });
    if (selectedLocDistrict === area) {
      setSelectedLocDistrict('Nyarugenge');
    }
  };

  const handleVerifyManualMomo = async (orderId: string, action: 'approve' | 'reject') => {
    if (!authToken) return;
    setProcessingOrderId(orderId);
    try {
      await verifyManualPaymentInSupabase(orderId, action);
      onNotifySuccess(
        action === 'approve'
          ? 'Manual Mobile Money transaction verified and marked PAID!'
          : 'Manual payment rejected and order flagged.'
      );
      await onRefreshOrders();
    } catch (err: any) {
      onNotifyError(err.message || 'Could not update payment status');
    } finally {
      setProcessingOrderId(null);
    }
  };

  const handleConfirmCod = async (orderId: string) => {
    if (!authToken) return;
    setProcessingOrderId(orderId);
    try {
      await confirmCodPaymentInSupabase(orderId);
      onNotifySuccess('Cash on Delivery payment marked collected & delivered!');
      await onRefreshOrders();
    } catch (err: any) {
      onNotifyError(err.message || 'Failed to confirm COD payment');
    } finally {
      setProcessingOrderId(null);
    }
  };

  const handleUpdateWhatsappQuote = async (order: Order, markPaid: boolean) => {
    if (!authToken) return;
    const draftFee = Number(quoteFeeDrafts[order.id] ?? order.delivery_fee ?? 0);
    setProcessingOrderId(order.id);
    try {
      await saveWhatsappQuoteInSupabase(order.id, Math.max(0, Math.round(draftFee)));
      if (markPaid) {
        await verifyManualPaymentInSupabase(order.id, 'approve', 'Outside-Kigali WhatsApp quote paid & confirmed.');
      }
      onNotifySuccess(
        markPaid
          ? `Outside-Kigali order ${order.order_number} quote finalized & marked PAID!`
          : `Updated delivery quote for ${order.order_number} to ${formatRWF(draftFee)}.`
      );
      await onRefreshOrders();
    } catch (err: any) {
      onNotifyError(err.message || 'Could not update Outside-Kigali quote');
    } finally {
      setProcessingOrderId(null);
    }
  };

  const handleAddSector = () => {
    const clean = newSectorInput.trim();
    if (!clean) return;
    setConfig((prev) => ({
      ...prev,
      locations: {
        ...prev.locations,
        [selectedLocDistrict]: Array.from(new Set([...(prev.locations[selectedLocDistrict] || []), clean]))
      }
    }));
    setNewSectorInput('');
  };

  const handleRemoveSector = (sec: string) => {
    setConfig((prev) => ({
      ...prev,
      locations: {
        ...prev.locations,
        [selectedLocDistrict]: (prev.locations[selectedLocDistrict] || []).filter((x) => x !== sec)
      }
    }));
  };

  const feesWaivedGlobally = Boolean(config.freeDeliveryEnabled) || config.chargeDeliveryFees === false;

  return (
    <div className="space-y-6 text-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#262626]">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Truck className="w-5 h-5 text-[#DC2626]" />
            <span>Flexible Delivery, Shop Pickup, Fees &amp; Verification Queue</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Enable free delivery, manage Shop Pickup details, add or remove delivery areas, adjust/remove fees, and verify customer payments.
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSaveConfig}
          className="px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Checkout Settings'}</span>
        </button>
      </div>

      {/* SECTION A: LIVE VERIFICATION & QUOTE QUEUES */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Manual MoMo Verification Queue */}
        <div className="p-4 rounded-2xl bg-[#111111] border border-amber-800/60 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-amber-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Manual MoMo Verification ({pendingVerificationOrders.length})</span>
            </h4>
          </div>
          {pendingVerificationOrders.length === 0 ? (
            <p className="text-[11px] text-slate-400">No pending manual MoMo payments to verify.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {pendingVerificationOrders.map((ord) => (
                <div key={ord.id} className="p-3 rounded-xl bg-[#0A0A0A] border border-[#262626] space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-mono font-bold text-white">{ord.order_number}</span>
                    <span className="font-mono font-bold text-[#DC2626]">{formatRWF(ord.total_amount)}</span>
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {ord.full_name || ord.customer_name} · {ord.phone || ord.customer_phone}
                  </div>
                  <div className="p-2 rounded bg-amber-950/60 border border-amber-700/60 text-amber-200 text-[11px] break-words space-y-1.5">
                    <div>
                      Paid by: <strong>{ord.transaction_id || 'Missing'}</strong>
                      {ord.payment_phone ? ` (From ${ord.payment_phone})` : ''}
                    </div>
                    {ord.payment_message && (
                      <div className="p-1.5 rounded bg-black/30 text-amber-100 text-[10.5px] leading-snug break-words">
                        Msg: {ord.payment_message}
                      </div>
                    )}
                    {ord.payment_screenshot_url && (
                      <a
                        href={ord.payment_screenshot_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 text-[10.5px] font-semibold text-sky-300 hover:underline"
                      >
                        <img
                          src={ord.payment_screenshot_url}
                          alt="Payment proof"
                          className="w-10 h-10 rounded object-cover border border-amber-700/60"
                        />
                        <span>View screenshot</span>
                      </a>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={processingOrderId === ord.id}
                      onClick={() => handleVerifyManualMomo(ord.id, 'approve')}
                      className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve Paid</span>
                    </button>
                    <button
                      type="button"
                      disabled={processingOrderId === ord.id}
                      onClick={() => handleVerifyManualMomo(ord.id, 'reject')}
                      className="px-3 py-1.5 rounded-lg bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-800 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Cash on Delivery Pending Queue */}
        <div className="p-4 rounded-2xl bg-[#111111] border border-sky-800/60 space-y-3">
          <h4 className="font-bold text-sky-300 flex items-center gap-1.5">
            <CreditCard className="w-4 h-4" />
            <span>Cash on Delivery Pending ({codPendingOrders.length})</span>
          </h4>
          {codPendingOrders.length === 0 ? (
            <p className="text-[11px] text-slate-400">No active Cash on Delivery orders awaiting collection.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {codPendingOrders.map((ord) => (
                <div key={ord.id} className="p-3 rounded-xl bg-[#0A0A0A] border border-[#262626] space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-mono font-bold text-white">{ord.order_number}</span>
                    <span className="font-mono font-bold text-sky-300">{formatRWF(ord.total_amount)}</span>
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {ord.full_name || ord.customer_name} · {ord.district}{ord.sector ? ` / ${ord.sector}` : ''}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    Vehicle: {ord.delivery_vehicle || 'Motorcycle'}
                    {ord.delivery_date ? ` · Booked: ${ord.delivery_date}` : ''}
                  </div>
                  <button
                    type="button"
                    disabled={processingOrderId === ord.id}
                    onClick={() => handleConfirmCod(ord.id)}
                    className="w-full py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirm Cash Collected</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Outside Kigali WhatsApp Quote Queue */}
        <div className="p-4 rounded-2xl bg-[#111111] border border-emerald-800/60 space-y-3">
          <h4 className="font-bold text-emerald-300 flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4" />
            <span>Outside-Kigali WhatsApp Quotes ({outsideWhatsappOrders.length})</span>
          </h4>
          {outsideWhatsappOrders.length === 0 ? (
            <p className="text-[11px] text-slate-400">No outside-Kigali orders waiting for WhatsApp quote.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {outsideWhatsappOrders.map((ord) => {
                const draftFee = quoteFeeDrafts[ord.id] ?? String(ord.delivery_fee || '');
                const waUrl = buildOutsideKigaliWhatsAppUrl({
                  whatsappNumber: ord.customer_phone,
                  customerName: ord.full_name || ord.customer_name,
                  location: `${ord.district} ${ord.sector || ''}`,
                  productSummary: (ord as any).product_name || 'Your Atlas Store Order',
                  amountRwf: ord.subtotal
                });
                return (
                  <div key={ord.id} className="p-3 rounded-xl bg-[#0A0A0A] border border-[#262626] space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-mono font-bold text-white">{ord.order_number}</span>
                      <span className="font-mono text-emerald-300">{formatRWF(ord.subtotal)} + fee</span>
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {ord.full_name || ord.customer_name} · {ord.sector || ord.district}
                    </div>
                    {ord.maps_link && (
                      <a
                        href={ord.maps_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] text-red-400 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" /> Open Customer Pin
                      </a>
                    )}
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        value={draftFee}
                        onChange={(e) =>
                          setQuoteFeeDrafts((p) => ({ ...p, [ord.id]: e.target.value }))
                        }
                        placeholder="Quoted Delivery RWF"
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#111111] border border-[#2A2A2A] text-white font-mono text-[11px]"
                      />
                      <button
                        type="button"
                        disabled={processingOrderId === ord.id}
                        onClick={() => handleUpdateWhatsappQuote(ord, false)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#1C1C1C] text-white font-bold text-[10px] cursor-pointer"
                      >
                        Set Fee
                      </button>
                      <button
                        type="button"
                        disabled={processingOrderId === ord.id}
                        onClick={() => handleUpdateWhatsappQuote(ord, true)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[10px] cursor-pointer"
                      >
                        Mark Paid
                      </button>
                    </div>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[10px] text-emerald-400 hover:underline inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-3 h-3" /> Reply Client on WhatsApp
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* SECTION A2: GLOBAL FREE DELIVERY & SHOP PICKUP CONTROLS */}
      <div className="p-5 rounded-2xl bg-[#111111] border border-[#DC2626]/40 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-bold text-white flex items-center gap-2">
            <Store className="w-4 h-4 text-[#DC2626]" />
            <span>Global Free Delivery &amp; Shop Pickup Settings</span>
          </h4>
          {feesWaivedGlobally && (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-950/80 border border-emerald-700 text-emerald-300 font-bold text-[10.5px]">
              All Checkout Delivery Fees Are Currently 0 RWF (FREE)
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] cursor-pointer">
            <div>
              <div className="font-bold text-white">Enable Free Delivery for All Orders</div>
              <div className="text-[11px] text-slate-400">
                Customers pay 0 RWF delivery fee regardless of area or weight.
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(config.freeDeliveryEnabled)}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, freeDeliveryEnabled: e.target.checked }))
              }
              className="w-5 h-5 accent-emerald-500 shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] cursor-pointer">
            <div>
              <div className="font-bold text-white">Charge Delivery Fees</div>
              <div className="text-[11px] text-slate-400">
                Turn off to temporarily waive fees without deleting your area rates below.
              </div>
            </div>
            <input
              type="checkbox"
              checked={config.chargeDeliveryFees !== false}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, chargeDeliveryFees: e.target.checked }))
              }
              className="w-5 h-5 accent-[#DC2626] shrink-0"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-slate-300 font-semibold mb-1">
              Shop Pickup Address (Shown to Customers)
            </label>
            <input
              type="text"
              value={config.pickupAddress ?? ''}
              onChange={(e) => setConfig((p) => ({ ...p, pickupAddress: e.target.value }))}
              placeholder={DEFAULT_PICKUP_ADDRESS}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] text-white"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-semibold mb-1">
              Shop Pickup Instructions (Hours / Collection Note)
            </label>
            <input
              type="text"
              value={config.pickupInstructions ?? ''}
              onChange={(e) => setConfig((p) => ({ ...p, pickupInstructions: e.target.value }))}
              placeholder="Open Monday – Saturday. Bring your order number when collecting."
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] text-white"
            />
          </div>
        </div>
      </div>

      {/* SECTION B: DELIVERY AREAS, BASE FEES, COD TOGGLE & MOMO USSD */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-[#111111] border border-[#262626] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#DC2626]" />
              <span>Delivery Areas &amp; Base Fees (RWF)</span>
            </h4>
            <button
              type="button"
              onClick={() =>
                setConfig((prev) => {
                  const zeroFees: CheckoutDeliveryConfig['baseFees'] = {
                    Nyarugenge: 0,
                    Gasabo: 0,
                    Kicukiro: 0
                  };
                  for (const key of Object.keys(prev.baseFees)) {
                    zeroFees[key] = 0;
                  }
                  return { ...prev, baseFees: zeroFees };
                })
              }
              className="text-[11px] text-emerald-400 hover:underline font-semibold cursor-pointer"
            >
              Set All Areas Free (0)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {configuredDistricts.map((dist) => {
              const isCustom = !DEFAULT_KIGALI_AREAS.includes(dist);
              return (
                <div
                  key={dist}
                  className="p-2.5 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-slate-200 font-semibold truncate">{dist}</label>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            baseFees: { ...prev.baseFees, [dist]: 0 }
                          }))
                        }
                        className="px-1.5 py-0.5 rounded bg-[#1A1A1A] hover:bg-emerald-900/70 text-emerald-300 border border-[#2F2F2F] text-[10px] font-bold cursor-pointer"
                      >
                        Free (0)
                      </button>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDeliveryArea(dist)}
                          title={`Remove ${dist}`}
                          className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={config.baseFees[dist] ?? 0}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        baseFees: { ...prev.baseFees, [dist]: Math.max(0, Number(e.target.value) || 0) }
                      }))
                    }
                    className="w-full px-3 py-1.5 rounded-lg bg-[#111111] border border-[#2A2A2A] text-white font-mono font-bold"
                  />
                </div>
              );
            })}
          </div>

          {/* Add Custom Delivery Area */}
          <div className="pt-2 border-t border-[#262626] space-y-2">
            <label className="block text-slate-300 font-semibold">Add Custom Delivery Area / Zone</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newAreaName}
                onChange={(e) => setNewAreaName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDeliveryArea();
                  }
                }}
                placeholder="e.g. Bugesera, Rwamagana, Musanze"
                className="flex-1 px-3 py-2 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] text-white"
              />
              <input
                type="number"
                min={0}
                value={newAreaFee}
                onChange={(e) => setNewAreaFee(e.target.value)}
                placeholder="Fee RWF"
                className="sm:w-28 px-3 py-2 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] text-white font-mono"
              />
              <button
                type="button"
                onClick={handleAddDeliveryArea}
                className="px-3.5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Add Area
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[#262626] space-y-3">
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] cursor-pointer">
              <div>
                <div className="font-bold text-white">Allow Cash on Delivery (COD)</div>
                <div className="text-[11px] text-slate-400">
                  Admin toggle for Cash on Delivery support (checkout currently uses MTN MoMo).
                </div>
              </div>
              <input
                type="checkbox"
                checked={config.codEnabled}
                onChange={(e) => setConfig((prev) => ({ ...prev, codEnabled: e.target.checked }))}
                className="w-5 h-5 accent-emerald-500"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">Manual MoMo Number</label>
                <input
                  type="text"
                  value={config.manualMomoNumber}
                  onChange={(e) => setConfig((p) => ({ ...p, manualMomoNumber: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">USSD Code Prefix</label>
                <input
                  type="text"
                  value={config.ussdPrefix}
                  onChange={(e) => setConfig((p) => ({ ...p, ussdPrefix: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">WhatsApp Care Line</label>
                <input
                  type="text"
                  value={config.whatsappNumber}
                  onChange={(e) => setConfig((p) => ({ ...p, whatsappNumber: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] text-white font-mono"
                />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION C: EDITABLE DISTRICT & SECTOR LISTS */}
        <div className="p-5 rounded-2xl bg-[#111111] border border-[#262626] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-bold text-white">Editable District &amp; Sector Lists</h4>
            <button
              type="button"
              onClick={() =>
                setConfig((p) => ({
                  ...p,
                  locations: {
                    ...p.locations,
                    Nyarugenge: [...DEFAULT_CHECKOUT_LOCATIONS.Nyarugenge],
                    Gasabo: [...DEFAULT_CHECKOUT_LOCATIONS.Gasabo],
                    Kicukiro: [...DEFAULT_CHECKOUT_LOCATIONS.Kicukiro],
                    'Outside Kigali': [...DEFAULT_CHECKOUT_LOCATIONS['Outside Kigali']]
                  }
                }))
              }
              className="text-[11px] text-[#DC2626] hover:underline cursor-pointer"
            >
              Reset Default Kigali List
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {locationTabs.map((dist) => (
              <button
                key={dist}
                type="button"
                onClick={() => setSelectedLocDistrict(dist)}
                className={`px-3 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer ${
                  selectedLocDistrict === dist
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#0A0A0A] text-slate-300 border border-[#2A2A2A]'
                }`}
              >
                {dist} ({(config.locations[dist] || []).length})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 rounded-xl bg-[#0A0A0A] border border-[#262626]">
            {(config.locations[selectedLocDistrict] || []).length === 0 ? (
              <span className="text-[11px] text-slate-500 p-1">
                No sectors added yet. Customers can still select {selectedLocDistrict} or enter a location manually.
              </span>
            ) : (
              (config.locations[selectedLocDistrict] || []).map((sec) => (
                <span
                  key={sec}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1A1A1A] text-slate-200 border border-[#2A2A2A]"
                >
                  <span>{sec}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSector(sec)}
                    className="text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newSectorInput}
              onChange={(e) => setNewSectorInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSector();
                }
              }}
              placeholder={`Add sector / town to ${selectedLocDistrict}...`}
              className="flex-1 px-3 py-2 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] text-white"
            />
            <button
              type="button"
              onClick={handleAddSector}
              className="px-3.5 py-2 rounded-xl bg-[#1C1C1C] hover:bg-[#262626] text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>
      </div>

      {/* SECTION D: WEIGHT TIERS & DELIVERY CALENDAR DATES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-[#111111] border border-[#262626] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-white">Product Delivery Weight Tiers &amp; Vehicles</h4>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setConfig((p) => ({
                    ...p,
                    tiers: {
                      light: { ...p.tiers.light, additionalFee: 0 },
                      medium: { ...p.tiers.medium, additionalFee: 0 },
                      heavy: { ...p.tiers.heavy, additionalFee: 0 },
                      very_heavy: { ...p.tiers.very_heavy, additionalFee: 0 }
                    }
                  }))
                }
                className="text-[11px] text-emerald-400 hover:underline font-semibold cursor-pointer"
              >
                Zero All Fees
              </button>
              <button
                type="button"
                onClick={() =>
                  setConfig((p) => ({ ...p, tiers: DEFAULT_CHECKOUT_DELIVERY_CONFIG.tiers }))
                }
                className="text-[11px] text-[#DC2626] hover:underline cursor-pointer"
              >
                Reset Tiers
              </button>
            </div>
          </div>

          {(['light', 'medium', 'heavy', 'very_heavy'] as const).map((tierKey) => {
            const rule = config.tiers[tierKey];
            return (
              <div
                key={tierKey}
                className="p-3 rounded-xl bg-[#0A0A0A] border border-[#262626] grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center"
              >
                <div>
                  <div className="font-extrabold uppercase text-[#DC2626] text-[11px]">
                    {tierKey.replace('_', ' ')}
                  </div>
                  {'maxWeightKg' in rule && rule.maxWeightKg !== undefined ? (
                    <div className="text-[10px] text-slate-400">Up to {rule.maxWeightKg} kg</div>
                  ) : (
                    <div className="text-[10px] text-slate-400">Above 100 kg</div>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400">Vehicle</label>
                  <input
                    type="text"
                    value={rule.vehicle}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        tiers: {
                          ...prev.tiers,
                          [tierKey]: { ...prev.tiers[tierKey], vehicle: e.target.value }
                        }
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#111111] border border-[#2A2A2A] text-white text-[11px]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <label className="text-[10px] text-slate-400">Add Fee (RWF)</label>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          tiers: {
                            ...prev.tiers,
                            [tierKey]: { ...prev.tiers[tierKey], additionalFee: 0 }
                          }
                        }))
                      }
                      className="text-[9.5px] font-bold text-emerald-400 hover:underline cursor-pointer"
                    >
                      Set 0
                    </button>
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={rule.additionalFee}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        tiers: {
                          ...prev.tiers,
                          [tierKey]: {
                            ...prev.tiers[tierKey],
                            additionalFee: Math.max(0, Number(e.target.value) || 0)
                          }
                        }
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#111111] border border-[#2A2A2A] text-white font-mono text-[11px]"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-5 rounded-2xl bg-[#111111] border border-[#262626] space-y-4">
          <h4 className="font-bold text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#DC2626]" />
            <span>Heavy &amp; Very Heavy Delivery Dates Schedule</span>
          </h4>

          {/* Blocked Dates */}
          <div className="space-y-2">
            <label className="block font-semibold text-rose-300">
              Unavailable / Blocked Dates (Customers cannot book these)
            </label>
            <div className="flex gap-2">
              <input
                type="date"
                value={newBlockedDate}
                onChange={(e) => setNewBlockedDate(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newBlockedDate) return;
                  setConfig((p) => ({
                    ...p,
                    blockedDates: Array.from(new Set([...p.blockedDates, newBlockedDate])).sort()
                  }));
                  setNewBlockedDate('');
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-900 text-white font-bold cursor-pointer"
              >
                Block Date
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {config.blockedDates.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-950/70 border border-rose-800 text-rose-200 font-mono"
                >
                  {d}
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        blockedDates: p.blockedDates.filter((x) => x !== d)
                      }))
                    }
                    className="cursor-pointer hover:text-white"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Explicit Available Dates Allow-list (Optional) */}
          <div className="space-y-2 pt-3 border-t border-[#262626]">
            <label className="block font-semibold text-emerald-300">
              Optional Open Delivery Dates Allow-list (Leave empty to allow all upcoming unblocked dates)
            </label>
            <div className="flex gap-2">
              <input
                type="date"
                value={newAvailDate}
                onChange={(e) => setNewAvailDate(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newAvailDate) return;
                  setConfig((p) => ({
                    ...p,
                    availableDates: Array.from(new Set([...p.availableDates, newAvailDate])).sort()
                  }));
                  setNewAvailDate('');
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white font-bold cursor-pointer"
              >
                Add Open Date
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {config.availableDates.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-800 text-emerald-200 font-mono"
                >
                  {d}
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        availableDates: p.availableDates.filter((x) => x !== d)
                      }))
                    }
                    className="cursor-pointer hover:text-white"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};
