import {
  getEnvAdminConfig,
  loadClaimedCredential
} from '../lib/adminAuth.ts';
import { jsonResponse, type NetlifyEvent, type NetlifyResponse } from '../lib/common.ts';

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod !== 'GET') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  if (getEnvAdminConfig()) {
    return jsonResponse(200, { configured: true, source: 'env' });
  }

  const claimed = await loadClaimedCredential();
  if (claimed) {
    return jsonResponse(200, { configured: true, source: 'claimed' });
  }

  return jsonResponse(200, { configured: false, source: 'none' });
};
