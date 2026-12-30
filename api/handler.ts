import { handler as healthHandler } from '../netlify/functions/health.ts';
import { handler as adminAuthStatusHandler } from '../netlify/functions/admin-auth-status.ts';
import { handler as adminSetupHandler } from '../netlify/functions/admin-setup.ts';
import { handler as adminLoginHandler } from '../netlify/functions/admin-login.ts';
import { handler as adminSessionHandler } from '../netlify/functions/admin-session.ts';
import { handler as adminLogoutHandler } from '../netlify/functions/admin-logout.ts';
import { handler as adminSettingsHandler } from '../netlify/functions/admin-settings.ts';
import { handler as adminWhatsAppStatusHandler } from '../netlify/functions/admin-whatsapp-status.ts';
import { handler as adminWhatsAppRetryHandler } from '../netlify/functions/admin-whatsapp-retry.ts';
import { handler as whatsappOrderNotifyHandler } from '../netlify/functions/whatsapp-order-notify.ts';
import { handler as mapsReverseGeocodeHandler } from '../netlify/functions/maps-reverse-geocode.ts';
import { handler as mapsGeocodeHandler } from '../netlify/functions/maps-geocode.ts';
import { handler as momoCapabilitiesHandler } from '../netlify/functions/momo-capabilities.ts';
import { handler as momoInitiateHandler } from '../netlify/functions/momo-initiate.ts';
import { handler as momoStatusHandler } from '../netlify/functions/momo-status.ts';
import { handler as momoWebhookHandler } from '../netlify/functions/momo-webhook.ts';
import {
  buildCorsHeaders,
  preflightResponse,
  type NetlifyEvent,
  type NetlifyResponse
} from '../netlify/lib/common.ts';

type RouteHandler = (event: NetlifyEvent) => Promise<NetlifyResponse>;

const ROUTE_MAP: Record<string, RouteHandler> = {
  '/api/health': healthHandler,
  '/api/admin/auth-status': adminAuthStatusHandler,
  '/api/admin/setup': adminSetupHandler,
  '/api/admin/login': adminLoginHandler,
  '/api/admin/session': adminSessionHandler,
  '/api/admin/logout': adminLogoutHandler,
  '/api/admin/settings': adminSettingsHandler,
  '/api/admin/whatsapp-status': adminWhatsAppStatusHandler,
  '/api/admin/whatsapp-retry': adminWhatsAppRetryHandler,
  '/api/notifications/whatsapp-order': whatsappOrderNotifyHandler,
  '/api/maps/reverse-geocode': mapsReverseGeocodeHandler,
  '/api/maps/geocode': mapsGeocodeHandler,
  '/api/payments/momo/capabilities': momoCapabilitiesHandler,
  '/api/payments/momo/initiate': momoInitiateHandler,
  '/api/payments/momo/webhook': momoWebhookHandler
};

async function readRequestBody(req: any): Promise<string> {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);
  if (req.method === 'GET' || req.method === 'HEAD' || typeof req.on !== 'function' || req.readableEnded) {
    return '';
  }

  const chunks: Buffer[] = [];
  await new Promise<void>((resolve, reject) => {
    req.on('data', (chunk: Buffer | string) => chunks.push(Buffer.from(chunk)));
    req.on('end', () => resolve());
    req.on('error', reject);
  });
  return chunks.length > 0 ? Buffer.concat(chunks).toString('utf8') : '';
}

export default async function handler(req: any, res: any) {
  const rawUrl = String(req.url || '/api/');
  const qIndex = rawUrl.indexOf('?');
  const queryStringParameters: Record<string, string> = {};

  if (qIndex !== -1) {
    const sp = new URLSearchParams(rawUrl.slice(qIndex + 1));
    sp.forEach((v, k) => {
      queryStringParameters[k] = v;
    });
  }

  let pathname = qIndex === -1 ? rawUrl : rawUrl.slice(0, qIndex);
  const rewrittenPath = queryStringParameters.__path;
  if (rewrittenPath !== undefined) {
    delete queryStringParameters.__path;
    pathname = `/api/${String(rewrittenPath).replace(/^\/+/, '')}`;
  }
  if (pathname.length > 1) {
    pathname = pathname.replace(/\/+$/, '');
  }

  const headers: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(req.headers || {})) {
    headers[k] = Array.isArray(v) ? v.join(', ') : (v as string | undefined);
  }
  if (!headers['x-forwarded-for'] && req.socket?.remoteAddress) {
    headers['x-forwarded-for'] = req.socket.remoteAddress;
  }

  const baseEvent: NetlifyEvent = {
    httpMethod: req.method || 'GET',
    path: pathname,
    rawUrl,
    headers,
    queryStringParameters,
    body: '',
    isBase64Encoded: false
  };

  if (baseEvent.httpMethod === 'OPTIONS') {
    const preflight = preflightResponse(baseEvent);
    res.statusCode = preflight.statusCode;
    if (preflight.headers) {
      for (const [k, v] of Object.entries(preflight.headers)) {
        res.setHeader(k, v);
      }
    }
    res.end('');
    return;
  }

  const corsHeaders = buildCorsHeaders(baseEvent);

  let target = ROUTE_MAP[pathname];
  if (!target && pathname.startsWith('/api/payments/momo/status/')) {
    target = momoStatusHandler;
    queryStringParameters.reference = decodeURIComponent(
      pathname.slice('/api/payments/momo/status/'.length)
    );
  }

  if (!target) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    for (const [k, v] of Object.entries(corsHeaders)) res.setHeader(k, v);
    res.end(JSON.stringify({ error: 'API endpoint not found' }));
    return;
  }

  try {
    const body = await readRequestBody(req);
    const result = await target({
      ...baseEvent,
      body
    });

    res.statusCode = result.statusCode || 200;
    const mergedHeaders = { ...corsHeaders, ...(result.headers || {}) };
    for (const [k, v] of Object.entries(mergedHeaders)) {
      if (v !== undefined) {
        res.setHeader(k, v);
      }
    }
    res.end(result.body || '');
  } catch (err: any) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    for (const [k, v] of Object.entries(corsHeaders)) res.setHeader(k, v);
    res.end(JSON.stringify({ error: err?.message || 'Function execution error' }));
  }
}
