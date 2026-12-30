import { readBearerToken, verifyAdminToken } from '../lib/adminAuth.ts';
import {
  buildCorsHeaders,
  jsonResponse,
  parseJsonBody,
  preflightResponse,
  type NetlifyEvent,
  type NetlifyResponse
} from '../lib/common.ts';
import {
  isValidOrderIdentifier,
  processOrderWhatsAppNotifications,
  type WhatsAppRecipientType
} from '../lib/whatsappService.ts';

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

  const body = parseJsonBody<{
    order_id?: unknown;
    order_number?: unknown;
    recipient_type?: unknown;
  }>(event);
  if (!body) {
    return jsonResponse(400, { success: false, error: 'Invalid JSON body.' }, cors);
  }

  const orderId = typeof body.order_id === 'string' ? body.order_id.trim() : '';
  const orderNumber = typeof body.order_number === 'string' ? body.order_number.trim() : '';
  const rawRecipient = String(body.recipient_type || 'both').trim().toLowerCase();

  if (!isValidOrderIdentifier(orderId)) {
    return jsonResponse(400, { success: false, error: 'Valid order_id is required.' }, cors);
  }

  let targets: WhatsAppRecipientType[] = ['admin', 'customer'];
  if (rawRecipient === 'admin') targets = ['admin'];
  else if (rawRecipient === 'customer') targets = ['customer'];
  else if (rawRecipient !== 'both') {
    return jsonResponse(
      400,
      { success: false, error: 'recipient_type must be admin, customer, or both.' },
      cors
    );
  }

  try {
    const result = await processOrderWhatsAppNotifications({
      orderId,
      orderNumber: isValidOrderIdentifier(orderNumber) ? orderNumber : undefined,
      targets,
      forceRetry: true,
      isAdminRetry: true
    });

    return jsonResponse(
      result.statusCode,
      {
        success: result.success,
        configured: result.configured,
        tableAvailable: result.tableAvailable,
        order_id: result.order_id,
        order_number: result.order_number,
        error: result.error,
        results: result.results
      },
      cors
    );
  } catch (err: any) {
    return jsonResponse(
      500,
      {
        success: false,
        error: err?.message || 'Unexpected error retrying WhatsApp notifications.'
      },
      cors
    );
  }
};
