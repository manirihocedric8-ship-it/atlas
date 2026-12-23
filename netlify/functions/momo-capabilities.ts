import { jsonResponse, type NetlifyEvent, type NetlifyResponse } from '../lib/common.ts';
import { detectGatewayConfig } from '../lib/supabaseServer.ts';

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod !== 'GET') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const gw = detectGatewayConfig();
  return jsonResponse(200, {
    gatewayConfigured: gw.configured,
    provider: gw.provider,
    supportedMethods: ['momo', 'airtel']
  });
};
