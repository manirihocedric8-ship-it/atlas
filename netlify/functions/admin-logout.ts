import { readBearerToken, revokeAdminToken } from '../lib/adminAuth.ts';
import { jsonResponse, type NetlifyEvent, type NetlifyResponse } from '../lib/common.ts';

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const token = readBearerToken(event);
  if (token) {
    revokeAdminToken(token);
  }
  return jsonResponse(200, { success: true });
};
