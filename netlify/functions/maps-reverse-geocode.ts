import {
  buildGoogleMapsPinLink,
  inferNearestKigaliDistrictAndSector,
  isCoordinateInKigali
} from '../../src/data/rwandaLocations.ts';
import {
  extractGeocodingFields,
  jsonResponse,
  parseJsonBody,
  type NetlifyEvent,
  type NetlifyResponse
} from '../lib/common.ts';

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const body = parseJsonBody(event);
  if (!body) {
    return jsonResponse(400, { error: 'Invalid JSON body', fallbackToManual: true });
  }

  const lat = Number(body.lat);
  const lng = Number(body.lng);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return jsonResponse(400, {
      error: 'Valid latitude and longitude are required',
      fallbackToManual: true
    });
  }

  const mapsKey = (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();
  const baseBoundaryCheck = isCoordinateInKigali(lat, lng);
  const nearestFallback = inferNearestKigaliDistrictAndSector(lat, lng);

  if (!mapsKey) {
    return jsonResponse(200, {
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
      return jsonResponse(200, {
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
      return jsonResponse(200, {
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
    return jsonResponse(200, {
      geocoderUsed: true,
      ...parsed
    });
  } catch (err: any) {
    return jsonResponse(200, {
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
};
