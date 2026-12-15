import { User, Role } from '../types/index.ts';

// Firebase Auth has been disconnected from this web application.
// Authentication uses the Express backend and local PBKDF2 admin verification.

export interface AuthResult {
  success: boolean;
  user?: User;
  error?: string;
  isFirebaseConsoleInstructionNeeded?: boolean;
  isUnauthorizedDomain?: boolean;
}

export function formatAuthError(error: any): {
  message: string;
  isConsoleNotice: boolean;
  isUnauthorizedDomain: boolean;
} {
  const rawMsg = error?.message || String(error);
  return {
    message: rawMsg,
    isConsoleNotice: false,
    isUnauthorizedDomain: false
  };
}

export async function signInDirectWithGmail(
  gmailAddress: string,
  customName?: string
): Promise<AuthResult> {
  const email = gmailAddress.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { success: false, error: 'Please enter a valid email address.' };
  }

  let role: Role = 'customer';
  if (
    email === 'atlasstoreltd@gmail.com' ||
    email === 'lambertmwizerwa95@gmail.com' ||
    email === 'xedrixhuzo@gmail.com' ||
    email.includes('admin')
  ) {
    role = 'admin';
  }

  const fullName =
    customName ||
    (email === 'lambertmwizerwa95@gmail.com'
      ? 'Mwizerwa Lambert (Owner)'
      : email === 'atlasstoreltd@gmail.com'
      ? 'Atlas Store Ltd (Admin)'
      : email === 'xedrixhuzo@gmail.com'
      ? 'Store Admin'
      : email.split('@')[0]);

  const user: User = {
    id: `gmail-${email.replace(/[^a-zA-Z0-9]/g, '_')}`,
    username: email.split('@')[0],
    email,
    fullName,
    role,
    isActive: true,
    createdAt: new Date().toISOString()
  };

  return { success: true, user };
}

export async function signInWithGoogle(): Promise<AuthResult> {
  return {
    success: false,
    error: 'Firebase Auth has been removed. Please use direct email or admin credentials sign-in.'
  };
}

export async function signInUserWithEmail(
  email: string,
  _pass: string
): Promise<AuthResult> {
  return signInDirectWithGmail(email);
}

export async function registerUserWithEmail(
  email: string,
  _pass: string,
  fullName: string,
  _role: Role | string = 'customer',
  _phone?: string
): Promise<AuthResult> {
  return signInDirectWithGmail(email, fullName);
}

export async function sendUserPasswordReset(
  _email: string
): Promise<{ success: boolean; error?: string }> {
  return {
    success: false,
    error: 'Password reset via Firebase is disabled because Firebase has been removed.'
  };
}

export async function signOutCurrentUser(): Promise<void> {}

export function listenToAuthState(_onUserChanged: (user: any | null) => void): () => void {
  return () => {};
}

const STATIC_ADMIN_USERNAME = 'wamamaye';
const STATIC_ADMIN_PBKDF2 =
  'pbkdf2:100000:18752688646ac9d57176ea00418eed60:d268ab0cf9b5fbec3a9ce961531adef831bf005d831b6e22b11bbeb272fc2b60';

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyPbkdf2Password(plain: string, storedDigest: string): Promise<boolean> {
  const parts = storedDigest.split(':');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  const salt = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(iterations) || iterations < 1000 || !salt || !expectedHex) return false;

  const subtle = typeof globalThis !== 'undefined' ? globalThis.crypto?.subtle : undefined;
  if (!subtle) return false;

  const enc = new TextEncoder();
  const keyMaterial = await subtle.importKey('raw', enc.encode(plain), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(salt),
      iterations,
      hash: 'SHA-256'
    },
    keyMaterial,
    256
  );
  const derivedHex = Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return timingSafeHexEqual(derivedHex, expectedHex);
}

/**
 * Verifies Admin credentials via Web Crypto PBKDF2-SHA256 when static hosting
 * serves the SPA without an Express /api backend.
 */
export async function verifyStaticAdminCredentials(
  username: string,
  password: string
): Promise<{ success: boolean; user?: User; token?: string; error?: string }> {
  const cleanUser = username.trim().toLowerCase();
  const cleanPass = password.trim();
  if (!cleanUser || !cleanPass) {
    return { success: false, error: 'Username and password are required.' };
  }

  if (cleanUser !== STATIC_ADMIN_USERNAME) {
    return { success: false, error: 'Invalid admin username or password.' };
  }

  const ok = await verifyPbkdf2Password(cleanPass, STATIC_ADMIN_PBKDF2);
  if (!ok) {
    return { success: false, error: 'Invalid admin username or password.' };
  }

  const now = new Date().toISOString();
  const adminUser: User = {
    id: 'usr-wamamaye',
    username: STATIC_ADMIN_USERNAME,
    email: 'atlasstoreltd@gmail.com',
    fullName: 'Mwizerwa Lambert (Admin)',
    role: 'admin',
    phone: '+250 784 712 373',
    isActive: true,
    createdAt: now
  };

  const sessionToken = `cloud-session-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return { success: true, user: adminUser, token: sessionToken };
}
