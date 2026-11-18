import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  browserPopupRedirectResolver,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  setLogLevel,
  doc,
  getDoc,
  setDoc,
  collection,
  writeBatch,
  onSnapshot,
} from 'firebase/firestore';
import { Debtor, AppSettings, GoogleAccount, ClosedWeekRecord } from './types';
import { encryptData, decryptData, EncryptedPayload } from './crypto';
import { normalizeAppData } from './appData';

// Dynamically resolved Firebase credentials
const firebaseConfig = {
  apiKey:
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    'AIzaSyDpQ8ORO2s7087CD0oBY3EiRuhO20vgALY',
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    'rpp-guru-ai.firebaseapp.com',
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    'rpp-guru-ai',
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    'rpp-guru-ai.firebasestorage.app',
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||
    '979370833147',
  appId:
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
    '1:979370833147:web:2bf90d9c1fe769fa04ec5e',
  measurementId:
    process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || '',
};

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Auth & Google Provider
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

// Silence internal Firestore logs in console
setLogLevel('silent');

// Firestore initialization with auto long polling
let firestoreDb;
try {
  firestoreDb = initializeFirestore(app, {
    experimentalAutoDetectLongPolling: true,
  });
} catch {
  firestoreDb = getFirestore(app);
}
export const db = firestoreDb;

export const CACHED_USER_KEY = 'PAYLATER_CACHED_GOOGLE_USER';

/**
 * Get current authenticated user UID or cached offline UID
 */
export function getCurrentUserId(): string | null {
  if (auth.currentUser?.uid) {
    return auth.currentUser.uid;
  }
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(CACHED_USER_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.uid) return parsed.uid;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

/**
 * Get cached user object for instant offline-first rendering
 */
export function getCachedGoogleUser(): GoogleAccount | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CACHED_USER_KEY);
    if (raw) {
      return JSON.parse(raw) as GoogleAccount;
    }
  } catch {
    // fallback
  }
  return null;
}

/**
 * Sign in using Google Popup (Firebase Auth)
 */
export async function signInWithGoogle(): Promise<GoogleAccount> {
  try {
    const result = await signInWithPopup(
      auth,
      googleProvider,
      browserPopupRedirectResolver
    );
    const user = result.user;

    const account: GoogleAccount = {
      uid: user.uid,
      email: user.email || '',
      name: user.displayName || user.email?.split('@')[0] || 'Pengguna Google',
      avatarUrl: user.photoURL || undefined,
      isConnected: true,
      lastSyncTime: new Date().toISOString(),
    };

    if (typeof window !== 'undefined') {
      localStorage.setItem(CACHED_USER_KEY, JSON.stringify(account));
      window.dispatchEvent(new Event('paylater_auth_changed'));
    }

    return account;
  } catch (error: any) {
    if (
      error?.code === 'auth/popup-closed-by-user' ||
      error?.code === 'auth/cancelled-popup-request'
    ) {
      throw new Error('Login dibatalkan oleh pengguna.');
    }
    console.error('Firebase Google Sign-In error:', error);
    throw error;
  }
}

/**
 * Sign out from Firebase Auth and clear local session cache
 */
export async function logOutFromGoogle(): Promise<void> {
  try {
    await signOut(auth);
  } catch (err) {
    console.warn('Sign out warning:', err);
  } finally {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(CACHED_USER_KEY);
      window.dispatchEvent(new Event('paylater_auth_changed'));
    }
  }
}

/**
 * Realtime listener for Auth changes
 */
export function subscribeToAuthChanges(
  callback: (user: GoogleAccount | null) => void
): () => void {
  return onAuthStateChanged(auth, (firebaseUser: User | null) => {
    if (firebaseUser) {
      const account: GoogleAccount = {
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        name:
          firebaseUser.displayName ||
          firebaseUser.email?.split('@')[0] ||
          'Pengguna Google',
        avatarUrl: firebaseUser.photoURL || undefined,
        isConnected: true,
        lastSyncTime: new Date().toISOString(),
      };
      if (typeof window !== 'undefined') {
        localStorage.setItem(CACHED_USER_KEY, JSON.stringify(account));
      }
      callback(account);
    } else {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(CACHED_USER_KEY);
      }
      callback(null);
    }
  });
}

/**
 * Cloud Sync to Firestore under strictly user-isolated path:
 * /users/{userId}/data/debtors (conforming to firestore.rules)
 */
