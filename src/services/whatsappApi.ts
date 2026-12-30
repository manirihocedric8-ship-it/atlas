import { getAdminApiBaseUrl } from './authService.ts';

export type WhatsAppNotificationStatusValue = 'pending' | 'sent' | 'failed' | 'skipped';

export interface WhatsAppNotificationRow {
  id: string;
  order_id: string;
  order_number: string;
  recipient_type: 'admin' | 'customer';
  recipient_phone: string;
  status: WhatsAppNotificationStatusValue;
  message_id: string | null;
  error_message: string | null;
  attempts: number;
  sent_at: string | null;
  updated_at: string;
}

export interface OrderWhatsAppStatusResponse {
  success: boolean;
  configured: boolean;
  usingTemplates?: { admin: boolean; customer: boolean };
  dbReady: boolean;
  tableAvailable: boolean;
  notifications: WhatsAppNotificationRow[];
  error?: string;
}

export interface WhatsAppTriggerResponse {
  success: boolean;
  configured?: boolean;
  tableAvailable?: boolean;
  error?: string;
  results?: {
    admin?: { status: string; error?: string | null; message_id?: string | null; deduplicated?: boolean };
    customer?: { status: string; error?: string | null; message_id?: string | null; deduplicated?: boolean };
  };
}

function isJsonResponse(res: Response): boolean {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  return ct.includes('application/json');
}

async function fetchWithFallback(
  paths: string[],
  init: RequestInit
): Promise<Response | null> {
  const base = getAdminApiBaseUrl();
  for (const p of paths) {
    try {
      const res = await fetch(`${base}${p}`, {
        ...init,
        credentials: base ? 'omit' : 'same-origin',
        cache: 'no-store'
      });
      if (isJsonResponse(res)) return res;
      if (res.status === 404 || (res.headers.get('content-type') || '').toLowerCase().includes('text/html')) {
        continue;
      }
      return res;
    } catch {
      // Try next fallback candidate
    }
  }
  return null;
}

/**
 * Triggers automatic server-side WhatsApp Business Cloud API notifications for an order
 * that has already been saved to Supabase. Non-throwing so checkout never fails if
 * WhatsApp API credentials are missing or temporarily unreachable.
 */
export async function triggerOrderWhatsAppNotifications(
  orderId: string,
  orderNumber?: string
): Promise<WhatsAppTriggerResponse> {
  try {
    const res = await fetchWithFallback(
      ['/api/notifications/whatsapp-order', '/.netlify/functions/whatsapp-order-notify'],
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: orderId, order_number: orderNumber })
      }
    );
    if (!res || !isJsonResponse(res)) {
      return { success: false, error: 'WhatsApp notification endpoint is not reachable right now.' };
    }
    const data = (await res.json().catch(() => ({}))) as WhatsAppTriggerResponse;
    return data;
  } catch {
    return { success: false, error: 'Network error triggering WhatsApp notification.' };
  }
}

export async function fetchOrderWhatsAppStatus(
  orderId: string,
  token: string
): Promise<OrderWhatsAppStatusResponse> {
  if (!token) {
    return {
      success: false,
      configured: false,
      dbReady: false,
      tableAvailable: false,
      notifications: [],
      error: 'Admin session missing.'
    };
  }
  const encoded = encodeURIComponent(orderId);
  const res = await fetchWithFallback(
    [
      `/api/admin/whatsapp-status?orderId=${encoded}`,
      `/.netlify/functions/admin-whatsapp-status?orderId=${encoded}`
    ],
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` }
    }
  );
  if (!res || !isJsonResponse(res)) {
    return {
      success: false,
      configured: false,
      dbReady: false,
      tableAvailable: false,
      notifications: [],
      error: 'Could not reach the WhatsApp status API on this host.'
    };
  }
  const data = (await res.json().catch(() => ({}))) as OrderWhatsAppStatusResponse;
  if (!res.ok || !data?.success) {
    return {
      success: false,
      configured: Boolean(data?.configured),
      dbReady: Boolean(data?.dbReady),
      tableAvailable: Boolean(data?.tableAvailable),
      notifications: Array.isArray(data?.notifications) ? data.notifications : [],
      error: data?.error || `Failed to load WhatsApp status (HTTP ${res.status}).`
    };
  }
  return data;
}

export async function retryOrderWhatsAppNotification(
  orderId: string,
  token: string,
  recipientType: 'admin' | 'customer' | 'both' = 'both',
  orderNumber?: string
): Promise<WhatsAppTriggerResponse> {
  if (!token) {
    return { success: false, error: 'Admin session missing.' };
  }
  const res = await fetchWithFallback(
    ['/api/admin/whatsapp-retry', '/.netlify/functions/admin-whatsapp-retry'],
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        order_id: orderId,
        order_number: orderNumber,
        recipient_type: recipientType
      })
    }
  );
  if (!res || !isJsonResponse(res)) {
    return { success: false, error: 'Could not reach the WhatsApp retry API on this host.' };
  }
  const data = (await res.json().catch(() => ({}))) as WhatsAppTriggerResponse;
  return data;
}
