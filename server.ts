import express, { Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import {
  buildGoogleMapsPinLink,
  DEFAULT_CHECKOUT_LOCATIONS,
  inferNearestKigaliDistrictAndSector,
  isCoordinateInKigali
} from './src/data/rwandaLocations.ts';
import {
  calculateCartDelivery,
  getCheckoutDeliveryConfig,
  validateRwandanMobile
} from './src/utils/deliveryCalculator.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let supabaseConfigDefaults: { url?: string; anonKey?: string; publishableKey?: string; projectId?: string } = {};
try {
  const cfgPath = path.resolve(__dirname, 'supabase-config.json');
  if (fs.existsSync(cfgPath)) {
    supabaseConfigDefaults = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  }
} catch {
  // ignore malformed config
}

const SUPABASE_URL = (
  process.env.VITE_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  supabaseConfigDefaults.url ||
  'https://xoigslxtypoxpvgxvocr.supabase.co'
)
  .trim()
  .replace(/\/+$/, '');

const SUPABASE_PROJECT_ID = (
  process.env.SUPABASE_PROJECT_ID ||
  supabaseConfigDefaults.projectId ||
  'xoigslxtypoxpvgxvocr'
).trim();

const SUPABASE_SERVER_KEY = (
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  supabaseConfigDefaults.publishableKey ||
  supabaseConfigDefaults.anonKey ||
  ''
).trim();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static assets
app.use('/src/assets', express.static(path.resolve(__dirname, 'src/assets')));
app.use('/assets', express.static(path.resolve(__dirname, 'public/assets')));
app.use('/assets', express.static(path.resolve(__dirname, 'src/assets')));
app.use(express.static(path.resolve(__dirname, 'public')));

app.get('/favicon.ico', (_req, res) => {
  const svgIcon = path.resolve(__dirname, 'public/favicon.svg');
  if (fs.existsSync(svgIcon)) {
    res.type('image/svg+xml');
    return res.sendFile(svgIcon);
  }
  return res.status(204).end();
});

// ==========================================
// STATELESS HELPER FUNCTIONS (NO LOCAL DB)
// ==========================================

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function detectGatewayConfig(): { configured: boolean; provider: 'paypack' | 'flutterwave' | null } {
  if (process.env.PAYPACK_CLIENT_ID && process.env.PAYPACK_CLIENT_SECRET) {
    return { configured: true, provider: 'paypack' };
  }
  if (process.env.FLW_SECRET_KEY) {
    return { configured: true, provider: 'flutterwave' };
  }
  return { configured: false, provider: null };
}

interface PendingPaymentTx {
  reference: string;
  provider: 'paypack' | 'flutterwave';
  paymentMethod: 'momo' | 'airtel';
  phone: string;
  amount: number;
  status: 'PENDING' | 'SUCCESSFUL' | 'FAILED';
  providerTxId: string | null;
  createdAt: number;
  updatedAt: number;
}

const activePayments = new Map<string, PendingPaymentTx>();
const PAYMENT_TTL_MS = 2 * 60 * 60 * 1000;

function cleanupExpiredPayments() {
  const cutoff = Date.now() - PAYMENT_TTL_MS;
  for (const [key, tx] of activePayments.entries()) {
    if (tx.createdAt < cutoff) activePayments.delete(key);
  }
}

function findActivePayment(ref: string): PendingPaymentTx | undefined {
  cleanupExpiredPayments();
  const direct = activePayments.get(ref);
  if (direct) return direct;
  for (const tx of activePayments.values()) {
    if (tx.providerTxId && tx.providerTxId === ref) return tx;
  }
  return undefined;
}

async function fetchSupabaseRow(
  table: string,
  column: string,
  value: string,
  select = '*'
): Promise<Record<string, any> | null> {
  if (!SUPABASE_URL || !SUPABASE_SERVER_KEY) return null;
  const url = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(table)}?${encodeURIComponent(
    column
  )}=eq.${encodeURIComponent(value)}&select=${encodeURIComponent(select)}&limit=1`;
  const resp = await fetch(url, {
    headers: {
      apikey: SUPABASE_SERVER_KEY,
      Authorization: `Bearer ${SUPABASE_SERVER_KEY}`,
      Accept: 'application/json'
    }
  });
  if (!resp.ok) return null;
  const rows = (await resp.json()) as any[];
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

async function fetchSupabaseSettingsMap(): Promise<Record<string, string | undefined>> {
  if (!SUPABASE_URL || !SUPABASE_SERVER_KEY) return {};
  const url = `${SUPABASE_URL}/rest/v1/business_settings?select=key,value`;
  const resp = await fetch(url, {
    headers: {
      apikey: SUPABASE_SERVER_KEY,
      Authorization: `Bearer ${SUPABASE_SERVER_KEY}`,
      Accept: 'application/json'
    }
  });
  if (!resp.ok) return {};
  const rows = (await resp.json()) as Array<{ key?: string; value?: string }>;
  const map: Record<string, string | undefined> = {};
  if (Array.isArray(rows)) {
    for (const row of rows) {
      if (row?.key && row.value !== undefined && row.value !== null) {
        map[row.key] = String(row.value);
      }
    }
  }
  return map;
}

function extractGeocodingFields(result: any, lat: number, lng: number) {
  const formattedAddress = String(result?.formattedAddress || '');
  const components: Array<{ longText?: string; shortText?: string; types?: string[] }> =
    Array.isArray(result?.addressComponents) ? result.addressComponents : [];

  const findComp = (...targetTypes: string[]) => {
    for (const c of components) {
      const types = Array.isArray(c.types) ? c.types : [];
      if (targetTypes.some((t) => types.includes(t))) {
        return String(c.longText || c.shortText || '').trim();
      }
    }
    return '';
  };

  const streetNum = findComp('street_number');
  const route = findComp('route');
  const premise = findComp('premise', 'point_of_interest', 'establishment');
  const neighborhood = findComp('neighborhood', 'sublocality_level_2', 'sublocality_level_1', 'sublocality');
  const admin3 = findComp('administrative_area_level_3');
  const admin2 = findComp('administrative_area_level_2');
  const locality = findComp('locality');
  const admin1 = findComp('administrative_area_level_1');

  const street = [streetNum, route].filter(Boolean).join(' ') || premise || formattedAddress.split(',')[0]?.trim() || '';
  const landmark = neighborhood || premise || locality || admin3 || '';
  const rawDistrictCandidate = [admin2, locality, formattedAddress].join(' ');
  const kigaliMatch = rawDistrictCandidate.match(/\b(Nyarugenge|Gasabo|Kicukiro)\b/i);

  const coordCheck = isCoordinateInKigali(lat, lng, {
    district: admin2 || (kigaliMatch ? kigaliMatch[1] : ''),
    province: admin1,
    city: locality || admin1,
    formattedAddress
  });

  if (!coordCheck.inside) {
    const outsideMatch = [admin2, admin1, locality, formattedAddress]
      .join(' ')
      .match(/\b(Musanze|Rubavu|Huye|Rusizi)\b/i);
    return {
      isInKigali: false,
      outsideReason:
        coordCheck.reason ||
        'Sorry, we deliver only in Kigali with automatic price. For outside Kigali, contact us on WhatsApp.',
      street,
      landmark,
      city: locality || admin2 || 'Outside Kigali',
      district: 'Outside Kigali',
      sector: outsideMatch ? outsideMatch[1] : 'Other',
      province: admin1 || '',
      formattedAddress,
      latitude: lat,
      longitude: lng,
      mapsLink: buildGoogleMapsPinLink(lat, lng)
    };
  }

  const nearest = inferNearestKigaliDistrictAndSector(lat, lng);
  const resolvedDistrict = (kigaliMatch
    ? kigaliMatch[1].charAt(0).toUpperCase() + kigaliMatch[1].slice(1).toLowerCase()
    : nearest.district) as 'Nyarugenge' | 'Gasabo' | 'Kicukiro';

  const validSectors = DEFAULT_CHECKOUT_LOCATIONS[resolvedDistrict] || [];
  const candidateTexts = [admin3, neighborhood, locality, formattedAddress].map((x) => x.toLowerCase());
  const matchedSector = validSectors.find((sec) =>
    candidateTexts.some((txt) => txt.includes(sec.toLowerCase()))
  );

  return {
    isInKigali: true,
    street: street || `${resolvedDistrict} Street`,
    landmark: landmark || matchedSector || nearest.sector,
    city: 'Kigali',
    district: resolvedDistrict,
    sector: matchedSector || nearest.sector,
    province: admin1 || 'Kigali City',
    formattedAddress,
    latitude: lat,
    longitude: lng,
    mapsLink: buildGoogleMapsPinLink(lat, lng)
  };
}

// ==========================================
// STATELESS API PROXY ROUTES
// ==========================================

const apiRouter = express.Router();

apiRouter.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true, backend: 'supabase', projectId: SUPABASE_PROJECT_ID });
});

apiRouter.post('/maps/reverse-geocode', async (req: Request, res: Response) => {
  const lat = Number(req.body?.lat);
  const lng = Number(req.body?.lng);

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: 'Valid latitude and longitude are required', fallbackToManual: true });
  }

  const mapsKey = (process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const baseBoundaryCheck = isCoordinateInKigali(lat, lng);
  const nearestFallback = inferNearestKigaliDistrictAndSector(lat, lng);

  if (!mapsKey) {
    return res.json({
      geocoderUsed: false,
      isInKigali: baseBoundaryCheck.inside,
      outsideReason: baseBoundaryCheck.inside ? undefined : baseBoundaryCheck.reason,
      street: baseBoundaryCheck.inside ? `${nearestFallback.sector} Road` : 'Outside Kigali',
      landmark: baseBoundaryCheck.inside ? nearestFallback.sector : 'Outside Kigali',
      city: baseBoundaryCheck.inside ? 'Kigali' : 'Outside Kigali',
      district: baseBoundaryCheck.inside ? nearestFallback.district : 'Outside Kigali',
      sector: baseBoundaryCheck.inside ? nearestFallback.sector : 'Other',
      formattedAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      latitude: lat,
      longitude: lng,
      mapsLink: buildGoogleMapsPinLink(lat, lng),
      fallbackToManual: true
    });
  }

  try {
    const endpoint = `https://geocode.googleapis.com/v4/geocode/location/${encodeURIComponent(
      `${lat},${lng}`
    )}?languageCode=en&regionCode=RW`;
    const gRes = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': mapsKey,
        'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1'
      }
    });

    if (gRes.status === 429 || gRes.status === 403 || gRes.status === 400) {
      const errBody = await gRes.text().catch(() => '');
      return res.json({
        geocoderUsed: false,
        apiError: true,
        statusCode: gRes.status,
        error: `Google Geocoding API returned ${gRes.status}: ${errBody.slice(0, 120)}`,
        isInKigali: baseBoundaryCheck.inside,
        outsideReason: baseBoundaryCheck.inside ? undefined : baseBoundaryCheck.reason,
        street: '',
        landmark: baseBoundaryCheck.inside ? nearestFallback.sector : '',
        city: baseBoundaryCheck.inside ? 'Kigali' : 'Outside Kigali',
        district: baseBoundaryCheck.inside ? nearestFallback.district : 'Outside Kigali',
        sector: baseBoundaryCheck.inside ? nearestFallback.sector : 'Other',
        latitude: lat,
        longitude: lng,
        mapsLink: buildGoogleMapsPinLink(lat, lng),
        fallbackToManual: true
      });
    }

    const gData = (await gRes.json()) as any;
    const firstResult = Array.isArray(gData?.results) ? gData.results[0] : null;
    if (!firstResult) {
      return res.json({
        geocoderUsed: true,
        isInKigali: baseBoundaryCheck.inside,
        outsideReason: baseBoundaryCheck.inside ? undefined : baseBoundaryCheck.reason,
        street: '',
        landmark: baseBoundaryCheck.inside ? nearestFallback.sector : '',
        city: baseBoundaryCheck.inside ? 'Kigali' : 'Outside Kigali',
        district: baseBoundaryCheck.inside ? nearestFallback.district : 'Outside Kigali',
        sector: baseBoundaryCheck.inside ? nearestFallback.sector : 'Other',
        latitude: lat,
        longitude: lng,
        mapsLink: buildGoogleMapsPinLink(lat, lng),
        fallbackToManual: true
      });
    }

    const parsed = extractGeocodingFields(firstResult, lat, lng);
    return res.json({
      geocoderUsed: true,
      ...parsed
    });
  } catch (err: any) {
    return res.json({
      geocoderUsed: false,
      apiError: true,
      error: err?.message || 'Reverse geocoding failed',
      isInKigali: baseBoundaryCheck.inside,
      outsideReason: baseBoundaryCheck.inside ? undefined : baseBoundaryCheck.reason,
      street: '',
      landmark: baseBoundaryCheck.inside ? nearestFallback.sector : '',
      city: baseBoundaryCheck.inside ? 'Kigali' : 'Outside Kigali',
      district: baseBoundaryCheck.inside ? nearestFallback.district : 'Outside Kigali',
      sector: baseBoundaryCheck.inside ? nearestFallback.sector : 'Other',
      latitude: lat,
      longitude: lng,
      mapsLink: buildGoogleMapsPinLink(lat, lng),
      fallbackToManual: true
    });
  }
});

apiRouter.post('/maps/geocode', async (req: Request, res: Response) => {
  const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
  if (!address) {
    return res.status(400).json({ error: 'Address text is required' });
  }

  const mapsKey = (process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  if (!mapsKey) {
    return res.status(503).json({
      error: 'Google Maps geocoding key is not configured on the server',
      fallbackToManual: true
    });
  }

  try {
    const endpoint = `https://geocode.googleapis.com/v4/geocode/address/${encodeURIComponent(
      address
    )}?languageCode=en&regionCode=RW`;
    const gRes = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': mapsKey,
        'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1'
      }
    });

    if (gRes.status === 429 || gRes.status === 403 || gRes.status === 400) {
      return res.status(gRes.status).json({ error: `Geocoding API error (${gRes.status})`, fallbackToManual: true });
    }

    const gData = (await gRes.json()) as any;
    const firstResult = Array.isArray(gData?.results) ? gData.results[0] : null;
    if (!firstResult?.location) {
      return res.status(404).json({ error: 'Address not found on map', fallbackToManual: true });
    }

    const lat = Number(firstResult.location.latitude);
    const lng = Number(firstResult.location.longitude);
    const parsed = extractGeocodingFields(firstResult, lat, lng);
    return res.json({ geocoderUsed: true, ...parsed });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Forward geocoding failed', fallbackToManual: true });
  }
});

apiRouter.get('/payments/momo/capabilities', (_req: Request, res: Response) => {
  const gw = detectGatewayConfig();
  res.json({
    gatewayConfigured: gw.configured,
    provider: gw.provider,
    supportedMethods: ['momo', 'airtel']
  });
});

apiRouter.post('/payments/momo/initiate', async (req: Request, res: Response) => {
  if (req.body && ('pin' in req.body || 'momo_pin' in req.body || 'momoPin' in req.body)) {
    return res.status(400).json({
      error: 'Security violation: Mobile Money PIN must never be submitted or stored.'
    });
  }

  const { payment_method, phone, items, district, sector, latitude, longitude, discount_amount } = req.body || {};
  const method: 'momo' | 'airtel' = payment_method === 'airtel' ? 'airtel' : 'momo';
  const phoneCheck = validateRwandanMobile(String(phone || ''));
  if (!phoneCheck.valid) {
    return res.status(400).json({ error: phoneCheck.error || 'Valid Rwandan mobile number required.' });
  }

  const gw = detectGatewayConfig();
  if (!gw.configured || !gw.provider) {
    return res.status(503).json({
      gatewayConfigured: false,
      error:
        'Live automatic Mobile Money payment prompts require configured merchant API credentials on the server. Please use "Or pay manually" below (0784712373) and enter your Transaction ID, or select Cash on Delivery.'
    });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart items are required to initiate payment.' });
  }

  try {
    // Load authoritative product pricing & delivery settings directly from Supabase
    const settingsMap = await fetchSupabaseSettingsMap();
    const config = getCheckoutDeliveryConfig(settingsMap);

    let subtotal = 0;
    const resolvedItems: Array<{ product: any; quantity: number }> = [];
    for (const item of items) {
      const prodId = String(item?.product_id || '').trim();
      if (!prodId) return res.status(400).json({ error: 'Invalid product ID in cart.' });
      const prod = await fetchSupabaseRow(
        'products',
        'id',
        prodId,
        'id,name,selling_price,category_id,category_name'
      );
      if (!prod) {
        return res.status(400).json({ error: 'Selected product is unavailable.' });
      }
      const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
      subtotal += Math.round(Number(prod.selling_price) || 0) * qty;
      resolvedItems.push({ product: prod, quantity: qty });
    }

    const delivery = calculateCartDelivery({
      items: resolvedItems,
      district: String(district || ''),
      sector: String(sector || ''),
      latitude: typeof latitude === 'number' ? latitude : null,
      longitude: typeof longitude === 'number' ? longitude : null,
      config
    });

    if (delivery.isOutsideKigali) {
      return res.status(400).json({
        error: 'Automatic payment is not available outside Kigali. Please use WhatsApp quotation.'
      });
    }

    const discount = Math.max(0, Math.round(Number(discount_amount) || 0));
    const amountRwf = Math.max(100, subtotal - discount + delivery.totalDeliveryFee);
    const reference = `ATL-PAY-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    let providerTxId: string | null = null;
    if (gw.provider === 'paypack') {
      const authRes = await fetch('https://payments.paypack.rw/api/auth/agents/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: process.env.PAYPACK_CLIENT_ID,
          client_secret: process.env.PAYPACK_CLIENT_SECRET
        })
      });
      const authJson = (await authRes.json()) as any;
      if (!authRes.ok || !authJson?.access) {
        throw new Error(authJson?.message || 'Paypack authentication failed');
      }
      const cashinRes = await fetch('https://payments.paypack.rw/api/transactions/cashin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authJson.access}`,
          'X-Webhook-Mode': process.env.NODE_ENV === 'production' ? 'production' : 'development'
        },
        body: JSON.stringify({
          amount: amountRwf,
          number: phoneCheck.local
        })
      });
      const cashinJson = (await cashinRes.json()) as any;
      if (!cashinRes.ok || !cashinJson?.ref) {
        throw new Error(cashinJson?.message || 'Failed to push Mobile Money prompt via Paypack');
      }
      providerTxId = String(cashinJson.ref);
    } else if (gw.provider === 'flutterwave') {
      const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const flwRes = await fetch('https://api.flutterwave.com/v3/charges?type=mobile_money_rwanda', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`
        },
        body: JSON.stringify({
          tx_ref: reference,
          amount: amountRwf,
          currency: 'RWF',
          network: method === 'airtel' ? 'AIRTEL' : 'MTN',
          email: 'atlasstoreltd@gmail.com',
          phone_number: phoneCheck.local,
          fullname: 'Atlas Store Customer',
          redirect_url: `${appUrl}/checkout`
        })
      });
      const flwJson = (await flwRes.json()) as any;
      if (!flwRes.ok || flwJson?.status !== 'success') {
        throw new Error(flwJson?.message || 'Flutterwave Rwanda Mobile Money request failed');
      }
      providerTxId = String(flwJson?.data?.id || reference);
    } else {
      throw new Error(`Gateway provider "${gw.provider}" is not active.`);
    }

    const now = Date.now();
    activePayments.set(reference, {
      reference,
      provider: gw.provider,
      paymentMethod: method,
      phone: phoneCheck.local,
      amount: amountRwf,
      status: 'PENDING',
      providerTxId,
      createdAt: now,
      updatedAt: now
    });

    return res.status(201).json({
      success: true,
      gatewayConfigured: true,
      provider: gw.provider,
      reference,
      provider_tx_id: providerTxId,
      amount: amountRwf,
      phone: phoneCheck.local,
      status: 'PENDING'
    });
  } catch (err: any) {
    return res.status(502).json({
      gatewayConfigured: true,
      error: err?.message || 'Could not initiate Mobile Money payment prompt'
    });
  }
});

apiRouter.get('/payments/momo/status/:reference', async (req: Request, res: Response) => {
  const reference = String(req.params.reference || '');
  const tx = findActivePayment(reference);
  if (!tx) {
    return res.status(404).json({ error: 'Payment reference not found' });
  }

  if (tx.status === 'SUCCESSFUL' || tx.status === 'FAILED') {
    return res.json({
      reference: tx.reference,
      status: tx.status,
      amount: tx.amount,
      provider: tx.provider
    });
  }

  try {
    if (tx.provider === 'paypack' && process.env.PAYPACK_CLIENT_ID && process.env.PAYPACK_CLIENT_SECRET && tx.providerTxId) {
      const authRes = await fetch('https://payments.paypack.rw/api/auth/agents/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: process.env.PAYPACK_CLIENT_ID,
          client_secret: process.env.PAYPACK_CLIENT_SECRET
        })
      });
      const authJson = (await authRes.json()) as any;
      if (authRes.ok && authJson?.access) {
        const findRes = await fetch(
          `https://payments.paypack.rw/api/transactions/find/${encodeURIComponent(tx.providerTxId)}`,
          { headers: { Authorization: `Bearer ${authJson.access}` } }
        );
        const findJson = (await findRes.json()) as any;
        const pStatus = String(findJson?.status || '').toLowerCase();
        if (pStatus === 'successful' || pStatus === 'success') {
          tx.status = 'SUCCESSFUL';
          tx.updatedAt = Date.now();
        } else if (pStatus === 'failed' || pStatus === 'rejected') {
          tx.status = 'FAILED';
          tx.updatedAt = Date.now();
        }
      }
    } else if (tx.provider === 'flutterwave' && process.env.FLW_SECRET_KEY) {
      const vRes = await fetch(
        `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(tx.reference)}`,
        { headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` } }
      );
      const vJson = (await vRes.json()) as any;
      const fStatus = String(vJson?.data?.status || '').toLowerCase();
      if (fStatus === 'successful' && Number(vJson?.data?.amount) >= tx.amount && vJson?.data?.currency === 'RWF') {
        tx.status = 'SUCCESSFUL';
        tx.updatedAt = Date.now();
      } else if (fStatus === 'failed' || fStatus === 'cancelled') {
        tx.status = 'FAILED';
        tx.updatedAt = Date.now();
      }
    }
  } catch {
    // Keep PENDING on transient provider network failure
  }

  return res.json({
    reference: tx.reference,
    status: tx.status,
    amount: tx.amount,
    provider: tx.provider
  });
});

apiRouter.post('/payments/momo/webhook', (req: Request, res: Response) => {
  const flwHash = String(req.headers['verif-hash'] || '');
  const expectedFlw = (process.env.FLW_WEBHOOK_HASH || '').trim();
  const paypackSig = String(req.headers['x-paypack-signature'] || '');
  const expectedPaypackSecret = (process.env.PAYPACK_WEBHOOK_SECRET || '').trim();

  let verified = false;
  if (expectedFlw && flwHash && safeEqualText(flwHash, expectedFlw)) {
    verified = true;
  } else if (expectedPaypackSecret && paypackSig) {
    const computed = crypto
      .createHmac('sha256', expectedPaypackSecret)
      .update(JSON.stringify(req.body || {}))
      .digest('base64');
    if (safeEqualText(paypackSig, computed)) {
      verified = true;
    }
  }

  if (!verified) {
    return res.status(401).json({ error: 'Invalid Mobile Money webhook signature' });
  }

  const ref = String(req.body?.data?.tx_ref || req.body?.data?.ref || req.body?.ref || '');
  const rawState = String(req.body?.data?.status || req.body?.status || '').toLowerCase();
  if (!ref) return res.status(400).json({ error: 'Missing transaction reference' });

  const tx = findActivePayment(ref);
  if (!tx) return res.status(404).json({ error: 'Transaction not found' });

  if (rawState === 'successful' || rawState === 'success') {
    tx.status = 'SUCCESSFUL';
    tx.updatedAt = Date.now();
  } else if (rawState === 'failed' || rawState === 'cancelled' || rawState === 'rejected') {
    tx.status = 'FAILED';
    tx.updatedAt = Date.now();
  }

  return res.json({ received: true, status: tx.status });
});

app.use('/api', apiRouter);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    const distIndex = path.resolve(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndex)) {
        return res.sendFile(distIndex);
      }
      return res.sendFile(path.resolve(__dirname, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atlas Store Server running on http://0.0.0.0:${PORT} (Supabase backend: ${SUPABASE_PROJECT_ID})`);
  });
}

startServer();
