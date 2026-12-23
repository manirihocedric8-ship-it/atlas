import { jsonResponse, type NetlifyEvent, type NetlifyResponse } from '../lib/common.ts';
import { getSupabaseProjectId } from '../lib/supabaseServer.ts';

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod !== 'GET' && event.httpMethod !== 'HEAD') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }
  return jsonResponse(200, {
    ok: true,
    runtime: 'netlify-functions',
    backend: 'supabase',
    projectId: getSupabaseProjectId()
  });
};
