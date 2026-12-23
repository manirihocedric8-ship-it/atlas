import {
  buildAdminUserObject,
  readBearerToken,
  verifyAdminToken
} from '../lib/adminAuth.ts';
import { jsonResponse, type NetlifyEvent, type NetlifyResponse } from '../lib/common.ts';

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod !== 'GET') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const token = readBearerToken(event);
  if (!token) {
    return jsonResponse(401, { authenticated: false });
  }

  const payload = verifyAdminToken(token);
  if (!payload) {
    return jsonResponse(401, { authenticated: false });
  }

  return jsonResponse(200, {
    authenticated: true,
    user: buildAdminUserObject(payload.sub, new Date(payload.iat).toISOString())
  });
};
