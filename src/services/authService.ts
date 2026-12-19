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
  isSupabaseConsoleInstructionNeeded?: boolean;
  isUnauthorizedDomain?: boolean;
}

export function formatAuthError(error: any): {
  message: string;
  isConsoleNotice: boolean;
  isUnauthorizedDomain: boolean;
} {
  const rawMsg = String(error?.message || error || 'Authentication failed.');
  if (rawMsg.toLowerCase().includes('invalid login credentials')) {
    return {
      message: 'Invalid email or password. Please check your credentials and try again.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (rawMsg.toLowerCase().includes('already registered')) {
    return {
      message: 'An account with this email already exists. Please sign in instead.',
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
    // RLS may limit anonymous reads; proceed safely
  }

  const role = resolveDefaultRole(email, existing?.role as Role | undefined);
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
    isActive: existing?.is_active === undefined ? true : Boolean(Number(existing.is_active)),
    created_at: existing?.created_at || now,
    store_id: existing?.store_id || undefined
  };

  if (!existing && email) {
    try {
      await supabase.from('users').upsert(
        {
          id: profile.id,
          username: profile.username,
          email: profile.email,
          full_name: profile.fullName,
          role: profile.role,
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
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password
  });

  if (error || !data?.user) {
    const formatted = formatAuthError(error);
    return { success: false, error: formatted.message };
  }

  const profile = await syncSupabaseUserProfile(data.user);
  return {
    success: true,
    user: profile,
    token: data.session?.access_token || ''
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
      data: { full_name: fullName, phone: phone || '' }
    }
  });

  if (error || !data?.user) {
    const formatted = formatAuthError(error);
    return { success: false, error: formatted.message };
  }

  const profile = await syncSupabaseUserProfile(data.user, { fullName, phone });
  return {
    success: true,
    user: profile,
    token: data.session?.access_token || ''
  };
}

export async function signInWithGoogle(): Promise<AuthResult> {
  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: redirectTo ? { redirectTo } : undefined
  });

  if (error) {
    return { success: false, error: error.message };
  }

  // OAuth redirects away and restores session via onAuthStateChange
  return { success: true };
}

export async function sendUserPasswordReset(email: string): Promise<{ success: boolean; error?: string }> {
  const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/` : undefined;
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo
  });
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function signOutCurrentUser(): Promise<void> {
  await supabase.auth.signOut();
}

export function listenToAuthState(
  callback: (user: SupabaseAuthUser | null) => void
): () => void {
  supabase.auth
    .getSession()
    .then(({ data }) => callback(data.session?.user || null))
    .catch(() => callback(null));

  const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user || null);
  });

  return () => {
    sub.subscription.unsubscribe();
  };
}