export async function syncDebtorsToFirestore(
  uid: string,
  debtors: Debtor[],
  closedWeeks: ClosedWeekRecord[],
  isEncrypted: boolean = false,
  passphrase: string | null = null
): Promise<{ success: boolean; syncTime: string }> {
  if (!uid) throw new Error('Pengguna belum login.');

  const syncTime = new Date().toISOString();
  const payload = { version: 2 as const, debtors, closedWeeks };

  let payloadData: any = payload;
  if (isEncrypted && passphrase) {
    payloadData = await encryptData(payload, passphrase);
  }

  // 1. Save master aggregate document under /users/{uid}/data/debtors
  const dataDocRef = doc(db, 'users', uid, 'data', 'debtors');
  await setDoc(
    dataDocRef,
    {
      data: payloadData,
      isEncrypted: !!isEncrypted,
      updatedAt: syncTime,
      count: Array.isArray(debtors) ? debtors.length : 0,
      version: 2,
      client:
        typeof navigator !== 'undefined'
          ? navigator.userAgent.substring(0, 50)
          : 'web-client',
    },
    { merge: true }
  );

  // 2. If not encrypted, also synchronize individual debtor documents for granular view
  if (!isEncrypted && Array.isArray(debtors) && debtors.length > 0) {
    try {
      const batch = writeBatch(db);
      // Batch up to 400 documents to stay well within Firestore limit of 500
      const slice = debtors.slice(0, 400);
      slice.forEach((debtor) => {
        const debtorDocRef = doc(db, 'users', uid, 'debtors', debtor.id);
        batch.set(debtorDocRef, { ...debtor, syncedAt: syncTime }, { merge: true });
      });
      await batch.commit();
    } catch (batchErr) {
      console.warn('Batch write notice:', batchErr);
    }
  }

  return { success: true, syncTime };
}

/**
 * Fetch full app payload (debtors + closed weeks) from Firestore under
 * /users/{userId}/data/debtors. Dokumen lama berbentuk Debtor[] (v1)
 * otomatis dinormalkan ke payload v2.
 */
export async function fetchAppDataFromFirestore(
  uid: string,
  passphrase: string | null = null
): Promise<{
  debtors: Debtor[];
  closedWeeks: ClosedWeekRecord[];
  isEncrypted: boolean;
  updatedAt: string | null;
} | null> {
  if (!uid) return null;

  try {
    const dataDocRef = doc(db, 'users', uid, 'data', 'debtors');
    const docSnap = await getDoc(dataDocRef);

    if (!docSnap.exists()) {
      return null;
    }

    const docData = docSnap.data();
    const isEncrypted = !!docData.isEncrypted;
    const updatedAt = docData.updatedAt || null;

    if (isEncrypted) {
      if (!passphrase) {
        // Vault is locked, requires passphrase
        return {
          debtors: [],
          closedWeeks: [],
          isEncrypted: true,
          updatedAt,
        };
      }
      const decrypted = await decryptData<unknown>(
        docData.data as EncryptedPayload,
        passphrase
      );
      const normalized = normalizeAppData(decrypted);
      return {
        debtors: normalized.debtors,
        closedWeeks: normalized.closedWeeks,
        isEncrypted: true,
        updatedAt,
      };
    }

    const normalized = normalizeAppData(docData.data);
    return {
      debtors: normalized.debtors,
      closedWeeks: normalized.closedWeeks,
      isEncrypted: false,
      updatedAt,
    };
  } catch (error) {
    console.warn('Error fetching app data from Firestore:', error);
    return null;
  }
}

/**
 * Save settings to Firestore under /users/{userId}/settings/config
 */
export async function syncSettingsToFirestore(
  uid: string,
  settings: AppSettings
): Promise<void> {
  if (!uid) return;
  try {
    const settingsDocRef = doc(db, 'users', uid, 'settings', 'config');
    await setDoc(
      settingsDocRef,
      {
        storeName: settings.storeName,
        ownerName: settings.ownerName,
        fontChoice: settings.fontChoice,
        colorPalette: settings.colorPalette,
        themeMode: settings.themeMode,
        autoSyncEnabled: settings.autoSyncEnabled,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Error syncing settings to Firestore:', err);
  }
}

/**
 * Fetch settings from Firestore under /users/{userId}/settings/config
 */
export async function fetchSettingsFromFirestore(
  uid: string
): Promise<Partial<AppSettings> | null> {
  if (!uid) return null;
  try {
    const settingsDocRef = doc(db, 'users', uid, 'settings', 'config');
    const snap = await getDoc(settingsDocRef);
    if (snap.exists()) {
      return snap.data() as Partial<AppSettings>;
    }
  } catch (err) {
    console.warn('Error fetching settings from Firestore:', err);
  }
  return null;
}

