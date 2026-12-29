import crypto from 'node:crypto';
import {
  buildGoogleMapsPinLink,
  DEFAULT_CHECKOUT_LOCATIONS,
  inferNearestKigaliDistrictAndSector,
  isCoordinateInKigali
} from '../../src/data/rwandaLocations.ts';

export interface NetlifyEvent {
  httpMethod: string;
  path?: string;
  rawUrl?: string;
  rawQuery?: string;
  headers: Record<string, string | undefined>;
  queryStringParameters?: Record<string, string | undefined> | null;
  body?: string | null;
  isBase64Encoded?: boolean;
}

export interface NetlifyResponse {
  statusCode: number;
  headers?: Record<string, string>;
  body: string;
}

const DEFAULT_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store'
};

export function jsonResponse(
  statusCode: number,
  payload: unknown,
  extraHeaders?: Record<string, string>
): NetlifyResponse {
  return {
    statusCode,
    headers: {
      ...DEFAULT_HEADERS,
      ...(extraHeaders || {})
    },
    body: JSON.stringify(payload)
  };
}

export function getHeader(event: NetlifyEvent, name: string): string {
  const target = name.toLowerCase();
  const headers = event.headers || {};
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target && typeof v === 'string') {
      return v;
    }
  }
  return '';
}

function parseOrigin(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function getAllowedCorsOrigin(event: NetlifyEvent): string | null {
  const requestOrigin = parseOrigin(getHeader(event, 'origin'));
  if (!requestOrigin) return null;

  const allowed = new Set<string>();
  const rawList = [process.env.APP_URL || '', process.env.ALLOWED_ORIGINS || ''].join(',');
  for (const item of rawList.split(',')) {
    const normalized = parseOrigin(item);
    if (normalized) allowed.add(normalized);
  }

  // Also allow same-host origin checks behind reverse proxies
  const host = (getHeader(event, 'x-forwarded-host') || getHeader(event, 'host')).split(',')[0].trim();
  const proto = (getHeader(event, 'x-forwarded-proto') || 'https').split(',')[0].trim();
  if (host) {
    const selfOrigin = parseOrigin(`${proto}://${host}`);
    if (selfOrigin) allowed.add(selfOrigin);
  }

  return allowed.has(requestOrigin) ? requestOrigin : null;
}

export function buildCorsHeaders(event: NetlifyEvent): Record<string, string> {
  const allowedOrigin = getAllowedCorsOrigin(event);
  if (!allowedOrigin) return {};
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    Vary: 'Origin',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  };
}

export function preflightResponse(event: NetlifyEvent): NetlifyResponse {
  return {
    statusCode: 204,
    headers: {
      'Cache-Control': 'no-store',
      ...buildCorsHeaders(event)
    },
    body: ''
  };
}

export function parseJsonBody<T = Record<string, any>>(event: NetlifyEvent): T | null {
  if (!event.body) return {} as T;
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body;
    if (!raw.trim()) return {} as T;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as T;
  } catch {
    return null;
  }
}

export function safeEqualText(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function extractGeocodingFields(result: any, lat: number, lng: number) {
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
  const neighborhood = findComp(
    'neighborhood',
    'sublocality_level_2',
    'sublocality_level_1',
    'sublocality'
  );
  const admin3 = findComp('administrative_area_level_3');
  const admin2 = findComp('administrative_area_level_2');
  const locality = findComp('locality');
  const admin1 = findComp('administrative_area_level_1');

  const street =
    [streetNum, route].filter(Boolean).join(' ') ||
    premise ||
    formattedAddress.split(',')[0]?.trim() ||
    '';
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
  const resolvedDistrict = (
    kigaliMatch
      ? kigaliMatch[1].charAt(0).toUpperCase() + kigaliMatch[1].slice(1).toLowerCase()
      : nearest.district
  ) as 'Nyarugenge' | 'Gasabo' | 'Kicukiro';

  const validSectors = DEFAULT_CHECKOUT_LOCATIONS[resolvedDistrict] || [];
  const candidateTexts = [admin3, neighborhood, locality, formattedAddress].map((x) =>
    x.toLowerCase()
  );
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
