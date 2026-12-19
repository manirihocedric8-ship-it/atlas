import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  updateProfile,
  User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, logFirestoreWarning, OperationType } from '../firebase.ts';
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
  isFirebaseConsoleInstructionNeeded?: boolean;
  isUnauthorizedDomain?: boolean;
}

export function formatAuthError(error: any): {
  message: string;
  isConsoleNotice: boolean;
  isUnauthorizedDomain: boolean;
} {
  const code = String(error?.code || '');
  const rawMsg = String(error?.message || error || 'Authentication failed.');

  if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
    return {
      message:
        'This domain is not yet authorized in Firebase Console. Add it under Authentication → Settings → Authorized domains.',
      isConsoleNotice: true,
      isUnauthorizedDomain: true
    };
  }
  if (code === 'auth/operation-not-allowed') {
    return {
      message:
        'This sign-in method is not enabled yet in Firebase Console (Authentication → Sign-in method).',
      isConsoleNotice: true,
      isUnauthorizedDomain: false
    };
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return {
      message: 'Invalid email or password. Please check your credentials and try again.',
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
  if (code === 'auth/popup-closed-by-user') {
    return {
      message: 'Sign-in popup was closed before completing.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }
  if (code === 'auth/too-many-requests') {
    return {
      message: 'Too many attempts. Please wait a few minutes and try again.',
      isConsoleNotice: false,
      isUnauthorizedDomain: false
    };
  }

  return {
    message: rawMsg.replace(/^Firebase:\s*/i, ''),
    isConsoleNotice: false,
    isUnauthorizedDomain: false
  };
}

function resolveDefaultRole(email: string, existingRole?: Role): Role {
  if (existingRole) return existingRole;
  const normalized = email.trim().toLowerCase();
  if (BOOTSTRAP_ADMIN_EMAILS.has(normalized)) {
    return 'admin';
  }
  return 'customer';
}

export async function syncFirebaseUserProfile(
  fbUser: FirebaseUser,
  overrides?: { fullName?: string; phone?: string }
): Promise<User> {
  const email = (fbUser.email || '').trim().toLowerCase();
  const userRef = doc(db, 'users', fbUser.uid);
  const now = new Date().toISOString();

  let existing: any = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) existing = snap.data();
  } catch (err) {
    logFirestoreWarning(err, OperationType.GET, `users/${fbUser.uid}`);
  }

  const role: Role = resolveDefaultRole(email, existing?.role as Role | undefined);
  const fullName =
    overrides?.fullName?.trim() ||
    existing?.fullName ||
    fbUser.displayName ||
    (email ? email.split('@')[0] : 'Atlas User');
  const phone = overrides?.phone?.trim() || existing?.phone || fbUser.phoneNumber || '';

  const profile: User = {
    id: fbUser.uid,
    username: existing?.username || (email ? email.split('@')[0] : fbUser.uid.slice(0, 10)),
    email,
    fullName,
    role,
    phone,
    isActive: existing?.isActive === false ? false : true,
    store_id: existing?.store_id || undefined,
    createdAt: existing?.createdAt || existing?.created_at || now,
    created_at: existing?.created_at || existing?.createdAt || now
  };

  try {
    await setDoc(
      userRef,
      {
        ...profile,
        updated_at: now,
        last_login: now
      },
      { merge: true }
    );
  } catch (err) {
    logFirestoreWarning(err, OperationType.WRITE, `users/${fbUser.uid}`);
  }

  return profile;
}

export async function signInWithGoogle(): Promise<AuthResult> {
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    const user = await syncFirebaseUserProfile(cred.user);
    const token = await cred.user.getIdToken();
    return { success: true, user, token };
  } catch (err: any) {
    const formatted = formatAuthError(err);
    return {
      success: false,
      error: formatted.message,
      isFirebaseConsoleInstructionNeeded: formatted.isConsoleNotice,
      isUnauthorizedDomain: formatted.isUnauthorizedDomain
    };
  }
}

export async function signInUserWithEmail(
  email: string,
  password: string
): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { success: false, error: 'Email and password are required.' };
  }
  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const user = await syncFirebaseUserProfile(cred.user);
    const token = await cred.user.getIdToken();
    return { success: true, user, token };
  } catch (err: any) {
    const formatted = formatAuthError(err);
    return {
      success: false,
      error: formatted.message,
      isFirebaseConsoleInstructionNeeded: formatted.isConsoleNotice,
      isUnauthorizedDomain: formatted.isUnauthorizedDomain
    };
  }
}

export async function registerUserWithEmail(
  fullNameOrEmail: string,
  emailOrPassword: string,
  passwordOrFullName: string,
  phoneOrRole?: string,
  _roleOrPhone?: Role | string
): Promise<AuthResult> {
  // Support both existing call signatures cleanly:
  // (fullName, email, password, phone, 'customer') OR (email, password, fullName, role, phone)
  const firstIsEmail = fullNameOrEmail.includes('@');
  const email = (firstIsEmail ? fullNameOrEmail : emailOrPassword).trim().toLowerCase();
  const password = firstIsEmail ? emailOrPassword : passwordOrFullName;
  const fullName = (firstIsEmail ? passwordOrFullName : fullNameOrEmail).trim();
  const phone = !firstIsEmail ? phoneOrRole : undefined;

  if (!email || !email.includes('@')) {
    return { success: false, error: 'Please enter a valid email address.' };
  }
  if (!password || password.length < 6) {
    return { success: false, error: 'Password must be at least 6 characters.' };
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (fullName) {
      await updateProfile(cred.user, { displayName: fullName }).catch(() => {});
    }
    const user = await syncFirebaseUserProfile(cred.user, { fullName, phone });
    const token = await cred.user.getIdToken();
    return { success: true, user, token };
  } catch (err: any) {
    const formatted = formatAuthError(err);
    return {
      success: false,
      error: formatted.message,
      isFirebaseConsoleInstructionNeeded: formatted.isConsoleNotice,
      isUnauthorizedDomain: formatted.isUnauthorizedDomain
    };
  }
}

export async function sendUserPasswordReset(
  email: string
): Promise<{ success: boolean; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { success: false, error: 'Please enter a valid registered email address.' };
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
    return { success: true };
  } catch (err: any) {
    const formatted = formatAuthError(err);
    return { success: false, error: formatted.message };
  }
}

export async function signOutCurrentUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Ignore sign-out errors
  }
}

export function listenToAuthState(
  onUserChanged: (user: FirebaseUser | null) => void
): () => void {
  return onAuthStateChanged(auth, onUserChanged);
}

export async function getCurrentIdToken(): Promise<string> {
  if (!auth.currentUser) return '';
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return '';
  }
}
