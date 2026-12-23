import type {
  BusinessSettings,
  CartItem,
  CheckoutDeliveryConfig,
  DeliveryCalculationResult,
  DeliveryCategoryKey,
  Product,
  ShipmentPlanItem
} from '../types/index.ts';
import {
  DEFAULT_CHECKOUT_LOCATIONS,
  isCoordinateInKigali,
  KIGALI_DISTRICTS
} from '../data/rwandaLocations.ts';

export const DEFAULT_CHECKOUT_DELIVERY_CONFIG: CheckoutDeliveryConfig = {
  baseFees: {
    Nyarugenge: 2000,
    Gasabo: 3000,
    Kicukiro: 3000
  },
  tiers: {
    light: {
      maxWeightKg: 5,
      additionalFee: 0,
      vehicle: 'Motorcycle',
      message: 'Delivered by Motorcycle – Same Day.'
    },
    medium: {
      maxWeightKg: 20,
      additionalFee: 2000,
      vehicle: 'Motorcycle',
      message: 'Delivered by Motorcycle – Same Day.'
    },
    heavy: {
      maxWeightKg: 100,
      additionalFee: 8000,
      vehicle: 'Pickup Three-Wheeler + 2 Helpers',
      message: 'Delivered by Pickup Three-Wheeler + 2 Helpers – Next Day.'
    },
    very_heavy: {
      additionalFee: 15000,
      vehicle: '2x Pickup Three-Wheeler + 3 Helpers',
      message: 'Delivered by 2x Pickup Three-Wheeler + 3 Helpers – Book Delivery Date.'
    }
  },
  locations: {
    Nyarugenge: [...DEFAULT_CHECKOUT_LOCATIONS.Nyarugenge],
    Gasabo: [...DEFAULT_CHECKOUT_LOCATIONS.Gasabo],
    Kicukiro: [...DEFAULT_CHECKOUT_LOCATIONS.Kicukiro],
    'Outside Kigali': [...DEFAULT_CHECKOUT_LOCATIONS['Outside Kigali']]
  },
  codEnabled: true,
  manualMomoNumber: '0784712373',
  ussdPrefix: '*182*8*1*55011224*',
  whatsappNumber: '0784712373',
  availableDates: [],
  blockedDates: []
};

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getCheckoutDeliveryConfig(settings?: BusinessSettings | Record<string, string | undefined>): CheckoutDeliveryConfig {
  const s = settings || {};
  const parsedConfig = safeJsonParse<Partial<CheckoutDeliveryConfig>>(s.checkout_delivery_config_json, {});
  const parsedLocations = safeJsonParse<Record<string, string[]>>(s.checkout_locations_json, {});
  const parsedAvailDates = safeJsonParse<string[]>(s.available_delivery_dates_json, []);
  const parsedBlockedDates = safeJsonParse<string[]>(s.blocked_delivery_dates_json, []);

  const mergeList = (key: keyof typeof DEFAULT_CHECKOUT_LOCATIONS): string[] => {
    const fromLocs = parsedLocations[key];
    const fromCfg = parsedConfig.locations?.[key];
    const chosen = Array.isArray(fromLocs) && fromLocs.length > 0
      ? fromLocs
      : Array.isArray(fromCfg) && fromCfg.length > 0
      ? fromCfg
      : DEFAULT_CHECKOUT_LOCATIONS[key];
    return Array.from(new Set(chosen.map((x) => String(x || '').trim()).filter(Boolean)));
  };

  const rawCod = s.cod_enabled;
  const codEnabled =
    rawCod !== undefined
      ? rawCod !== '0' && rawCod.toLowerCase() !== 'false'
      : parsedConfig.codEnabled !== undefined
      ? Boolean(parsedConfig.codEnabled)
      : true;

  const baseFees = {
    Nyarugenge: Math.max(0, Math.round(Number(parsedConfig.baseFees?.Nyarugenge ?? 2000))),
    Gasabo: Math.max(0, Math.round(Number(parsedConfig.baseFees?.Gasabo ?? 3000))),
    Kicukiro: Math.max(0, Math.round(Number(parsedConfig.baseFees?.Kicukiro ?? 3000)))
  };

  const tiers = {
    light: {
      ...DEFAULT_CHECKOUT_DELIVERY_CONFIG.tiers.light,
      ...(parsedConfig.tiers?.light || {})
    },
    medium: {
      ...DEFAULT_CHECKOUT_DELIVERY_CONFIG.tiers.medium,
      ...(parsedConfig.tiers?.medium || {})
    },
    heavy: {
      ...DEFAULT_CHECKOUT_DELIVERY_CONFIG.tiers.heavy,
      ...(parsedConfig.tiers?.heavy || {})
    },
    very_heavy: {
      ...DEFAULT_CHECKOUT_DELIVERY_CONFIG.tiers.very_heavy,
      ...(parsedConfig.tiers?.very_heavy || {})
    }
  };

  const avail = Array.isArray(parsedAvailDates) && parsedAvailDates.length > 0
    ? parsedAvailDates
    : Array.isArray(parsedConfig.availableDates)
    ? parsedConfig.availableDates
    : [];

  const blocked = Array.isArray(parsedBlockedDates) && parsedBlockedDates.length > 0
    ? parsedBlockedDates
    : Array.isArray(parsedConfig.blockedDates)
    ? parsedConfig.blockedDates
    : [];

  return {
    baseFees,
    tiers,
    locations: {
      Nyarugenge: mergeList('Nyarugenge'),
      Gasabo: mergeList('Gasabo'),
      Kicukiro: mergeList('Kicukiro'),
      'Outside Kigali': mergeList('Outside Kigali')
    },
    codEnabled,
    manualMomoNumber: (s.momo_number || parsedConfig.manualMomoNumber || '0784712373').trim(),
    ussdPrefix: (s.ussd_prefix || parsedConfig.ussdPrefix || '*182*8*1*55011224*').trim(),
    whatsappNumber: (s.whatsapp || parsedConfig.whatsappNumber || '0784712373').trim(),
    availableDates: Array.from(new Set(avail.map((d) => String(d).trim()).filter(Boolean))).sort(),
    blockedDates: Array.from(new Set(blocked.map((d) => String(d).trim()).filter(Boolean))).sort()
  };
}

