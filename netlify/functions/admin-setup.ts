import crypto from 'node:crypto';
import {
  getEnvAdminConfig,
  hashAdminPassword,
  issueAdminToken,
  loadClaimedCredential,
  saveClaimedCredential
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

  // Always locked once ADMIN_PASSWORD env var is set or a credential has already been claimed
  if (getEnvAdminConfig() || (await loadClaimedCredential())) {
    return jsonResponse(409, {
      success: false,
      error: 'Admin credentials are already configured. Please sign in instead.'
    });
  }

  const body = parseJsonBody(event);
  if (!body) {
    return jsonResponse(400, { success: false, error: 'Invalid JSON body.' });
  }

  const rawUsername = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const rawPassword = typeof body.password === 'string' ? body.password : '';

  if (rawUsername.length < 3 || rawUsername.length > 48 || !/^[a-z0-9._-]+$/.test(rawUsername)) {
    return jsonResponse(400, {
      success: false,
      error: 'Username must be 3-48 characters using letters, numbers, dots, underscores, or hyphens.'
    });
  }

  if (rawPassword.length < 6 || rawPassword.length > 128) {
    return jsonResponse(400, {
      success: false,
      error: 'Password must be between 6 and 128 characters.'
    });
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hashHex = hashAdminPassword(rawPassword, salt);
  await saveClaimedCredential(rawUsername, salt, hashHex);

  const issued = issueAdminToken(rawUsername);
  return jsonResponse(201, {
    success: true,
    user: issued.user,
    token: issued.token
  });
};
