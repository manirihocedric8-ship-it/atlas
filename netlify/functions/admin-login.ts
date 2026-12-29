import {
  clearFailedAdminLogin,
  getClientIp,
  getEnvAdminConfig,
  isLoginRateLimited,
  issueAdminToken,
  loadClaimedCredential,
  recordFailedAdminLogin,
  verifyClaimedPassword,
  verifySecretEqual
} from '../lib/adminAuth.ts';
import {
  buildCorsHeaders,
  jsonResponse,
  parseJsonBody,
  preflightResponse,
  type NetlifyEvent,
  type NetlifyResponse
} from '../lib/common.ts';

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod === 'OPTIONS') return preflightResponse(event);
  const cors = buildCorsHeaders(event);

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' }, cors);
  }

  const ip = getClientIp(event);
  if (isLoginRateLimited(ip)) {
    return jsonResponse(429, {
      success: false,
      error: 'Too many failed attempts. Please wait 5 minutes and try again.'
    }, cors);
  }

  const body = parseJsonBody(event);
  if (!body) {
    return jsonResponse(400, { success: false, error: 'Invalid JSON body.' }, cors);
  }

  const rawUsername = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const rawPassword = typeof body.password === 'string' ? body.password : '';
  if (!rawUsername || !rawPassword) {
    return jsonResponse(400, { success: false, error: 'Username and password are required.' }, cors);
  }

  const envCfg = getEnvAdminConfig();
  if (envCfg) {
    const userOk = verifySecretEqual(rawUsername, envCfg.username);
    const passOk = verifySecretEqual(rawPassword, envCfg.password);
    if (!userOk || !passOk) {
      recordFailedAdminLogin(ip);
      return jsonResponse(401, { success: false, error: 'Invalid username or password.' }, cors);
    }
    clearFailedAdminLogin(ip);
    const issued = issueAdminToken(envCfg.username);
    return jsonResponse(200, { success: true, user: issued.user, token: issued.token }, cors);
  }

  const claimed = await loadClaimedCredential();
  if (!claimed) {
    return jsonResponse(409, {
      success: false,
      needsSetup: true,
      error: 'Set up your admin username and password first.'
    }, cors);
  }

  const userOk = verifySecretEqual(rawUsername, claimed.username);
  const passOk = verifyClaimedPassword(rawPassword, claimed);
  if (!userOk || !passOk) {
    recordFailedAdminLogin(ip);
    return jsonResponse(401, { success: false, error: 'Invalid username or password.' }, cors);
  }

  clearFailedAdminLogin(ip);
  const issued = issueAdminToken(claimed.username);
  return jsonResponse(200, { success: true, user: issued.user, token: issued.token }, cors);
};