// ==========================================
// RWANDAN MOBILE NUMBER VALIDATION
// ==========================================

export interface PhoneValidationResult {
  valid: boolean;
  local: string; // e.g. 0784712373
  e164: string; // e.g. +250784712373
  msisdn: string; // e.g. 250784712373
  network: 'MTN' | 'Airtel' | 'Unknown';
  error?: string;
}

export function validateRwandanMobile(rawInput: string): PhoneValidationResult {
  const cleaned = String(rawInput || '').replace(/[\s()-]/g, '').trim();
  if (!cleaned) {
    return {
      valid: false,
      local: '',
      e164: '',
      msisdn: '',
      network: 'Unknown',
      error: 'Phone number is required.'
    };
  }

  let local = '';
  if (/^\+250(78|79|72|73)\d{7}$/.test(cleaned)) {
    local = '0' + cleaned.slice(4);
  } else if (/^250(78|79|72|73)\d{7}$/.test(cleaned)) {
    local = '0' + cleaned.slice(3);
  } else if (/^0(78|79|72|73)\d{7}$/.test(cleaned)) {
    local = cleaned;
  } else {
    return {
      valid: false,
      local: '',
      e164: '',
      msisdn: '',
      network: 'Unknown',
      error: 'Enter a valid Rwandan mobile number starting with 078, 079, 072, 073, or +250.'
    };
  }

  const prefix = local.slice(0, 3);
  const network: 'MTN' | 'Airtel' = prefix === '072' || prefix === '073' ? 'Airtel' : 'MTN';
  const msisdn = '250' + local.slice(1);
  return {
    valid: true,
    local,
    e164: '+' + msisdn,
    msisdn,
    network
  };
}

