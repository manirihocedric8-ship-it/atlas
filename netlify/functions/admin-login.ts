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
  jsonResponse,
  parseJsonBody,
  type NetlifyEvent,
  type NetlifyResponse
} from '../lib/common.ts';

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const ip = getClientIp(event);
  if (isLoginRateLimited(ip)) {
    return jsonResponse(429, {
      success: false,
      error: 'Too many failed attempts. Please wait 5 minutes and try again.'
    });
  }

  const body = parseJsonBody(event);
  if (!body) {
    return jsonResponse(400, { success: false, error: 'Invalid JSON body.' });
  }

  const rawUsername = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const rawPassword = typeof body.password === 'string' ? body.password : '';
  if (!rawUsername || !rawPassword) {
    return jsonResponse(400, { success: false, error: 'Username and password are required.' });
  }

  const envCfg = getEnvAdminConfig();
  if (envCfg) {
    const userOk = verifySecretEqual(rawUsername, envCfg.username);
    const passOk = verifySecretEqual(rawPassword, envCfg.password);
    if (!userOk || !passOk) {
      recordFailedAdminLogin(ip);
      return jsonResponse(401, { success: false, error: 'Invalid username or password.' });
    }
    clearFailedAdminLogin(ip);
    const issued = issueAdminToken(envCfg.username);
    return jsonResponse(200, { success: true, user: issued.user, token: issued.token });
  }

  const claimed = await loadClaimedCredential();
  if (!claimed) {
    return jsonResponse(409, {
      success: false,
      needsSetup: true,
      error: 'Set up your admin username and password first.'
    });
  }

  const userOk = verifySecretEqual(rawUsername, claimed.username);
  const passOk = verifyClaimedPassword(rawPassword, claimed);
  if (!userOk || !passOk) {
    recordFailedAdminLogin(ip);
    return jsonResponse(401, { success: false, error: 'Invalid username or password.' });
  }

  clearFailedAdminLogin(ip);
  const issued = issueAdminToken(claimed.username);
  return jsonResponse(200, { success: true, user: issued.user, token: issued.token });
};
