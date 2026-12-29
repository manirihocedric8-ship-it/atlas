import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase.ts';
import type { User, Role } from '../types/index.ts';

const VALID_ROLES = new Set<Role>([
  'admin',
  'manager',
  'salesperson',
  'stockkeeper',
  'customer'
]);

export interface AuthResult {
  success: boolean;
  user?: User;
  token?: string;
  error?: string;
}

export interface ServerAdminAuthStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'none' | 'unavailable';
  reason?: 'html_fallback' | 'not_found' | 'network' | 'server_error';
  statusCode?: number;
}

export function getAdminApiBaseUrl(): string {
  const raw = String((import.meta as any)?.env?.VITE_API_BASE_URL || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

export function isStaticGithubPagesHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return /\.github\.io$/i.test(host) || host === 'www.wamamaye.com' || host === 'wamamaye.com';
}

export function isAdminAuthorized(user: User | null | undefined): boolean {
  return Boolean(user && user.role === 'admin' && user.isActive !== false);
}

export function isStaffAuthorized(user: User | null | undefined): boolean {
  return Boolean(
    user &&
      user.isActive !== false &&
      ['admin', 'manager', 'salesperson', 'stockkeeper'].includes(user.role)
  );
}

function isJsonResponse(res: Response): boolean {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  return ct.includes('application/json');
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchAdminEndpoint(
  endpointName: 'auth-status' | 'setup' | 'login' | 'session' | 'logout' | 'settings',
  init?: RequestInit
): Promise<{
  res: Response | null;
  reason?: ServerAdminAuthStatus['reason'];
  statusCode?: number;
}> {
  const base = getAdminApiBaseUrl();
  const candidates = [
    `${base}/api/admin/${endpointName}`,
    `${base}/.netlify/functions/admin-${endpointName}`
  ];
  let lastReason: ServerAdminAuthStatus['reason'] = 'network';
  let lastStatusCode: number | undefined;
  let lastResponse: Response | null = null;

  for (const url of candidates) {
    try {
      const res = await fetch(url, {
        ...init,
        credentials: base ? 'omit' : 'same-origin',
        cache: 'no-store'
      });
      if (isJsonResponse(res)) {
        return { res, statusCode: res.status };
      }
      lastResponse = res;
      lastStatusCode = res.status;
      if (res.status === 404) {
        lastReason = 'not_found';
        continue;
      }
      if ((res.headers.get('content-type') || '').toLowerCase().includes('text/html')) {
        lastReason = 'html_fallback';
        continue;
      }
      lastReason = res.status >= 500 ? 'server_error' : 'network';
      continue;
    } catch {
      lastReason = 'network';
    }
  }

  return { res: lastResponse, reason: lastReason, statusCode: lastStatusCode };
}

export async function getServerAdminAuthStatus(retries = 3): Promise<ServerAdminAuthStatus> {
  const delays = [300, 800, 1500];
  let lastReason: ServerAdminAuthStatus['reason'] = 'network';
  let lastStatusCode: number | undefined;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const { res, reason, statusCode } = await fetchAdminEndpoint('auth-status');
    if (reason) lastReason = reason;
    if (statusCode !== undefined) lastStatusCode = statusCode;

    if (!res) {
      if (attempt < retries && lastReason !== 'not_found' && lastReason !== 'html_fallback') {
        await wait(delays[attempt] ?? 1500);
        continue;
      }
      return {
        configured: false,
        source: 'unavailable',
        reason: lastReason,
        statusCode: lastStatusCode
      };
    }

    const retryable = res.status === 502 || res.status === 503 || res.status === 504;
    if (retryable && attempt < retries) {
      await wait(delays[attempt] ?? 1500);
      continue;
    }

    if (!res.ok || !isJsonResponse(res)) {
      if (attempt < retries && res.status >= 500) {
        await wait(delays[attempt] ?? 1500);
        continue;
      }
      return {
        configured: false,
        source: 'unavailable',
        reason: res.status === 404 ? 'not_found' : res.status >= 500 ? 'server_error' : lastReason,
        statusCode: res.status
      };
    }

    try {
      const data = await res.json();
      if (typeof data?.configured !== 'boolean') {
        return { configured: false, source: 'unavailable', reason: 'server_error', statusCode: res.status };
      }
      return {
        configured: data.configured,
        source:
          data.source === 'env' || data.source === 'claimed' || data.source === 'none'
            ? data.source
            : data.configured
            ? 'env'
            : 'none'
      };
    } catch {
      return { configured: false, source: 'unavailable', reason: 'server_error', statusCode: res.status };
    }
  }
  return {
    configured: false,
    source: 'unavailable',
    reason: lastReason,
    statusCode: lastStatusCode
  };
}

export async function setupServerAdminCredentials(
  username: string,
  password: string
): Promise<AuthResult & { apiUnavailable?: boolean; reason?: ServerAdminAuthStatus['reason'] }> {
  const { res, reason } = await fetchAdminEndpoint('setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username.trim().toLowerCase(), password })
  });
  if (!res || !isJsonResponse(res)) {
    return {
      success: false,
      apiUnavailable: true,
      reason: reason || 'network',
      error: 'The admin login function is not reachable on this host right now.'
    };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success || !data?.token || !data?.user) {
    return { success: false, error: data?.error || 'Could not save admin credentials.' };
  }
  return { success: true, user: data.user, token: data.token };
}

