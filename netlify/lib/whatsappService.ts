import crypto from 'node:crypto';
import {
  fetchSupabaseSettingsMap,
  getSupabaseServiceKey,
  getSupabaseUrl
} from './supabaseServer.ts';

export type WhatsAppRecipientType = 'admin' | 'customer';
export type WhatsAppDeliveryStatus = 'pending' | 'sent' | 'failed' | 'skipped';

export interface WhatsAppConfig {
  accessToken: string;
  phoneNumberId: string;
  adminPhoneEnv: string;
  apiVersion: string;
  adminTemplateName: string;
  customerTemplateName: string;
  templateLang: string;
  configured: boolean;
}

export interface WhatsAppNotificationRecord {
  id: string;
  order_id: string;
  order_number: string;
  recipient_type: WhatsAppRecipientType;
  recipient_phone: string;
  provider: string;
  status: WhatsAppDeliveryStatus;
  message_id: string | null;
  error_message: string | null;
  attempts: number;
  payload_preview: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderRecordForWhatsApp {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  district?: string | null;
  sector?: string | null;
  payment_method?: string | null;
  total_amount: number;
  created_at?: string | null;
  notes?: string | null;
}

export interface OrderItemForWhatsApp {
  product_name: string;
  quantity: number;
  unit_price?: number;
  total_price?: number;
}

export interface RecipientSendResult {
  recipient_type: WhatsAppRecipientType;
  recipient_phone: string;
  status: WhatsAppDeliveryStatus | 'duplicate_skipped' | 'not_configured';
  message_id?: string | null;
  error?: string | null;
  attempts?: number;
  deduplicated?: boolean;
}

export interface ProcessOrderWhatsAppResult {
  success: boolean;
  configured: boolean;
  tableAvailable: boolean;
  order_id: string;
  order_number?: string;
  statusCode: number;
  error?: string;
  results: {
    admin?: RecipientSendResult;
    customer?: RecipientSendResult;
  };
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{4,100}$/;
const VALID_API_VERSION_RE = /^v\d{1,2}\.\d{1,2}$/;
const VALID_TEMPLATE_NAME_RE = /^[a-z0-9_]{1,512}$/;
const VALID_LANG_RE = /^[a-z]{2}(_[A-Z]{2})?$/;
const STALE_PENDING_MS = 2 * 60 * 1000;
const AUTO_NOTIFY_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const META_REQUEST_TIMEOUT_MS = 10_000;
const NOTIFY_RATE_WINDOW_MS = 60 * 1000;
const NOTIFY_RATE_MAX_REQUESTS = 20;

const notifyRateByIp = new Map<string, { count: number; resetAt: number }>();
// In-memory fallback dedup store when DB table is not migrated yet
const memoryNotifications = new Map<string, WhatsAppNotificationRecord>();

export function isValidOrderIdentifier(value: unknown): value is string {
  return typeof value === 'string' && VALID_ID_RE.test(value.trim());
}

export function isWhatsAppNotifyRateLimited(ip: string): boolean {
  const now = Date.now();
  for (const [k, v] of notifyRateByIp.entries()) {
    if (v.resetAt <= now) notifyRateByIp.delete(k);
  }
  const existing = notifyRateByIp.get(ip);
  if (!existing || existing.resetAt <= now) {
    notifyRateByIp.set(ip, { count: 1, resetAt: now + NOTIFY_RATE_WINDOW_MS });
    return false;
  }
  existing.count += 1;
  return existing.count > NOTIFY_RATE_MAX_REQUESTS;
}

export function getWhatsAppConfig(): WhatsAppConfig {
  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim().replace(/[^0-9]/g, '');
  const adminPhoneEnv = (process.env.WHATSAPP_ADMIN_PHONE || '').trim();
  const rawVersion = (process.env.WHATSAPP_API_VERSION || 'v21.0').trim();
  const apiVersion = VALID_API_VERSION_RE.test(rawVersion) ? rawVersion : 'v21.0';
  const rawAdminTpl = (process.env.WHATSAPP_ADMIN_TEMPLATE_NAME || '').trim();
  const rawCustomerTpl = (process.env.WHATSAPP_CUSTOMER_TEMPLATE_NAME || '').trim();
  const rawLang = (process.env.WHATSAPP_TEMPLATE_LANG || 'en_US').trim();

  return {
    accessToken,
    phoneNumberId,
    adminPhoneEnv,
    apiVersion,
    adminTemplateName: VALID_TEMPLATE_NAME_RE.test(rawAdminTpl) ? rawAdminTpl : '',
    customerTemplateName: VALID_TEMPLATE_NAME_RE.test(rawCustomerTpl) ? rawCustomerTpl : '',
    templateLang: VALID_LANG_RE.test(rawLang) ? rawLang : 'en_US',
    configured: Boolean(accessToken && phoneNumberId)
  };
}

/**
 * Normalizes a phone number into digits-only E.164 format required by Meta WhatsApp Cloud API.
 * Defaults local Rwandan numbers (e.g. 0784712373 or 784712373) to 250XXXXXXXXX.
 */
export function normalizeWhatsAppRecipient(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  let digits = String(rawPhone).replace(/[^0-9]/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('250') && digits.length === 12) {
    return digits;
  }
  if (digits.startsWith('07') && digits.length === 10) {
    return `250${digits.slice(1)}`;
  }
  if (digits.startsWith('7') && digits.length === 9) {
    return `250${digits}`;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
}

function cleanSingleLine(val: unknown, maxLen = 200): string {
  return String(val ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function formatAmountRwf(amount: unknown): string {
  const num = Math.round(Number(amount) || 0);
  return `${num.toLocaleString('en-US')} RWF`;
}

export function formatOrderItemsSummary(items: OrderItemForWhatsApp[], maxLen = 600): string {
  if (!Array.isArray(items) || items.length === 0) {
    return 'See order details in admin dashboard';
  }
  const lines = items.map((item) => {
    const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
    const name = cleanSingleLine(item.product_name, 100) || 'Product';
    return `${qty}x ${name}`;
  });
  const joined = lines.join(', ');
  return joined.length > maxLen ? `${joined.slice(0, maxLen - 3)}...` : joined;
}

function formatDeliveryAddress(order: OrderRecordForWhatsApp): string {
  const parts = [cleanSingleLine(order.delivery_address, 250)];
  const district = cleanSingleLine(order.district, 60);
  const sector = cleanSingleLine(order.sector, 60);
  if (sector && !parts[0].toLowerCase().includes(sector.toLowerCase())) {
    parts.push(sector);
  }
  if (district && !parts[0].toLowerCase().includes(district.toLowerCase())) {
    parts.push(district);
  }
  return parts.filter(Boolean).join(', ') || 'Kigali';
}

function isShopPickupOrder(order: OrderRecordForWhatsApp): boolean {
  const district = String(order.district || '').trim().toLowerCase();
  const address = String(order.delivery_address || '').trim().toLowerCase();
  const notes = String(order.notes || '').toLowerCase();
  return (
    district === 'shop pickup' ||
    address.startsWith('shop pickup') ||
    notes.includes('delivery method: shop pickup')
  );
}

export function formatAdminOrderMessage(
  order: OrderRecordForWhatsApp,
  items: OrderItemForWhatsApp[]
): string {
  const itemLines =
    Array.isArray(items) && items.length > 0
      ? items.map((item) => {
          const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
          const name = cleanSingleLine(item.product_name, 120) || 'Product';
          return `- ${qty}x ${name}`;
        })
      : ['- See order details in admin dashboard'];

  const pickup = isShopPickupOrder(order);
  const paymentLabel = cleanSingleLine(order.payment_method || 'MTN MoMo', 40).toUpperCase();
  const lines = [
    '*LAMBERT WAMAMAYE SHOP — NEW ORDER*',
    '',
    `Order No: ${cleanSingleLine(order.order_number, 60)}`,
    `Customer: ${cleanSingleLine(order.customer_name, 120)}`,
    `Phone: ${cleanSingleLine(order.customer_phone, 40)}`,
    `Delivery Method: ${pickup ? 'Shop Pickup (Free)' : 'Home Delivery'}`,
    `${pickup ? 'Pickup Location' : 'Delivery Address'}: ${formatDeliveryAddress(order)}`,
    `Payment: ${paymentLabel}`,
    '',
    'Products:',
    ...itemLines,
    '',
    `Total Amount: ${formatAmountRwf(order.total_amount)}`,
    '',
    pickup
      ? 'Please verify payment and prepare order for shop pickup in the admin dashboard.'
      : 'Please verify payment and prepare dispatch in the admin dashboard.'
  ];
  return lines.join('\n').slice(0, 4000);
}

export function formatCustomerOrderMessage(
  order: OrderRecordForWhatsApp,
  items: OrderItemForWhatsApp[]
): string {
  const itemLines =
    Array.isArray(items) && items.length > 0
      ? items.map((item) => {
          const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
          const name = cleanSingleLine(item.product_name, 120) || 'Product';
          return `- ${qty}x ${name}`;
        })
      : ['- Your selected items'];

  const pickup = isShopPickupOrder(order);
  const lines = [
    `Hello ${cleanSingleLine(order.customer_name, 80)},`,
    '',
    'Thank you for ordering from *Lambert Wamamaye Shop*! We have received your order.',
    '',
    `Order No: ${cleanSingleLine(order.order_number, 60)}`,
    `Phone: ${cleanSingleLine(order.customer_phone, 40)}`,
    `Delivery Method: ${pickup ? 'Shop Pickup (Free)' : 'Home Delivery'}`,
    'Items:',
    ...itemLines,
    `Total Amount: ${formatAmountRwf(order.total_amount)}`,
    `${pickup ? 'Pickup Location' : 'Delivery Address'}: ${formatDeliveryAddress(order)}`,
    '',
    pickup
      ? 'Our team is confirming your order and will notify you when it is ready for pickup at our shop.'
      : 'Our team is confirming your order and will contact you shortly for delivery.'
  ];
  return lines.join('\n').slice(0, 4000);
}

export function buildMetaCloudPayload(params: {
  to: string;
  recipientType: WhatsAppRecipientType;
  order: OrderRecordForWhatsApp;
  items: OrderItemForWhatsApp[];
  config: WhatsAppConfig;
}): Record<string, unknown> {
  const templateName =
    params.recipientType === 'admin'
      ? params.config.adminTemplateName
      : params.config.customerTemplateName;

  if (templateName) {
    const itemsSummary = formatOrderItemsSummary(params.items, 400);
    const totalStr = formatAmountRwf(params.order.total_amount);
    const addressStr = formatDeliveryAddress(params.order).slice(0, 250);
    const bodyParams =
      params.recipientType === 'admin'
        ? [
            cleanSingleLine(params.order.order_number, 60),
            cleanSingleLine(params.order.customer_name, 100),
            cleanSingleLine(params.order.customer_phone, 40),
            itemsSummary,
            totalStr,
            addressStr
          ]
        : [
            cleanSingleLine(params.order.customer_name, 100),
            cleanSingleLine(params.order.order_number, 60),
            itemsSummary,
            totalStr,
            addressStr
          ];

    return {
      messaging_product: 'whatsapp',
      to: params.to,
      type: 'template',
      template: {
        name: templateName,
        language: { code: params.config.templateLang },
        components: [
          {
            type: 'body',
            parameters: bodyParams.map((text) => ({
              type: 'text',
              text: text || '-'
            }))
          }
        ]
      }
    };
  }

  const textBody =
    params.recipientType === 'admin'
      ? formatAdminOrderMessage(params.order, params.items)
      : formatCustomerOrderMessage(params.order, params.items);

  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: params.to,
    type: 'text',
    text: {
      preview_url: false,
      body: textBody
    }
  };
}

export async function sendMetaWhatsAppMessage(
  config: WhatsAppConfig,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const endpoint = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), META_REQUEST_TIMEOUT_MS);

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    const data = (await resp.json().catch(() => null)) as any;
    if (!resp.ok) {
      const apiMsg =
        data?.error?.message ||
        data?.error?.error_user_msg ||
        `Meta WhatsApp API error (HTTP ${resp.status})`;
      return { ok: false, error: cleanSingleLine(apiMsg, 400) };
    }

    const messageId =
      Array.isArray(data?.messages) && data.messages[0]?.id
        ? String(data.messages[0].id)
        : undefined;
    return { ok: true, messageId };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return { ok: false, error: 'WhatsApp API request timed out.' };
    }
    return {
      ok: false,
      error: cleanSingleLine(err?.message || 'Network error calling WhatsApp API.', 300)
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchAuthoritativeOrder(
  orderId: string,
  orderNumber?: string
): Promise<{ order: OrderRecordForWhatsApp | null; items: OrderItemForWhatsApp[]; dbReady: boolean }> {
  const urlBase = getSupabaseUrl();
  const serviceKey = getSupabaseServiceKey();
  if (!urlBase || !serviceKey) {
    return { order: null, items: [], dbReady: false };
  }

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    Accept: 'application/json'
  };

  let orderRow: Record<string, any> | null = null;
  const byIdResp = await fetch(
    `${urlBase}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=*&limit=1`,
    { headers }
  );
  if (byIdResp.ok) {
    const rows = (await byIdResp.json()) as any[];
    if (Array.isArray(rows) && rows.length > 0) orderRow = rows[0];
  }

  if (!orderRow && orderNumber && isValidOrderIdentifier(orderNumber)) {
    const byNumResp = await fetch(
      `${urlBase}/rest/v1/orders?order_number=eq.${encodeURIComponent(orderNumber)}&select=*&limit=1`,
      { headers }
    );
    if (byNumResp.ok) {
      const rows = (await byNumResp.json()) as any[];
      if (Array.isArray(rows) && rows.length > 0) orderRow = rows[0];
    }
  }

  if (!orderRow) {
    return { order: null, items: [], dbReady: true };
  }

  let items: OrderItemForWhatsApp[] = [];
  const itemsResp = await fetch(
    `${urlBase}/rest/v1/order_items?order_id=eq.${encodeURIComponent(String(orderRow.id))}&select=product_name,quantity,unit_price,total_price`,
    { headers }
  );
  if (itemsResp.ok) {
    const itemRows = (await itemsResp.json()) as any[];
    if (Array.isArray(itemRows)) {
      items = itemRows.map((r) => ({
        product_name: String(r.product_name || 'Product'),
        quantity: Math.max(1, Math.round(Number(r.quantity) || 1)),
        unit_price: Number(r.unit_price) || 0,
        total_price: Number(r.total_price) || 0
      }));
    }
  }

  const sectorMatch = String(orderRow.notes || '').match(/Sector:\s*([^|]+)/i);
  const order: OrderRecordForWhatsApp = {
    id: String(orderRow.id),
    order_number: String(orderRow.order_number || orderRow.id),
    customer_name: String(orderRow.customer_name || 'Customer'),
    customer_phone: String(orderRow.customer_phone || ''),
    delivery_address: String(orderRow.delivery_address || orderRow.district || 'Kigali'),
    district: orderRow.district ? String(orderRow.district) : null,
    sector: orderRow.sector ? String(orderRow.sector) : sectorMatch ? sectorMatch[1].trim() : null,
    payment_method: orderRow.payment_method ? String(orderRow.payment_method) : null,
    total_amount: Number(orderRow.total_amount) || 0,
    created_at: orderRow.created_at ? String(orderRow.created_at) : null,
    notes: orderRow.notes ? String(orderRow.notes) : null
  };

  return { order, items, dbReady: true };
}

function isMissingTableResponse(status: number, bodyText: string): boolean {
  if (status === 404) return true;
  const lower = bodyText.toLowerCase();
  return lower.includes('pgrst205') || lower.includes('42p01') || lower.includes('does not exist');
}

async function dbHeaders() {
  const serviceKey = getSupabaseServiceKey();
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };
}

export async function fetchOrderWhatsAppNotifications(
  orderId?: string
): Promise<{ tableAvailable: boolean; dbReady: boolean; records: WhatsAppNotificationRecord[] }> {
  const urlBase = getSupabaseUrl();
  const serviceKey = getSupabaseServiceKey();
  if (!urlBase || !serviceKey) {
    const all = Array.from(memoryNotifications.values());
    const filtered = orderId ? all.filter((r) => r.order_id === orderId) : all.slice(0, 50);
    return { tableAvailable: false, dbReady: false, records: filtered };
  }

  try {
    const query = orderId
      ? `order_id=eq.${encodeURIComponent(orderId)}&order=created_at.asc`
      : `order=updated_at.desc&limit=50`;
    const resp = await fetch(`${urlBase}/rest/v1/whatsapp_notifications?${query}&select=*`, {
      headers: await dbHeaders()
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      if (isMissingTableResponse(resp.status, errText)) {
        const all = Array.from(memoryNotifications.values());
        const filtered = orderId ? all.filter((r) => r.order_id === orderId) : all.slice(0, 50);
        return { tableAvailable: false, dbReady: true, records: filtered };
      }
      return { tableAvailable: false, dbReady: true, records: [] };
    }

    const rows = (await resp.json()) as WhatsAppNotificationRecord[];
    return { tableAvailable: true, dbReady: true, records: Array.isArray(rows) ? rows : [] };
  } catch {
    return { tableAvailable: false, dbReady: true, records: [] };
  }
}

interface ClaimResult {
  action: 'send' | 'skip';
  tableAvailable: boolean;
  record: WhatsAppNotificationRecord;
}

async function claimNotificationSlot(params: {
  orderId: string;
  orderNumber: string;
  recipientType: WhatsAppRecipientType;
  recipientPhone: string;
  preview: string;
  forceRetry: boolean;
}): Promise<ClaimResult> {
  const nowIso = new Date().toISOString();
  const urlBase = getSupabaseUrl();
  const serviceKey = getSupabaseServiceKey();
  const memKey = `${params.orderId}:${params.recipientType}`;

  const fallbackMemoryClaim = (): ClaimResult => {
    const existing = memoryNotifications.get(memKey);
    if (existing) {
      const updatedMs = new Date(existing.updated_at).getTime();
      const isFreshPending = existing.status === 'pending' && Date.now() - updatedMs < STALE_PENDING_MS;
      if (existing.status === 'sent' && !params.forceRetry) {
        return { action: 'skip', tableAvailable: false, record: existing };
      }
      if (isFreshPending) {
        return { action: 'skip', tableAvailable: false, record: existing };
      }
      if (!params.forceRetry && existing.status === 'failed') {
        return { action: 'skip', tableAvailable: false, record: existing };
      }
      const next: WhatsAppNotificationRecord = {
        ...existing,
        recipient_phone: params.recipientPhone,
        status: 'pending',
        error_message: null,
        attempts: (existing.attempts || 1) + 1,
        payload_preview: params.preview,
        updated_at: nowIso
      };
      memoryNotifications.set(memKey, next);
      return { action: 'send', tableAvailable: false, record: next };
    }

    const fresh: WhatsAppNotificationRecord = {
      id: `wan-${crypto.randomBytes(6).toString('hex')}`,
      order_id: params.orderId,
      order_number: params.orderNumber,
      recipient_type: params.recipientType,
      recipient_phone: params.recipientPhone,
      provider: 'meta_cloud_api',
      status: 'pending',
      message_id: null,
      error_message: null,
      attempts: 1,
      payload_preview: params.preview,
      sent_at: null,
      created_at: nowIso,
      updated_at: nowIso
    };
    memoryNotifications.set(memKey, fresh);
    return { action: 'send', tableAvailable: false, record: fresh };
  };

  if (!urlBase || !serviceKey) {
    return fallbackMemoryClaim();
  }

  const freshId = `wan-${crypto.randomBytes(6).toString('hex')}`;
  const insertBody: WhatsAppNotificationRecord = {
    id: freshId,
    order_id: params.orderId,
    order_number: params.orderNumber,
    recipient_type: params.recipientType,
    recipient_phone: params.recipientPhone,
    provider: 'meta_cloud_api',
    status: 'pending',
    message_id: null,
    error_message: null,
    attempts: 1,
    payload_preview: params.preview,
    sent_at: null,
    created_at: nowIso,
    updated_at: nowIso
  };

  // Atomic insert leveraging UNIQUE(order_id, recipient_type)
  const insertResp = await fetch(`${urlBase}/rest/v1/whatsapp_notifications`, {
    method: 'POST',
    headers: {
      ...(await dbHeaders()),
      Prefer: 'return=representation'
    },
    body: JSON.stringify(insertBody)
  });

  if (insertResp.ok) {
    const inserted = (await insertResp.json()) as WhatsAppNotificationRecord[];
    const record = Array.isArray(inserted) && inserted[0] ? inserted[0] : insertBody;
    return { action: 'send', tableAvailable: true, record };
  }

  const errText = await insertResp.text().catch(() => '');
  if (isMissingTableResponse(insertResp.status, errText)) {
    return fallbackMemoryClaim();
  }

  // Conflict (409 / 23505) means a row already exists — fetch it to decide skip vs retry
  const fetchResp = await fetch(
    `${urlBase}/rest/v1/whatsapp_notifications?order_id=eq.${encodeURIComponent(
      params.orderId
    )}&recipient_type=eq.${encodeURIComponent(params.recipientType)}&select=*&limit=1`,
    { headers: await dbHeaders() }
  );
  if (!fetchResp.ok) {
    return { action: 'skip', tableAvailable: true, record: insertBody };
  }
  const existingRows = (await fetchResp.json()) as WhatsAppNotificationRecord[];
  const existing = existingRows[0];
  if (!existing) {
    return { action: 'skip', tableAvailable: true, record: insertBody };
  }

  const updatedMs = new Date(existing.updated_at).getTime();
  const isFreshPending = existing.status === 'pending' && Date.now() - updatedMs < STALE_PENDING_MS;

  if (isFreshPending) {
    return { action: 'skip', tableAvailable: true, record: existing };
  }
  if (existing.status === 'sent' && !params.forceRetry) {
    return { action: 'skip', tableAvailable: true, record: existing };
  }
  if (existing.status === 'sent' && params.forceRetry) {
    // Allow admin to explicitly resend only when requested
  } else if (existing.status !== 'failed' && existing.status !== 'skipped' && existing.status !== 'pending') {
    return { action: 'skip', tableAvailable: true, record: existing };
  } else if (!params.forceRetry && (existing.status === 'failed' || existing.status === 'skipped')) {
    return { action: 'skip', tableAvailable: true, record: existing };
  }

  const nextAttempts = (Number(existing.attempts) || 1) + 1;
  // Conditional optimistic lock on updated_at to avoid concurrent duplicate retries
  const patchResp = await fetch(
    `${urlBase}/rest/v1/whatsapp_notifications?id=eq.${encodeURIComponent(
      existing.id
    )}&updated_at=eq.${encodeURIComponent(existing.updated_at)}`,
    {
      method: 'PATCH',
      headers: {
        ...(await dbHeaders()),
        Prefer: 'return=representation'
      },
      body: JSON.stringify({
        recipient_phone: params.recipientPhone,
        status: 'pending',
        error_message: null,
        attempts: nextAttempts,
        payload_preview: params.preview,
        updated_at: nowIso
      })
    }
  );

  if (!patchResp.ok) {
    return { action: 'skip', tableAvailable: true, record: existing };
  }
  const patchedRows = (await patchResp.json()) as WhatsAppNotificationRecord[];
  if (!Array.isArray(patchedRows) || patchedRows.length === 0) {
    // Another worker won the retry lock
    return { action: 'skip', tableAvailable: true, record: existing };
  }
  return { action: 'send', tableAvailable: true, record: patchedRows[0] };
}

async function finalizeNotificationRecord(
  record: WhatsAppNotificationRecord,
  tableAvailable: boolean,
  update: {
    status: WhatsAppDeliveryStatus;
    message_id?: string | null;
    error_message?: string | null;
    sent_at?: string | null;
  }
): Promise<void> {
  const nowIso = new Date().toISOString();
  const next: WhatsAppNotificationRecord = {
    ...record,
    status: update.status,
    message_id: update.message_id ?? record.message_id,
    error_message: update.error_message ?? null,
    sent_at: update.sent_at ?? (update.status === 'sent' ? nowIso : record.sent_at),
    updated_at: nowIso
  };
  memoryNotifications.set(`${record.order_id}:${record.recipient_type}`, next);

  if (!tableAvailable) return;
  const urlBase = getSupabaseUrl();
  const serviceKey = getSupabaseServiceKey();
  if (!urlBase || !serviceKey) return;

  await fetch(
    `${urlBase}/rest/v1/whatsapp_notifications?id=eq.${encodeURIComponent(record.id)}`,
    {
      method: 'PATCH',
      headers: {
        ...(await dbHeaders()),
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        status: next.status,
        message_id: next.message_id,
        error_message: next.error_message,
        sent_at: next.sent_at,
        updated_at: next.updated_at
      })
    }
  ).catch(() => {});
}

async function resolveAdminPhone(config: WhatsAppConfig): Promise<string | null> {
  const envNormalized = normalizeWhatsAppRecipient(config.adminPhoneEnv);
  if (envNormalized) return envNormalized;

  try {
    const settings = await fetchSupabaseSettingsMap();
    const settingsNormalized = normalizeWhatsAppRecipient(
      settings.whatsapp || settings.store_whatsapp || settings.contact_phone
    );
    if (settingsNormalized) return settingsNormalized;
  } catch {
    // Fall through to default store contact
  }

  return normalizeWhatsAppRecipient('250784712373');
}

export async function processOrderWhatsAppNotifications(options: {
  orderId: string;
  orderNumber?: string;
  targets?: WhatsAppRecipientType[];
  forceRetry?: boolean;
  isAdminRetry?: boolean;
}): Promise<ProcessOrderWhatsAppResult> {
  const config = getWhatsAppConfig();
  const targets: WhatsAppRecipientType[] =
    options.targets && options.targets.length > 0 ? options.targets : ['admin', 'customer'];

  if (!isValidOrderIdentifier(options.orderId)) {
    return {
      success: false,
      configured: config.configured,
      tableAvailable: false,
      order_id: String(options.orderId || ''),
      statusCode: 400,
      error: 'Invalid order_id format.',
      results: {}
    };
  }

  const { order, items, dbReady } = await fetchAuthoritativeOrder(
    options.orderId.trim(),
    options.orderNumber?.trim()
  );

  if (!dbReady) {
    return {
      success: false,
      configured: config.configured,
      tableAvailable: false,
      order_id: options.orderId,
      statusCode: 503,
      error: 'Server database key (SUPABASE_SERVICE_ROLE_KEY) is not configured yet.',
      results: {}
    };
  }

  if (!order) {
    return {
      success: false,
      configured: config.configured,
      tableAvailable: false,
      order_id: options.orderId,
      statusCode: 404,
      error: 'Order not found in database.',
      results: {}
    };
  }

  // Unauthenticated auto-triggers are restricted to orders created within the last 24 hours
  if (!options.isAdminRetry && order.created_at) {
    const createdMs = new Date(order.created_at).getTime();
    if (Number.isFinite(createdMs) && Date.now() - createdMs > AUTO_NOTIFY_MAX_AGE_MS) {
      return {
        success: false,
        configured: config.configured,
        tableAvailable: true,
        order_id: order.id,
        order_number: order.order_number,
        statusCode: 403,
        error: 'Automatic notification window expired for this order. Use admin retry if needed.',
        results: {}
      };
    }
  }

  if (!config.configured) {
    return {
      success: false,
      configured: false,
      tableAvailable: false,
      order_id: order.id,
      order_number: order.order_number,
      statusCode: 503,
      error:
        'WhatsApp Business Cloud API is not configured yet. Add WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in host environment variables.',
      results: {
        ...(targets.includes('admin')
          ? {
              admin: {
                recipient_type: 'admin',
                recipient_phone: '',
                status: 'not_configured',
                error: 'Missing WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID.'
              }
            }
          : {}),
        ...(targets.includes('customer')
          ? {
              customer: {
                recipient_type: 'customer',
                recipient_phone: normalizeWhatsAppRecipient(order.customer_phone) || '',
                status: 'not_configured',
                error: 'Missing WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID.'
              }
            }
          : {})
      }
    };
  }

  const adminPhone = targets.includes('admin') ? await resolveAdminPhone(config) : null;
  const customerPhone = targets.includes('customer')
    ? normalizeWhatsAppRecipient(order.customer_phone)
    : null;

  let anyTableAvailable = false;
  const results: ProcessOrderWhatsAppResult['results'] = {};

  for (const recipientType of targets) {
    const recipientPhone = recipientType === 'admin' ? adminPhone : customerPhone;
    const preview =
      recipientType === 'admin'
        ? formatAdminOrderMessage(order, items).slice(0, 400)
        : formatCustomerOrderMessage(order, items).slice(0, 400);

    if (!recipientPhone) {
      const claim = await claimNotificationSlot({
        orderId: order.id,
        orderNumber: order.order_number,
        recipientType,
        recipientPhone: 'invalid',
        preview,
        forceRetry: Boolean(options.forceRetry)
      });
      if (claim.tableAvailable) anyTableAvailable = true;
      const errMsg =
        recipientType === 'admin'
          ? 'No valid admin WhatsApp number configured.'
          : 'Customer phone number is missing or invalid for WhatsApp.';
      if (claim.action === 'send') {
        await finalizeNotificationRecord(claim.record, claim.tableAvailable, {
          status: 'skipped',
          error_message: errMsg
        });
      }
      results[recipientType] = {
        recipient_type: recipientType,
        recipient_phone: '',
        status: 'skipped',
        error: errMsg,
        attempts: claim.record.attempts
      };
      continue;
    }

    const claim = await claimNotificationSlot({
      orderId: order.id,
      orderNumber: order.order_number,
      recipientType,
      recipientPhone,
      preview,
      forceRetry: Boolean(options.forceRetry)
    });
    if (claim.tableAvailable) anyTableAvailable = true;

    if (claim.action === 'skip') {
      results[recipientType] = {
        recipient_type: recipientType,
        recipient_phone: claim.record.recipient_phone || recipientPhone,
        status: 'duplicate_skipped',
        message_id: claim.record.message_id,
        error: claim.record.error_message,
        attempts: claim.record.attempts,
        deduplicated: true
      };
      continue;
    }

    const payload = buildMetaCloudPayload({
      to: recipientPhone,
      recipientType,
      order,
      items,
      config
    });

    const sent = await sendMetaWhatsAppMessage(config, payload);
    if (sent.ok) {
      await finalizeNotificationRecord(claim.record, claim.tableAvailable, {
        status: 'sent',
        message_id: sent.messageId || null,
        error_message: null,
        sent_at: new Date().toISOString()
      });
      results[recipientType] = {
        recipient_type: recipientType,
        recipient_phone: recipientPhone,
        status: 'sent',
        message_id: sent.messageId || null,
        attempts: claim.record.attempts
      };
    } else {
      await finalizeNotificationRecord(claim.record, claim.tableAvailable, {
        status: 'failed',
        error_message: sent.error || 'Failed to send WhatsApp message.'
      });
      results[recipientType] = {
        recipient_type: recipientType,
        recipient_phone: recipientPhone,
        status: 'failed',
        error: sent.error || 'Failed to send WhatsApp message.',
        attempts: claim.record.attempts
      };
    }
  }

  const statuses = Object.values(results).map((r) => r?.status);
  const allOk = statuses.every((s) => s === 'sent' || s === 'duplicate_skipped');

  return {
    success: allOk,
    configured: true,
    tableAvailable: anyTableAvailable,
    order_id: order.id,
    order_number: order.order_number,
    statusCode: allOk ? 200 : 207,
    results
  };
}

/**
 * Only used in tests to clear volatile memory state between runs.
 */
export function resetWhatsAppMemoryStateForTests(): void {
  memoryNotifications.clear();
  notifyRateByIp.clear();
}
