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

export async function getServerAdminAuthStatus(retries = 2): Promise<ServerAdminAuthStatus> {
  const delays = [350, 900];
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch('/api/admin/auth-status', { cache: 'no-store' });
      const retryable = res.status === 502 || res.status === 503 || res.status === 504;
      if (retryable && attempt < retries) {
        await wait(delays[attempt] ?? 900);
        continue;
      }
      if (!res.ok || !isJsonResponse(res)) {
        if (attempt < retries && res.status >= 500) {
          await wait(delays[attempt] ?? 900);
          continue;
        }
        return { configured: false, source: 'unavailable' };
      }
      const data = await res.json();
      if (typeof data?.configured !== 'boolean') {
        return { configured: false, source: 'unavailable' };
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
      if (attempt < retries) {
        await wait(delays[attempt] ?? 900);
        continue;
      }
      return { configured: false, source: 'unavailable' };
    }
  }
  return { configured: false, source: 'unavailable' };
}

export async function setupServerAdminCredentials(
  username: string,
  password: string
): Promise<AuthResult & { apiUnavailable?: boolean }> {
  try {
    const res = await fetch('/api/admin/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim().toLowerCase(), password })
    });
    if (!isJsonResponse(res)) {
      return {
        success: false,
        apiUnavailable: true,
        error: 'The admin login function is not reachable right now. Please retry in a moment.'
      };
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success || !data?.token || !data?.user) {
      return { success: false, error: data?.error || 'Could not save admin credentials.' };
    }
    return { success: true, user: data.user, token: data.token };
  } catch {
    return {
      success: false,
      apiUnavailable: true,
      error: 'Could not reach the admin login function. Please retry in a moment.'
    };
  }
}

export async function loginWithServerAdminCredentials(
  username: string,
  password: string
): Promise<AuthResult & { needsSetup?: boolean; apiUnavailable?: boolean }> {
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim().toLowerCase(), password })
    });
    if (!isJsonResponse(res) || res.status === 404 || res.status === 502 || res.status === 503) {
      return {
        success: false,
        apiUnavailable: true,
        error: 'The admin login function is not reachable right now. Please retry in a moment.'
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
  } catch {
    return {
      success: false,
      apiUnavailable: true,
      error: 'Could not reach the admin login function. Please retry in a moment.'
    };
  }
}

export async function verifyServerAdminSession(
  token: string
): Promise<{ authenticated: boolean; user?: User }> {
  if (!token) return { authenticated: false };
  try {
    const res = await fetch('/api/admin/session', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    });
    if (!res.ok || !isJsonResponse(res)) return { authenticated: false };
    const data = await res.json();
    if (data?.authenticated && data?.user) {
      return { authenticated: true, user: data.user as User };
    }
    return { authenticated: false };
  } catch {
    return { authenticated: false };
  }
}

export async function logoutServerAdminSession(token: string): Promise<void> {
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  } catch {
    // Clear in-memory state even if network request fails
  }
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