// ==========================================
// USSD & WHATSAPP HELPERS
// ==========================================

export function buildManualMomoUssd(amountRwf: number, ussdPrefix = '*182*8*1*55011224*'): string {
  const intAmount = Math.max(0, Math.round(Number(amountRwf) || 0));
  const normalizedPrefix = ussdPrefix.endsWith('*') ? ussdPrefix : `${ussdPrefix}*`;
  return `${normalizedPrefix}${intAmount}#`;
}

export function formatWhatsappMsisdn(phone = '0784712373'): string {
  const check = validateRwandanMobile(phone);
  if (check.valid) return check.msisdn;
  const digits = String(phone || '0784712373').replace(/\D/g, '');
  if (digits.startsWith('0')) return '250' + digits.slice(1);
  if (digits.startsWith('250')) return digits;
  return '250784712373';
}

export function buildOutsideKigaliWhatsAppMessage(params: {
  customerName: string;
  location: string;
  productSummary: string;
  amountRwf: number;
}): string {
  const name = params.customerName.trim() || 'Customer';
  const location = params.location.trim() || 'Outside Kigali';
  const product = params.productSummary.trim() || 'Selected items';
  const amount = `FRW ${Math.max(0, Math.round(Number(params.amountRwf) || 0)).toLocaleString('en-US')}`;
  return `Hello, I want delivery outside Kigali. My name is ${name}, my location is ${location}, I want to buy ${product} for ${amount}. Please help me with delivery price.`;
}

export function buildOutsideKigaliWhatsAppUrl(params: {
  whatsappNumber?: string;
  customerName: string;
  location: string;
  productSummary: string;
  amountRwf: number;
}): string {
  const msisdn = formatWhatsappMsisdn(params.whatsappNumber || '0784712373');
  const message = buildOutsideKigaliWhatsAppMessage(params);
  return `https://wa.me/${msisdn}?text=${encodeURIComponent(message)}`;
}

// ==========================================
// PRODUCT CLASSIFICATION & DELIVERY ENGINE
// ==========================================

const CATEGORY_RANK: Record<DeliveryCategoryKey, number> = {
  light: 1,
  medium: 2,
  heavy: 3,
  very_heavy: 4
};

export function classifyWeightKg(
  weightKg: number,
  config: CheckoutDeliveryConfig = DEFAULT_CHECKOUT_DELIVERY_CONFIG
): DeliveryCategoryKey {
  const w = Math.max(0, Number(weightKg) || 0);
  if (w <= config.tiers.light.maxWeightKg) return 'light';
  if (w <= config.tiers.medium.maxWeightKg) return 'medium';
  if (w <= config.tiers.heavy.maxWeightKg) return 'heavy';
  return 'very_heavy';
}

export function classifyProductUnit(
  product: Pick<Product, 'weight_kg' | 'delivery_category' | 'delivery_vehicle_override'>,
  config: CheckoutDeliveryConfig = DEFAULT_CHECKOUT_DELIVERY_CONFIG
): {
  weightKg: number;
  category: DeliveryCategoryKey;
  vehicleOverride: string | null;
} {
  const weightKg = Math.max(0.1, Number(product.weight_kg ?? 1) || 1);
  const explicit = product.delivery_category;
  let category: DeliveryCategoryKey =
    explicit && explicit !== 'auto' && CATEGORY_RANK[explicit]
      ? explicit
      : classifyWeightKg(weightKg, config);

  const vehicleOverride = product.delivery_vehicle_override?.trim() || null;
  // Never allow heavy/very_heavy product to be downgraded onto a motorcycle
  if (vehicleOverride && vehicleOverride.toLowerCase().includes('motorcycle') && CATEGORY_RANK[category] >= 3) {
    return { weightKg, category, vehicleOverride: null };
  }

  return { weightKg, category, vehicleOverride };
}

