import { readBearerToken, verifyAdminToken } from '../lib/adminAuth.ts';
import {
  buildCorsHeaders,
  jsonResponse,
  parseJsonBody,
  preflightResponse,
  type NetlifyEvent,
  type NetlifyResponse
} from '../lib/common.ts';
import { getSupabaseServiceKey, getSupabaseUrl } from '../lib/supabaseServer.ts';

const VALID_KEY_RE = /^[a-zA-Z0-9_.-]{1,80}$/;
const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_SETTINGS_KEYS = 250;
const MAX_TEXT_LENGTH = 20_000;
const MAX_IMAGE_DATA_URL_LENGTH = 2_000_000;
const SAFE_RASTER_DATA_URL_RE = /^data:image\/(png|jpe?g|webp|gif);base64,/i;

function isUnsafeValue(val: string): boolean {
  const trimmed = val.trim();
  if (/^javascript:/i.test(trimmed)) return true;
  if (/^vbscript:/i.test(trimmed)) return true;
  if (/^data:/i.test(trimmed) && !SAFE_RASTER_DATA_URL_RE.test(trimmed)) return true;
  return false;
}

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod === 'OPTIONS') return preflightResponse(event);
  const cors = buildCorsHeaders(event);

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { success: false, error: 'Method not allowed.' }, cors);
  }

  const token = readBearerToken(event);
  const session = token ? verifyAdminToken(token) : null;
  if (!session) {
    return jsonResponse(
      401,
      { success: false, error: 'Admin session expired or unauthorized. Please sign in again.' },
      cors
    );
  }

  const urlBase = getSupabaseUrl();
  const serviceKey = getSupabaseServiceKey();
  if (!urlBase || !serviceKey) {
    return jsonResponse(
      503,
      {
        success: false,
        error:
          'Server database key (SUPABASE_SERVICE_ROLE_KEY) is not configured yet. Add it in your host environment variables (Vercel, Netlify, or AI Studio Settings -> Secrets) to save settings.'
      },
      cors
    );
  }

  const body = parseJsonBody(event);
  if (!body) {
    return jsonResponse(400, { success: false, error: 'Invalid JSON body.' }, cors);
  }

  let rawEntries: Array<[string, unknown]> = [];
  if (Array.isArray(body.rows)) {
    rawEntries = body.rows
      .filter((r: any) => r && typeof r.key === 'string')
      .map((r: any) => [String(r.key), r.value]);
  } else if (body.settings && typeof body.settings === 'object' && !Array.isArray(body.settings)) {
    rawEntries = Object.entries(body.settings);
  } else {
    return jsonResponse(400, { success: false, error: 'Missing settings payload.' }, cors);
  }

  if (rawEntries.length === 0) {
    return jsonResponse(200, { success: true, saved: 0 }, cors);
  }

  if (rawEntries.length > MAX_SETTINGS_KEYS) {
    return jsonResponse(400, { success: false, error: 'Too many settings keys in one request.' }, cors);
  }

  const rows: Array<{ key: string; value: string }> = [];
  for (const [key, rawValue] of rawEntries) {
    if (BLOCKED_KEYS.has(key) || !VALID_KEY_RE.test(key)) {
      return jsonResponse(400, { success: false, error: `Invalid setting key: ${key}` }, cors);
    }
    const strVal = rawValue === null || rawValue === undefined ? '' : String(rawValue);
    if (isUnsafeValue(strVal)) {
      return jsonResponse(400, { success: false, error: `Unsupported value format for "${key}".` }, cors);
    }
    const maxLen = SAFE_RASTER_DATA_URL_RE.test(strVal.trim())
      ? MAX_IMAGE_DATA_URL_LENGTH
      : MAX_TEXT_LENGTH;
    if (strVal.length > maxLen) {
      return jsonResponse(400, { success: false, error: `Value for "${key}" is too large.` }, cors);
    }
    rows.push({ key, value: strVal });
  }

  try {
    const resp = await fetch(`${urlBase}/rest/v1/business_settings?on_conflict=key`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify(rows)
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      let message = 'Could not save settings to Supabase.';
      try {
        const parsed = JSON.parse(errText);
        if (parsed?.message) message = String(parsed.message);
      } catch {
        // Keep generic message
      }
      return jsonResponse(resp.status >= 400 && resp.status < 600 ? resp.status : 500, {
        success: false,
        error: message
      }, cors);
    }

    return jsonResponse(200, { success: true, saved: rows.length }, cors);
  } catch (err: any) {
    return jsonResponse(502, {
      success: false,
      error: err?.message || 'Failed to reach Supabase to save settings.'
    }, cors);
  }
};
