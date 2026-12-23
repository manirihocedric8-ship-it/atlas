import crypto from 'node:crypto';
import { getHeader, type NetlifyEvent } from './common.ts';
import { getSupabaseServiceKey, getSupabaseUrl } from './supabaseServer.ts';

export interface StoredAdminCredential {
  id: string;
  username: string;
  salt: string;
  hash_hex: string;
  updated_at?: string;
}

export interface AdminTokenPayload {
  sub: string;
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const ADMIN_LOGIN_WINDOW_MS = 5 * 60 * 1000;
const ADMIN_LOGIN_MAX_ATTEMPTS = 8;
const CREDENTIAL_ROW_ID = 'primary';

// Volatile fallback used when SUPABASE_SERVICE_ROLE_KEY or table is not yet configured
let memoryClaimedCredential: StoredAdminCredential | null = null;
const revokedTokenIds = new Set<string>();
const loginAttemptsByIp = new Map<string, { count: number; resetAt: number }>();
const ephemeralSessionKey = crypto.randomBytes(32);

function getSessionSigningKey(): Buffer {
  const explicit = (process.env.ADMIN_SESSION_SECRET || '').trim();
  if (explicit) {
    return crypto.createHash('sha256').update(explicit).digest();
  }
  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  if (envPass) {
    return crypto.createHmac('sha256', 'atlas-admin-session-v1').update(envPass).digest();
  }
  return ephemeralSessionKey;
}

export function getEnvAdminConfig(): { username: string; password: string } | null {
  const password = (process.env.ADMIN_PASSWORD || '').trim();
  if (!password) return null;
  const username = (process.env.ADMIN_USERNAME || 'wamamaye').trim().toLowerCase();
  return { username, password };
}

export function hashAdminPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

export function verifySecretEqual(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function verifyClaimedPassword(password: string, cred: StoredAdminCredential): boolean {
  const derived = Buffer.from(hashAdminPassword(password, cred.salt), 'hex');
  const stored = Buffer.from(cred.hash_hex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

export async function loadClaimedCredential(): Promise<StoredAdminCredential | null> {
  const urlBase = getSupabaseUrl();
  const serviceKey = getSupabaseServiceKey();
  if (urlBase && serviceKey) {
    try {
      const resp = await fetch(
        `${urlBase}/rest/v1/admin_credentials?id=eq.${encodeURIComponent(CREDENTIAL_ROW_ID)}&select=id,username,salt,hash_hex,updated_at&limit=1`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            Accept: 'application/json'
          }
        }
      );
      if (resp.ok) {
        const rows = (await resp.json()) as StoredAdminCredential[];
        if (Array.isArray(rows) && rows.length > 0 && rows[0].username && rows[0].salt && rows[0].hash_hex) {
          memoryClaimedCredential = rows[0];
          return rows[0];
        }
      }
    } catch {
      // Fall back to in-memory state when table or key is not yet ready
    }
  }
  return memoryClaimedCredential;
}

export async function saveClaimedCredential(
  username: string,
  salt: string,
  hashHex: string
): Promise<StoredAdminCredential> {
  const record: StoredAdminCredential = {
    id: CREDENTIAL_ROW_ID,
    username,
    salt,
    hash_hex: hashHex,
    updated_at: new Date().toISOString()
  };

  memoryClaimedCredential = record;

  const urlBase = getSupabaseUrl();
  const serviceKey = getSupabaseServiceKey();
  if (urlBase && serviceKey) {
    try {
      await fetch(`${urlBase}/rest/v1/admin_credentials`, {
        method: 'POST',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=ignore-duplicates,return=minimal'
        },
        body: JSON.stringify(record)
      });
    } catch {
      // Memory fallback already holds the claimed hash for this instance
    }
  }

  return record;
}

export function buildAdminUserObject(username: string, createdAtIso?: string) {
  return {
    id: `admin-${crypto.createHash('sha256').update(username).digest('hex').slice(0, 12)}`,
    username,
    email: `${username}@atlas-store.local`,
    fullName: username,
    role: 'admin' as const,
    isActive: true,
    created_at: createdAtIso || new Date().toISOString()
  };
}

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function issueAdminToken(username: string): { token: string; user: ReturnType<typeof buildAdminUserObject> } {
  const now = Date.now();
  const payload: AdminTokenPayload = {
    sub: username,
    role: 'admin',
    iat: now,
    exp: now + ADMIN_SESSION_TTL_MS,
    jti: crypto.randomBytes(8).toString('hex')
  };
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const signature = toBase64Url(
    crypto.createHmac('sha256', getSessionSigningKey()).update(encodedPayload).digest()
  );
  return {
    token: `${encodedPayload}.${signature}`,
    user: buildAdminUserObject(username, new Date(now).toISOString())
  };
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, encodedSig] = parts;
  if (!encodedPayload || !encodedSig) return null;

  const expectedSig = toBase64Url(
    crypto.createHmac('sha256', getSessionSigningKey()).update(encodedPayload).digest()
  );
  if (!verifySecretEqual(encodedSig, expectedSig)) return null;

  try {
    const payload = JSON.parse(fromBase64Url(encodedPayload)) as AdminTokenPayload;
    if (!payload?.sub || payload.role !== 'admin' || typeof payload.exp !== 'number') {
      return null;
    }
    if (payload.exp < Date.now()) return null;
    if (payload.jti && revokedTokenIds.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function revokeAdminToken(token: string): void {
  const payload = verifyAdminToken(token);
  if (payload?.jti) {
    revokedTokenIds.add(payload.jti);
  }
}

export function readBearerToken(event: NetlifyEvent): string {
  const auth = getHeader(event, 'authorization');
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

export function getClientIp(event: NetlifyEvent): string {
  const nfIp = getHeader(event, 'x-nf-client-connection-ip');
  if (nfIp.trim()) return nfIp.trim();
  const forwarded = getHeader(event, 'x-forwarded-for');
  if (forwarded.trim()) return forwarded.split(',')[0].trim();
  return 'unknown';
}

function cleanupRateLimits() {
  const now = Date.now();
  for (const [ip, rec] of loginAttemptsByIp.entries()) {
    if (rec.resetAt <= now) loginAttemptsByIp.delete(ip);
  }
}

export function isLoginRateLimited(ip: string): boolean {
  cleanupRateLimits();
  const rec = loginAttemptsByIp.get(ip);
  return Boolean(rec && rec.count >= ADMIN_LOGIN_MAX_ATTEMPTS && rec.resetAt > Date.now());
}

export function recordFailedAdminLogin(ip: string): void {
  const now = Date.now();
  const rec = loginAttemptsByIp.get(ip);
  if (!rec || rec.resetAt <= now) {
    loginAttemptsByIp.set(ip, { count: 1, resetAt: now + ADMIN_LOGIN_WINDOW_MS });
  } else {
    rec.count += 1;
  }
}

export function clearFailedAdminLogin(ip: string): void {
  loginAttemptsByIp.delete(ip);
}

/**
 * Only used inside tests to avoid leaking state across test cases.
 */
export function resetAdminMemoryStateForTests(): void {
  memoryClaimedCredential = null;
  revokedTokenIds.clear();
  loginAttemptsByIp.clear();
}