export function calculateCartDelivery(params: {
  items: Array<{ product: Pick<Product, 'id' | 'name' | 'weight_kg' | 'delivery_category' | 'delivery_vehicle_override'>; quantity: number }>;
  district: string;
  sector?: string;
  latitude?: number | null;
  longitude?: number | null;
  geocodeMetadata?: {
    district?: string;
    province?: string;
    city?: string;
    formattedAddress?: string;
  };
  config?: CheckoutDeliveryConfig;
}): DeliveryCalculationResult {
  const config = params.config || DEFAULT_CHECKOUT_DELIVERY_CONFIG;
  const district = (params.district || '').trim();
  const sector = (params.sector || '').trim();

  // Check Kigali district & sector & coordinate boundary
  const isKigaliDistrict = (KIGALI_DISTRICTS as readonly string[]).includes(district);
  const configuredDistrictSectors = config.locations[district] || [];
  const isValidSector =
    !sector ||
    configuredDistrictSectors.some((s) => s.toLowerCase() === sector.toLowerCase());

  let coordCheck: { inside: boolean; reason?: string } = { inside: true };
  if (
    typeof params.latitude === 'number' &&
    typeof params.longitude === 'number' &&
    Number.isFinite(params.latitude) &&
    Number.isFinite(params.longitude)
  ) {
    coordCheck = isCoordinateInKigali(params.latitude, params.longitude, params.geocodeMetadata);
  }

  if (!isKigaliDistrict || !isValidSector || !coordCheck.inside) {
    const outsideReason = !isKigaliDistrict
      ? `${district || 'Selected location'} is outside Kigali.`
      : !coordCheck.inside
      ? coordCheck.reason || 'Pinned map location is outside Kigali.'
      : `Sector "${sector}" is not a valid Kigali sector in ${district}.`;

    const totalWeightKg = params.items.reduce((sum, line) => {
      const qty = Math.max(1, Math.round(Number(line.quantity) || 1));
      const w = Math.max(0.1, Number(line.product.weight_kg ?? 1) || 1);
      return sum + w * qty;
    }, 0);

    return {
      isOutsideKigali: true,
      outsideKigaliReason: outsideReason,
      district: district || 'Outside Kigali',
      sector,
      baseFee: 0,
      weightFee: 0,
      totalDeliveryFee: 0,
      totalWeightKg: Math.round(totalWeightKg * 10) / 10,
      category: 'light',
      assignedVehicle: 'WhatsApp Custom Quote',
      deliveryMessage:
        'We deliver only in Kigali with automatic price. For delivery outside Kigali, please contact us on WhatsApp for help.',
      requiresDateBooking: false,
      showDateCalendar: false,
      isSameDay: false,
      shipments: [],
      splitRequired: false
    };
  }

  // Classify each line item & compute total weight
  let totalWeightKg = 0;
  let highestItemCategory: DeliveryCategoryKey = 'light';
  let customVehicleOverride: string | null = null;

  const classifiedLines = params.items.map((line) => {
    const qty = Math.max(1, Math.round(Number(line.quantity) || 1));
    const unit = classifyProductUnit(line.product, config);
    const lineWeight = Math.round(unit.weightKg * qty * 100) / 100;
    totalWeightKg += lineWeight;
    if (CATEGORY_RANK[unit.category] > CATEGORY_RANK[highestItemCategory]) {
      highestItemCategory = unit.category;
    }
    if (unit.vehicleOverride) {
      customVehicleOverride = unit.vehicleOverride;
    }
    return {
      product_id: line.product.id,
      product_name: line.product.name,
      quantity: qty,
      unit_weight_kg: unit.weightKg,
      line_weight_kg: lineWeight,
      category: unit.category,
      vehicleOverride: unit.vehicleOverride
    };
  });

  totalWeightKg = Math.round(totalWeightKg * 100) / 100;

  // Combined weight tier (non-overlapping):
  const combinedWeightCategory = classifyWeightKg(totalWeightKg, config);
  const finalCategory: DeliveryCategoryKey =
    CATEGORY_RANK[highestItemCategory] >= CATEGORY_RANK[combinedWeightCategory]
      ? highestItemCategory
      : combinedWeightCategory;

  const baseFee = Math.max(
    0,
    Math.round(Number(config.baseFees[district] ?? (district === 'Nyarugenge' ? 2000 : 3000)))
  );
  const tierRule = config.tiers[finalCategory];
  const weightFee = Math.max(0, Math.round(Number(tierRule.additionalFee) || 0));

  // Build safe vehicle shipment plan (never put heavy items on motorcycle; split if exceeding single vehicle capacity)
  const shipments: ShipmentPlanItem[] = [];
  const heavyItems = classifiedLines.filter((l) => CATEGORY_RANK[l.category] >= 3 || l.line_weight_kg > 20);
  const parcelItems = classifiedLines.filter((l) => CATEGORY_RANK[l.category] <= 2 && l.line_weight_kg <= 20);

  if (finalCategory === 'light' || finalCategory === 'medium') {
    // Everything <= 20kg and no heavy items -> 1 Motorcycle (or admin override)
    shipments.push({
      shipmentIndex: 1,
      vehicle: customVehicleOverride || tierRule.vehicle,
      category: finalCategory,
      totalWeightKg,
      items: classifiedLines.map((l) => ({
        product_id: l.product_id,
        product_name: l.product_name,
        quantity: l.quantity,
        weight_kg: l.line_weight_kg,
        category: l.category
      })),
      note: tierRule.message
    });
  } else if (finalCategory === 'heavy') {
    // Combined <= 100kg and no very_heavy item -> 1 Pickup Three-Wheeler + 2 Helpers carries everything safely
    shipments.push({
      shipmentIndex: 1,
      vehicle: customVehicleOverride || config.tiers.heavy.vehicle,
      category: 'heavy',
      totalWeightKg,
      items: classifiedLines.map((l) => ({
        product_id: l.product_id,
        product_name: l.product_name,
        quantity: l.quantity,
        weight_kg: l.line_weight_kg,
        category: l.category
      })),
      note: config.tiers.heavy.message
    });
  } else {
    // VERY HEAVY (>100kg or explicit very_heavy item): split safely across Pickup Three-Wheelers (+ Motorcycle for overflow light parcels if needed)
    let shipmentIdx = 1;
    let currentLoad: typeof classifiedLines = [];
    let currentWeight = 0;

    // Put heavy/large items first into Pickup Three-Wheelers (max 100kg per Pickup where possible)
    const orderedForPacking = [...heavyItems, ...parcelItems];
    for (const item of orderedForPacking) {
      if (currentLoad.length > 0 && currentWeight + item.line_weight_kg > config.tiers.heavy.maxWeightKg) {
        const isSmallOnly = currentLoad.every((x) => CATEGORY_RANK[x.category] <= 2) && currentWeight <= config.tiers.medium.maxWeightKg;
        shipments.push({
          shipmentIndex: shipmentIdx++,
          vehicle: isSmallOnly ? config.tiers.medium.vehicle : config.tiers.heavy.vehicle,
          category: isSmallOnly ? 'medium' : 'heavy',
          totalWeightKg: Math.round(currentWeight * 100) / 100,
          items: currentLoad.map((l) => ({
            product_id: l.product_id,
            product_name: l.product_name,
            quantity: l.quantity,
            weight_kg: l.line_weight_kg,
            category: l.category
          })),
          note: isSmallOnly ? config.tiers.medium.message : 'Pickup Three-Wheeler + Helpers batch'
        });
        currentLoad = [];
        currentWeight = 0;
      }
      currentLoad.push(item);
      currentWeight += item.line_weight_kg;
    }

    if (currentLoad.length > 0) {
      const isSmallOnly =
        currentLoad.every((x) => CATEGORY_RANK[x.category] <= 2) &&
        currentWeight <= config.tiers.medium.maxWeightKg &&
        shipments.length > 0;
      shipments.push({
        shipmentIndex: shipmentIdx++,
        vehicle: isSmallOnly ? config.tiers.medium.vehicle : config.tiers.heavy.vehicle,
        category: isSmallOnly ? 'medium' : 'very_heavy',
        totalWeightKg: Math.round(currentWeight * 100) / 100,
        items: currentLoad.map((l) => ({
          product_id: l.product_id,
          product_name: l.product_name,
          quantity: l.quantity,
          weight_kg: l.line_weight_kg,
          category: l.category
        })),
        note: isSmallOnly ? 'Separate Motorcycle express parcel batch' : 'Pickup Three-Wheeler + Helpers batch'
      });
    }
  }

  const assignedVehicle = customVehicleOverride || tierRule.vehicle;

  return {
    isOutsideKigali: false,
    district,
    sector,
    baseFee,
    weightFee,
    totalDeliveryFee: baseFee + weightFee,
    totalWeightKg,
    category: finalCategory,
    assignedVehicle,
    deliveryMessage: tierRule.message,
    requiresDateBooking: finalCategory === 'very_heavy',
    showDateCalendar: finalCategory === 'heavy' || finalCategory === 'very_heavy',
    isSameDay: finalCategory === 'light' || finalCategory === 'medium',
    shipments,
    splitRequired: shipments.length > 1
  };
}