export async function loginWithServerAdminCredentials(
  username: string,
  password: string
): Promise<AuthResult & { needsSetup?: boolean; apiUnavailable?: boolean; reason?: ServerAdminAuthStatus['reason'] }> {
  const { res, reason } = await fetchAdminEndpoint('login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username.trim().toLowerCase(), password })
  });
  if (!res || !isJsonResponse(res) || res.status === 404 || res.status === 502 || res.status === 503) {
    return {
      success: false,
      apiUnavailable: true,
      reason: reason || (res?.status === 404 ? 'not_found' : 'server_error'),
      error: 'The admin login function is not reachable on this host right now.'
    };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success || !data?.token || !data?.user) {
    return {
      success: false,
      needsSetup: Boolean(data?.needsSetup),
      error: data?.error || 'Invalid username or password.'
    };
  }
  return { success: true, user: data.user, token: data.token };
}

export async function verifyServerAdminSession(
  token: string
): Promise<{ authenticated: boolean; user?: User }> {
  if (!token) return { authenticated: false };
  const { res } = await fetchAdminEndpoint('session', {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res || !res.ok || !isJsonResponse(res)) return { authenticated: false };
  const data = await res.json().catch(() => null);
  if (data?.authenticated && data?.user) {
    return { authenticated: true, user: data.user as User };
  }
  return { authenticated: false };
}

export async function logoutServerAdminSession(token: string): Promise<void> {
  try {
    await fetchAdminEndpoint('logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  } catch {
    // Clear in-memory state even if network request fails
  }
}

export async function saveAdminSettingsViaServer(
  rows: Array<{ key: string; value: string }>,
  token: string
): Promise<{
  success: boolean;
  error?: string;
  apiUnavailable?: boolean;
  reason?: ServerAdminAuthStatus['reason'];
}> {
  if (!token) {
    return { success: false, error: 'Admin session missing. Please sign in again.' };
  }
  const { res, reason } = await fetchAdminEndpoint('settings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ rows })
  });

  if (!res || !isJsonResponse(res)) {
    return {
      success: false,
      apiUnavailable: true,
      reason: reason || 'network',
      error: 'Could not reach the admin settings API (/api/admin/settings).'
    };
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    return {
      success: false,
      error: data?.error || `Failed to save settings (HTTP ${res.status}).`
    };
  }
  return { success: true };
}

function normalizeRole(raw: unknown): Role | undefined {
  const value = String(raw || '').trim().toLowerCase() as Role;
  if (value === ('staff' as unknown as Role)) return 'salesperson';
  return VALID_ROLES.has(value) ? value : undefined;
}

export async function syncSupabaseUserProfile(authUser: SupabaseAuthUser): Promise<User> {
  const email = (authUser.email || '').trim().toLowerCase();
  const now = new Date().toISOString();
  let existing: any = null;
  try {
    const { data } = await supabase
      .from('users')
      .select('id,username,email,full_name,role,phone,is_active,created_at,last_login,store_id')
      .eq('id', authUser.id)
      .maybeSingle();
    existing = data || null;
  } catch {
    // ignore
  }
  const isActive =
    existing?.is_active === undefined || existing?.is_active === null
      ? true
      : existing.is_active !== false && Number(existing.is_active) !== 0;
  const role: Role = isActive
    ? normalizeRole(existing?.role) || normalizeRole(authUser.app_metadata?.role) || 'customer'
    : 'customer';
  return {
    id: existing?.id || authUser.id,
    username: existing?.username || email.split('@')[0] || authUser.id.slice(0, 8),
    email,
    fullName: existing?.full_name || authUser.user_metadata?.full_name || email.split('@')[0] || 'User',
    role,
    phone: existing?.phone || authUser.phone || '',
    isActive,
    created_at: existing?.created_at || now,
    store_id: existing?.store_id || undefined
  };
}

export async function signOutCurrentUser(): Promise<void> {
  await supabase.auth.signOut();
}

export function listenToAuthState(
  callback: (user: SupabaseAuthUser | null, accessToken: string | null, event?: string) => void
): () => void {
  let active = true;

  supabase.auth
    .getSession()
    .then(({ data }) => {
      if (!active) return;
      const session = data.session;
      callback(session?.user || null, session?.access_token || null, 'INITIAL_SESSION');
    })
    .catch(() => {
      if (!active) return;
      callback(null, null, 'INITIAL_SESSION');
    });

  const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
    if (!active) return;
    callback(session?.user || null, session?.access_token || null, event);
  });

  return () => {
    active = false;
    sub.subscription.unsubscribe();
  };
}
