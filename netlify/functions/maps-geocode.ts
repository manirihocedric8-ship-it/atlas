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

  const address = typeof body.address === 'string' ? body.address.trim() : '';
  if (!address) {
    return jsonResponse(400, { error: 'Address text is required' });
  }

  const mapsKey = (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();
  if (!mapsKey) {
    return jsonResponse(503, {
      error: 'Google Maps geocoding key is not configured on Netlify',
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
      return jsonResponse(gRes.status, {
        error: `Geocoding API error (${gRes.status})`,
        fallbackToManual: true
      });
    }

    const gData = (await gRes.json()) as any;
    const firstResult = Array.isArray(gData?.results) ? gData.results[0] : null;
    if (!firstResult?.location) {
      return jsonResponse(404, {
        error: 'Address not found on map',
        fallbackToManual: true
      });
    }

    const lat = Number(firstResult.location.latitude);
    const lng = Number(firstResult.location.longitude);
    const parsed = extractGeocodingFields(firstResult, lat, lng);
    return jsonResponse(200, { geocoderUsed: true, ...parsed });
  } catch (err: any) {
    return jsonResponse(500, {
      error: err?.message || 'Forward geocoding failed',
      fallbackToManual: true
    });
  }
};