// ==========================================
// DELIVERY DATE CALENDAR HELPERS
// ==========================================

export function getLocalIsoDate(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getSelectableDeliveryDates(
  config: CheckoutDeliveryConfig,
  daysAhead = 21,
  minOffsetDays = 1
): Array<{ date: string; available: boolean; reason?: string }> {
  const blocked = new Set(config.blockedDates);
  const allowList = config.availableDates.length > 0 ? new Set(config.availableDates) : null;
  const out: Array<{ date: string; available: boolean; reason?: string }> = [];

  const today = new Date();
  for (let i = minOffsetDays; i <= daysAhead; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const iso = getLocalIsoDate(d);
    const isBlocked = blocked.has(iso);
    const isInAllowList = allowList ? allowList.has(iso) : true;
    out.push({
      date: iso,
      available: !isBlocked && isInAllowList,
      reason: isBlocked
        ? 'Blocked by store admin'
        : !isInAllowList
        ? 'Not scheduled for delivery'
        : undefined
    });
  }
  return out;
}

export function isDeliveryDateSelectable(
  dateStr: string,
  config: CheckoutDeliveryConfig
): { valid: boolean; error?: string } {
  const clean = String(dateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return { valid: false, error: 'Please select a valid delivery date (YYYY-MM-DD).' };
  }
  const todayIso = getLocalIsoDate(new Date());
  if (clean < todayIso) {
    return { valid: false, error: 'Delivery date cannot be in the past.' };
  }
  if (config.blockedDates.includes(clean)) {
    return { valid: false, error: `Selected date (${clean}) is unavailable for delivery.` };
  }
  if (config.availableDates.length > 0 && !config.availableDates.includes(clean)) {
    return { valid: false, error: `Selected date (${clean}) is not in the open delivery schedule.` };
  }
  return { valid: true };
}

export function calculateCartDeliveryForItems(
  cartItems: CartItem[],
  params: {
    district: string;
    sector?: string;
    latitude?: number | null;
    longitude?: number | null;
    geocodeMetadata?: { district?: string; province?: string; city?: string; formattedAddress?: string };
    config?: CheckoutDeliveryConfig;
  }
): DeliveryCalculationResult {
  return calculateCartDelivery({
    items: cartItems.map((c) => ({ product: c.product, quantity: c.quantity })),
    ...params
  });
}
