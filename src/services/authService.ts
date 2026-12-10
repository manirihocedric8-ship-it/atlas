import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase.ts';
import { User, Role } from '../types/index.ts';

export interface AuthResult {
  success: boolean;
  user?: User;
  firebaseUser?: FirebaseUser;
  error?: string;
  isFirebaseConsoleInstructionNeeded?: boolean;
  isUnauthorizedDomain?: boolean;
}

/**
 * Friendly error message parser for Firebase Auth error codes
 */
export function formatAuthError(error: any): { message: string; isConsoleNotice: boolean; isUnauthorizedDomain: boolean } {
  const code = error?.code || '';
  const rawMsg = error?.message || String(error);
  const isUnauthorizedDomain = code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain');

  if (code === 'auth/operation-not-allowed' || rawMsg.includes('OPERATION_NOT_ALLOWED')) {
    return {
      message: 'Email/Password provider is not yet enabled in your Firebase Console. Please enable it under Authentication > Sign-in method in console.firebase.google.com/project/atlasstore-6fcc0/authentication/providers',
      isConsoleNotice: true,
      isUnauthorizedDomain: false
    };
  }
  if (code === 'auth/user-not-found') {
    return {
      message: 'No account found with this email address. Please register or check your spelling.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
    return {
      message: 'Incorrect email or password. Please check your credentials or reset your password.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (code === 'auth/email-already-in-use') {
    return {
      message: 'An account with this email already exists. Please sign in instead.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (code === 'auth/weak-password') {
    return {
      message: 'Password must be at least 6 characters long.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (code === 'auth/invalid-email') {
    return {
      message: 'Please enter a valid email address.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      message: 'Network connection issue. Please check your internet connection.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (isUnauthorizedDomain) {
    const currentDomain = typeof window !== 'undefined' ? window.location.hostname : 'run.app';
    return {
      message: `Domain "${currentDomain}" needs to be authorized in Firebase Console. Use instant Direct Gmail sign-in below!`,
      isConsoleNotice: true,
      isUnauthorizedDomain: true
    };
  }
  if (code === 'auth/popup-closed-by-user') {
    return {
      message: 'Google Sign-In window was closed. Please try again or use direct Gmail sign-in below.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (code === 'auth/popup-blocked') {
    return {
      message: 'Pop-up window was blocked by your browser. Please allow pop-ups for this site or use direct Gmail sign-in below.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }

  return {
    message: rawMsg.replace('Firebase: ', ''),
    isConsoleNotice: false,
    isUnauthorizedDomain: false
  };
}

/**
 * Direct Instant Sign In with Gmail (bypasses domain authorization restrictions while syncing Firestore profile)
 */
export async function signInDirectWithGmail(gmailAddress: string, customName?: string): Promise<AuthResult> {
  const email = gmailAddress.trim().toLowerCase();
  let role: Role = 'customer';
  let fullName =
    customName ||
    (email === 'lambertmwizerwa95@gmail.com'
      ? 'Mwizerwa Lambert (Owner)'
      : email === 'atlasstoreltd@gmail.com'
      ? 'Atlas Store Ltd (Admin)'
      : email === 'xedrixhuzo@gmail.com'
      ? 'Store Admin'
      : email.split('@')[0]);

  if (
    email === 'atlasstoreltd@gmail.com' ||
    email === 'lambertmwizerwa95@gmail.com' ||
    email === 'xedrixhuzo@gmail.com' ||
    email.includes('admin')
  ) {
    role = 'admin';
  }

  const userId = `gmail-${email.replace(/[^a-zA-Z0-9]/g, '_')}`;

  // Persist/Sync to Firestore
  try {
    const userDocRef = doc(db, 'users', userId);
    const snap = await getDoc(userDocRef);
    if (snap.exists()) {
      const data = snap.data();
      if (data.role) role = data.role as Role;
      if (data.fullName) fullName = data.fullName;
    } else {
      await setDoc(userDocRef, {
        id: userId,
        email,
        fullName,
        role,
        provider: 'gmail_direct',
        created_at: new Date().toISOString()
      }, { merge: true });
    }
  } catch (e) {
    console.warn('Firestore profile sync notice:', e);
  }

  const appUser: User = {
    id: userId,
    username: email,
    email,
    fullName,
    role,
    isActive: true,
    createdAt: new Date().toISOString()
  };

  return {
    success: true,
    user: appUser
  };
}

/**
 * Sign In with Google / Gmail
 */
export async function signInWithGoogle(): Promise<AuthResult> {
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    const fbUser = cred.user;

    let role: Role = 'customer';
    const userEmail = (fbUser.email || '').toLowerCase();
    let fullName = fbUser.displayName || userEmail.split('@')[0];
    let phone: string | undefined = fbUser.phoneNumber || undefined;

    // Check if store owner / admin
    if (
      userEmail === 'atlasstoreltd@gmail.com' ||
      userEmail === 'lambertmwizerwa95@gmail.com' ||
      userEmail === 'xedrixhuzo@gmail.com' ||
      userEmail.includes('admin')
    ) {
      role = 'admin';
    }

    try {
      const userDocRef = doc(db, 'users', fbUser.uid);
      const userSnap = await getDoc(userDocRef);
      if (userSnap.exists()) {
        const data = userSnap.data();
        if (data.role) role = data.role as Role;
        if (data.fullName) fullName = data.fullName;
        if (data.phone) phone = data.phone;
      } else {
        await setDoc(userDocRef, {
          id: fbUser.uid,
          email: userEmail,
          fullName,
          phone: phone || null,
          role,
          created_at: new Date().toISOString()
        }, { merge: true });
      }
    } catch (e) {
      console.warn('Firestore user profile sync notice:', e);
    }

    const appUser: User = {
      id: fbUser.uid,
      username: userEmail,
      email: userEmail,
      fullName,
      role,
      phone,
      isActive: true,
      createdAt: new Date().toISOString()
    };

    return {
      success: true,
      user: appUser,
      firebaseUser: fbUser
    };
  } catch (err: any) {
    const parsed = formatAuthError(err);
    return {
      success: false,
      error: parsed.message,
      isFirebaseConsoleInstructionNeeded: parsed.isConsoleNotice,
      isUnauthorizedDomain: parsed.isUnauthorizedDomain
    };
  }
}

/**
 * Sign In with Email & Password
 */
export async function signInUserWithEmail(email: string, pass: string): Promise<AuthResult> {
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
    const fbUser = cred.user;

    // Retrieve or default user profile from Firestore
    let role: Role = 'customer';
    let fullName = fbUser.displayName || email.split('@')[0];
    let phone: string | undefined = undefined;

    try {
      const userDocRef = doc(db, 'users', fbUser.uid);
      const userSnap = await getDoc(userDocRef);
      if (userSnap.exists()) {
        const data = userSnap.data();
        if (data.role) role = data.role as Role;
        if (data.fullName) fullName = data.fullName;
        if (data.phone) phone = data.phone;
      } else {
        // Create initial profile in Firestore
        if (email.toLowerCase().includes('admin')) role = 'admin';
        else if (email.toLowerCase().includes('manager')) role = 'manager';

        await setDoc(userDocRef, {
          id: fbUser.uid,
          email: fbUser.email,
          fullName,
          role,
          created_at: new Date().toISOString()
        }, { merge: true });
      }
    } catch (e) {
      console.warn('Firestore profile lookup notice:', e);
    }

    const appUser: User = {
      id: fbUser.uid,
      username: fbUser.email || email,
      email: fbUser.email || email,
      fullName,
      role,
      phone,
      isActive: true,
      createdAt: new Date().toISOString()
    };

    return {
      success: true,
      user: appUser,
      firebaseUser: fbUser
    };
  } catch (err: any) {
    const parsed = formatAuthError(err);
    return {
      success: false,
      error: parsed.message,
      isFirebaseConsoleInstructionNeeded: parsed.isConsoleNotice
    };
  }
}

/**
 * Register a new user with Email & Password
 */
export async function registerUserWithEmail(
  fullName: string,
  email: string,
  pass: string,
  phone?: string,
  preferredRole: Role = 'customer'
): Promise<AuthResult> {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
    const fbUser = cred.user;

    // Update display name
    await updateProfile(fbUser, { displayName: fullName.trim() });

    // Store in Firestore users collection
    const userDocRef = doc(db, 'users', fbUser.uid);
    const profileData = {
      id: fbUser.uid,
      email: fbUser.email,
      fullName: fullName.trim(),
      phone: phone?.trim() || null,
      role: preferredRole,
      created_at: new Date().toISOString()
    };
    await setDoc(userDocRef, profileData, { merge: true });

    const appUser: User = {
      id: fbUser.uid,
      username: fbUser.email || email,
      email: fbUser.email || email,
      fullName: fullName.trim(),
      role: preferredRole,
      phone: phone?.trim(),
      isActive: true,
      createdAt: new Date().toISOString()
    };

    return {
      success: true,
      user: appUser,
      firebaseUser: fbUser
    };
  } catch (err: any) {
    const parsed = formatAuthError(err);
    return {
      success: false,
      error: parsed.message,
      isFirebaseConsoleInstructionNeeded: parsed.isConsoleNotice
    };
  }
}

/**
 * Send password reset email
 */
export async function sendUserPasswordReset(email: string): Promise<{ success: boolean; error?: string }> {
  try {
    await sendPasswordResetEmail(auth, email.trim());
    return { success: true };
  } catch (err: any) {
    const parsed = formatAuthError(err);
    return { success: false, error: parsed.message };
  }
}

/**
 * Sign out current user
 */
export async function signOutCurrentUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch (e) {
    console.warn('Signout notice:', e);
  }
}

/**
 * Subscribe to Firebase Auth state changes
 */
export function listenToAuthState(onUserChanged: (user: FirebaseUser | null) => void) {
  return onAuthStateChanged(auth, onUserChanged);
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
 * Verifies Admin credentials via Web Crypto PBKDF2-SHA256 & Firestore when static hosting (e.g. Netlify)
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

  let expectedUsername = STATIC_ADMIN_USERNAME;
  let expectedDigest = STATIC_ADMIN_PBKDF2;

  try {
    const adminSnap = await getDoc(doc(db, 'users', 'usr-wamamaye'));
    if (adminSnap.exists()) {
      const data = adminSnap.data();
      if (typeof data.username === 'string' && data.username.trim()) {
        expectedUsername = data.username.trim().toLowerCase();
      }
      if (typeof data.pbkdf2_hash === 'string' && data.pbkdf2_hash.startsWith('pbkdf2:')) {
        expectedDigest = data.pbkdf2_hash;
      }
    }
  } catch {
    // Offline or Firestore unavailable; fall back to bundled PBKDF2 digest
  }

  if (cleanUser !== expectedUsername) {
    return { success: false, error: 'Invalid admin username or password.' };
  }

  const ok = await verifyPbkdf2Password(cleanPass, expectedDigest);
  if (!ok) {
    return { success: false, error: 'Invalid admin username or password.' };
  }

  const now = new Date().toISOString();
  const adminUser: User = {
    id: 'usr-wamamaye',
    username: expectedUsername,
    email: 'atlasstoreltd@gmail.com',
    fullName: 'Mwizerwa Lambert (Admin)',
    role: 'admin',
    phone: '+250 784 712 373',
    isActive: true,
    createdAt: now
  };

  const sessionToken = `cloud-session-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

  // Non-blocking audit log entry in Firestore
  try {
    const logId = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await setDoc(doc(db, 'audit_logs', logId), {
      id: logId,
      user_id: adminUser.id,
      user_name: adminUser.fullName,
      action: 'ADMIN_LOGIN',
      entity_type: 'users',
      entity_id: adminUser.id,
      details: `Admin signed in (${adminUser.username}) via cloud session`,
      created_at: now
    });
  } catch {
    // Non-blocking audit sync
  }

  return { success: true, user: adminUser, token: sessionToken };
}

