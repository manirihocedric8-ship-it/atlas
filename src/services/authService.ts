import { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase.ts';
import { User, Role } from '../types/index.ts';

export const BOOTSTRAP_ADMIN_EMAILS = new Set([
  'atlasstoreltd@gmail.com',
  'lambertmwizerwa95@gmail.com',
  'xedrixhuzo@gmail.com'
]);

export interface AuthResult {
  success: boolean;
  user?: User;
  token?: string;
  error?: string;
}

export function isAdminAuthorized(user: User | null | undefined): boolean {
  return Boolean(user && user.role === 'admin' && user.isActive !== false);
}

export function formatAuthError(error: any): {
  message: string;
  isConsoleNotice: boolean;
  isUnauthorizedDomain: boolean;
} {
  const rawMsg = String(error?.message || error || 'Authentication failed.');
  const lower = rawMsg.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return {
      message: 'Invalid email or password. Please check your credentials and try again.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (lower.includes('email not confirmed')) {
    return {
      message: 'Please confirm your email address from your inbox before signing in.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (lower.includes('already registered')) {
    return {
      message: 'An account with this email already exists. Please sign in instead.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (lower.includes('too many requests') || lower.includes('rate limit')) {
    return {
      message: 'Too many attempts. Please wait a moment and try again.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (lower.includes('same_password') || lower.includes('different from the old password')) {
    return {
      message: 'New password must be different from your current password.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  return {
    message: rawMsg,
    isConsoleNotice: false,
    isUnauthorizedDomain: false
  };
}

function resolveDefaultRole(email: string, existingRole?: Role): Role {
  if (existingRole) return existingRole;
  if (BOOTSTRAP_ADMIN_EMAILS.has(email.trim().toLowerCase())) {
    return 'admin';
  }
  return 'customer';
}

export async function syncSupabaseUserProfile(
  authUser: SupabaseAuthUser,
  overrides?: { fullName?: string; phone?: string }
): Promise<User> {
  const email = (authUser.email || '').trim().toLowerCase();
  const now = new Date().toISOString();

  let existing: any = null;
  try {
    const { data } = await supabase
      .from('users')
      .select('id,username,email,full_name,role,phone,is_active,created_at,last_login,store_id')
      .eq('email', email)
      .maybeSingle();
    existing = data;
  } catch {
    // RLS may restrict reads before policy setup; proceed safely
  }

  const isActive = existing?.is_active === undefined ? true : Boolean(Number(existing.is_active));
  const role: Role = isActive
    ? resolveDefaultRole(email, existing?.role as Role | undefined)
    : 'customer';
  const fullName =
    overrides?.fullName ||
    existing?.full_name ||
    authUser.user_metadata?.full_name ||
    authUser.user_metadata?.name ||
    email.split('@')[0] ||
    'User';
  const phone = overrides?.phone || existing?.phone || authUser.phone || '';

  const profile: User = {
    id: existing?.id || authUser.id,
    username: existing?.username || email.split('@')[0] || authUser.id.slice(0, 8),
    email,
    fullName,
    role,
    phone,
    isActive,
    created_at: existing?.created_at || now,
    store_id: existing?.store_id || undefined
  };

  if (!existing && email) {
    // Never elevate role from the client during self-registration upsert
    try {
      await supabase.from('users').upsert(
        {
          id: profile.id,
          username: profile.username,
          email: profile.email,
          full_name: profile.fullName,
          role: 'customer',
          phone: profile.phone,
          is_active: 1,
          created_at: now,
          last_login: now
        },
        { onConflict: 'id' }
      );
    } catch {
      // Ignore if RLS prevents client-side profile creation
    }
  }

  return profile;
}

export async function signInUserWithEmail(email: string, password: string): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@') || !password) {
    return { success: false, error: 'Please enter a valid email address and password.' };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password
  });

  if (error || !data?.user || !data.session?.access_token) {
    const formatted = formatAuthError(error);
    return { success: false, error: formatted.message };
  }

  const profile = await syncSupabaseUserProfile(data.user);
  return {
    success: true,
    user: profile,
    token: data.session.access_token
  };
}

export async function registerUserWithEmail(
  fullName: string,
  email: string,
  password: string,
  phone?: string,
  _role?: Role
): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: { full_name: fullName.trim(), phone: phone?.trim() || '' }
    }
  });

  if (error || !data?.user) {
    const formatted = formatAuthError(error);
    return { success: false, error: formatted.message };
  }

  const profile = await syncSupabaseUserProfile(data.user, {
    fullName: fullName.trim(),
    phone: phone?.trim() || ''
  });
  return {
    success: true,
    user: profile,
    token: data.session?.access_token || ''
  };
}


export async function sendUserPasswordReset(
  email: string,
  options?: { redirectToAdmin?: boolean }
): Promise<{ success: boolean; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { success: false, error: 'Please enter a valid email address.' };
  }

  const redirectTo =
    typeof window !== 'undefined'
      ? options?.redirectToAdmin
        ? `${window.location.origin}/#admin`
        : `${window.location.origin}/`
      : undefined;

  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo
  });
  if (error) return { success: false, error: formatAuthError(error).message };
  return { success: true };
}

export async function updateUserPassword(
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  if (!newPassword || newPassword.length < 8) {
    return { success: false, error: 'New password must be at least 8 characters long.' };
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { success: false, error: formatAuthError(error).message };
  return { success: true };
}

export async function signOutCurrentUser(): Promise<void> {
  await supabase.auth.signOut();
}

export interface ServerAdminAuthStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'none' | 'unavailable';
}

function isJsonResponse(res: Response): boolean {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  return ct.includes('application/json');
}

export async function getServerAdminAuthStatus(): Promise<ServerAdminAuthStatus> {
  try {
    const res = await fetch('/api/admin/auth-status', { cache: 'no-store' });
    if (!res.ok || !isJsonResponse(res)) {
      return { configured: false, source: 'unavailable' };
    }
    const data = await res.json();
    if (typeof data?.configured !== 'boolean') {
      return { configured: false, source: 'unavailable' };
    }
    return {
      configured: data.configured,
      source: data.source === 'env' || data.source === 'claimed' || data.source === 'none'
        ? data.source
        : data.configured
        ? 'env'
        : 'none'
    };
  } catch {
    return { configured: false, source: 'unavailable' };
  }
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
        error: 'Server admin setup is not available on this host. Please sign in with Email & Password instead.'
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
      error: 'Could not reach the admin server. Please try again or sign in with Email & Password.'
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
        error: 'Admin username/password login requires the backend server (not active on this host). Please sign in with Email & Password instead.'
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
      error: 'Could not reach the admin server. Please try again or sign in with Email & Password.'
    };
  }
}

export async function logoutServerAdminSession(token: string): Promise<void> {
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  } catch {
    // Clear local memory regardless of network errors
  }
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
