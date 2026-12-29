import {
  getEnvAdminConfig,
  loadClaimedCredential
} from '../lib/adminAuth.ts';
import {
  buildCorsHeaders,
  jsonResponse,
  preflightResponse,
  type NetlifyEvent,
  type NetlifyResponse
} from '../lib/common.ts';

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod === 'OPTIONS') return preflightResponse(event);
  const cors = buildCorsHeaders(event);

  if (event.httpMethod !== 'GET') {
    return jsonResponse(405, { error: 'Method not allowed' }, cors);
  }

  if (getEnvAdminConfig()) {
    return jsonResponse(200, { configured: true, source: 'env' }, cors);
  }

  const claimed = await loadClaimedCredential();
  if (claimed) {
    return jsonResponse(200, { configured: true, source: 'claimed' }, cors);
  }

  return jsonResponse(200, { configured: false, source: 'none' }, cors);
};
