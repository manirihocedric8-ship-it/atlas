import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import {
  getFirestore,
  Firestore,
  doc,
  getDocFromServer
} from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { getAnalytics, isSupported, Analytics } from 'firebase/analytics';

function readEnv(key: string, fallback: string): string {
  try {
    const metaEnv = (import.meta as any)?.env;
    if (metaEnv && typeof metaEnv[key] === 'string' && metaEnv[key].trim()) {
      return metaEnv[key].trim();
    }
  } catch {
    // Node.js script context (no import.meta.env)
  }
  try {
    if (typeof process !== 'undefined' && process.env && process.env[key]?.trim()) {
      return process.env[key]!.trim();
    }
  } catch {
    // Browser context without process.env
  }
  return fallback;
}

export const firebaseConfig = {
  apiKey: readEnv('VITE_FIREBASE_API_KEY', 'AIzaSyAXJWInVjffHTACdGVkKhA4SXQ6fWsg5ik'),
  authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN', 'wamamaye-a864f.firebaseapp.com'),
  projectId: readEnv('VITE_FIREBASE_PROJECT_ID', 'wamamaye-a864f'),
  storageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET', 'wamamaye-a864f.firebasestorage.app'),
  messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID', '120832484293'),
  appId: readEnv('VITE_FIREBASE_APP_ID', '1:120832484293:web:e74a776da37c5ceb4e61ac'),
  measurementId: readEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-PBG8V6WLSE')
};

export const firebaseDatabaseId: string = readEnv('VITE_FIREBASE_DATABASE_ID', '(default)');

export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db: Firestore =
  firebaseDatabaseId && firebaseDatabaseId !== '(default)'
    ? getFirestore(app, firebaseDatabaseId)
    : getFirestore(app);
export const auth: Auth = getAuth(app);
export const storage: FirebaseStorage = getStorage(app);

let analyticsInstance: Analytics | null = null;
export function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (analyticsInstance) return Promise.resolve(analyticsInstance);
  return isSupported()
    .then((supported) => {
      if (supported) {
        analyticsInstance = getAnalytics(app);
      }
      return analyticsInstance;
    })
    .catch(() => null);
}

if (typeof window !== 'undefined') {
  initFirebaseAnalytics().catch(() => {});
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function logFirestoreWarning(
  error: unknown,
  operationType: OperationType,
  path: string | null
): void {
  const msg = error instanceof Error ? error.message : String(error);
  console.warn(`[Firestore ${operationType}] (${path || 'unknown'}):`, msg);
}

export async function testConnection(): Promise<{ ok: boolean; message?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      try {
        const probeUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          firebaseConfig.projectId
        )}/databases/${encodeURIComponent(firebaseDatabaseId)}/documents/test/connection`;
        const resp = await fetch(probeUrl);
        if (resp.status === 404) {
          const text = await resp.text().catch(() => '');
          if (text.includes('does not exist')) {
            const detail = `Cloud Firestore database "${firebaseDatabaseId}" has not been created yet in project "${firebaseConfig.projectId}". Create it at https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore`;
            console.warn(detail);
            return { ok: false, message: detail };
          }
          // 404 document not found means the database exists and is reachable
          return { ok: true };
        }
        if (resp.status === 403) {
          const text = await resp.text().catch(() => '');
          if (text.includes('PERMISSION_DENIED') && text.includes('Missing or insufficient permissions')) {
            // Rules blocked test/connection, meaning Firestore IS live and enforcing rules
            return { ok: true };
          }
          const detail = `Cloud Firestore API is not enabled or access is denied on project "${firebaseConfig.projectId}".`;
          console.warn(detail);
          return { ok: false, message: detail };
        }
      } catch {
        // Network failure; fall through to configuration error
      }
      console.error('Please check your Firebase configuration.');
      return { ok: false, message: 'Firebase client is offline. Check project configuration.' };
    }
    if (msg.includes('Permission denied on the service')) {
      const detail = `Cloud Firestore API is not enabled yet on project "${firebaseConfig.projectId}". Enable Firestore Database in Firebase Console.`;
      console.warn(detail);
      return { ok: false, message: detail };
    }
    return { ok: true, message: msg };
  }
}

if (typeof window !== 'undefined') {
  testConnection().catch(() => {});
}
