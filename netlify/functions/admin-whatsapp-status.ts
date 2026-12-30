import { readBearerToken, verifyAdminToken } from '../lib/adminAuth.ts';
import {
  buildCorsHeaders,
  jsonResponse,
  preflightResponse,
  type NetlifyEvent,
  type NetlifyResponse
} from '../lib/common.ts';
import {
  fetchOrderWhatsAppNotifications,
  getWhatsAppConfig,
  isValidOrderIdentifier
} from '../lib/whatsappService.ts';

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod === 'OPTIONS') return preflightResponse(event);
  const cors = buildCorsHeaders(event);

  if (event.httpMethod !== 'GET') {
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

  const rawOrderId = String(event.queryStringParameters?.orderId || '').trim();
  if (rawOrderId && !isValidOrderIdentifier(rawOrderId)) {
    return jsonResponse(400, { success: false, error: 'Invalid orderId parameter.' }, cors);
  }

  const config = getWhatsAppConfig();
  const { tableAvailable, dbReady, records } = await fetchOrderWhatsAppNotifications(
    rawOrderId || undefined
  );

  return jsonResponse(
    200,
    {
      success: true,
      configured: config.configured,
      usingTemplates: {
        admin: Boolean(config.adminTemplateName),
        customer: Boolean(config.customerTemplateName)
      },
      dbReady,
      tableAvailable,
      orderId: rawOrderId || null,
      notifications: records.map((r) => ({
        id: r.id,
        order_id: r.order_id,
        order_number: r.order_number,
        recipient_type: r.recipient_type,
        recipient_phone: r.recipient_phone,
        status: r.status,
        message_id: r.message_id,
        error_message: r.error_message,
        attempts: r.attempts,
        sent_at: r.sent_at,
        updated_at: r.updated_at
      }))
    },
    cors
  );
};
