import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  browserPopupRedirectResolver,
  signOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  setLogLevel,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { Debtor, AppSettings, GoogleAccount, ClosedWeekRecord, AppDataPayload } from './types';
import { encryptData, decryptData } from './crypto';
import type { EncryptedPayload } from './crypto';
import { normalizeAppData } from './appData';

// Firebase credentials must come from the environment. Never ship a fallback
// project: that would silently store users' ledgers in someone else's project.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || '',
};

export const FIREBASE_NOT_CONFIGURED_MESSAGE =
  'Firebase belum dikonfigurasi. Isi variabel NEXT_PUBLIC_FIREBASE_* pada .env.local.';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (isFirebaseConfigured) {
  const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
  authInstance = getAuth(app);

  // Silence internal Firestore logs in console
  setLogLevel('silent');

  try {
    dbInstance = initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    dbInstance = getFirestore(app);
  }
}

export const auth = authInstance;
export const db = dbInstance;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

function requireDb(): Firestore {
  if (!db) throw new Error(FIREBASE_NOT_CONFIGURED_MESSAGE);
  return db;
}

export const CACHED_USER_KEY = 'PAYLATER_CACHED_GOOGLE_USER';

/**
 * Get current authenticated user UID or cached offline UID
 */
export function getCurrentUserId(): string | null {
  // Without Firebase config there is no account to sync to; cached credentials
  // from an older build must not make the app pretend cloud sync is available.
  if (!isFirebaseConfigured) return null;
  if (auth?.currentUser?.uid) {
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
  if (typeof window === 'undefined' || !isFirebaseConfigured) return null;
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
  if (!auth) {
    throw new Error(FIREBASE_NOT_CONFIGURED_MESSAGE);
  }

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
    if (auth) await signOut(auth);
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
  if (!auth) {
    callback(null);
    return () => {};
  }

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
  const firestore = requireDb();

  const syncTime = new Date().toISOString();
  const payload: AppDataPayload = { version: 2, debtors, closedWeeks };

  let payloadData: unknown = payload;
  if (isEncrypted) {
    if (!passphrase) {
      throw new Error('Vault terkunci: kata sandi E2EE diperlukan untuk sinkronisasi.');
    }
    payloadData = await encryptData(payload, passphrase);
  }

  // 1. Save master aggregate document under /users/{uid}/data/debtors
  const dataDocRef = doc(firestore, 'users', uid, 'data', 'debtors');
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

  // 2. Encrypted mode must not leave plaintext debtor documents behind. Remove
  // any granular docs written before E2EE was enabled.
  if (isEncrypted) {
    try {
      const existingSnap = await getDocs(collection(firestore, 'users', uid, 'debtors'));
      for (let i = 0; i < existingSnap.docs.length; i += 400) {
        const deleteBatch = writeBatch(firestore);
        for (const stale of existingSnap.docs.slice(i, i + 400)) {
          deleteBatch.delete(stale.ref);
        }
        await deleteBatch.commit();
      }
    } catch (cleanupErr) {
      console.warn('Encrypted sync cleanup notice:', cleanupErr);
    }
  }

  // 3. If not encrypted, also synchronize individual debtor documents for granular view
  if (!isEncrypted && Array.isArray(debtors)) {
    try {
      // Upsert in batches to stay within the Firestore limit of 500 writes
      for (let i = 0; i < debtors.length; i += 400) {
        const batch = writeBatch(firestore);
        for (const debtor of debtors.slice(i, i + 400)) {
          const debtorDocRef = doc(firestore, 'users', uid, 'debtors', debtor.id);
          batch.set(debtorDocRef, { ...debtor, syncedAt: syncTime }, { merge: true });
        }
        await batch.commit();
      }

      // Remove granular documents that no longer exist locally
      const existingSnap = await getDocs(collection(firestore, 'users', uid, 'debtors'));
      const incomingIds = new Set(debtors.map((debtor) => debtor.id));
      const staleDocs = existingSnap.docs.filter((snap) => !incomingIds.has(snap.id));
      for (let i = 0; i < staleDocs.length; i += 400) {
        const deleteBatch = writeBatch(firestore);
        for (const stale of staleDocs.slice(i, i + 400)) {
          deleteBatch.delete(stale.ref);
        }
        await deleteBatch.commit();
      }
    } catch (batchErr) {
      console.warn('Batch write notice:', batchErr);
    }
  }

  return { success: true, syncTime };
}

export interface CloudSyncSnapshot {
  exists: boolean;
  updatedAt: string | null;
  isEncrypted: boolean;
  count: number | null;
}

/**
 * Cheap metadata read (no decryption) used for conflict detection.
 */
export async function fetchCloudSyncSnapshot(uid: string): Promise<CloudSyncSnapshot | null> {
  if (!uid) return null;
  try {
    const firestore = requireDb();
    const snap = await getDoc(doc(firestore, 'users', uid, 'data', 'debtors'));
    if (!snap.exists()) {
      return { exists: false, updatedAt: null, isEncrypted: false, count: null };
    }
    const docData = snap.data();
    return {
      exists: true,
      updatedAt: docData.updatedAt || null,
      isEncrypted: !!docData.isEncrypted,
      count: typeof docData.count === 'number' ? docData.count : null,
    };
  } catch (error) {
    console.warn('Error reading cloud sync metadata:', error);
    return null;
  }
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
    const firestore = requireDb();
    const dataDocRef = doc(firestore, 'users', uid, 'data', 'debtors');
    const docSnap = await getDoc(dataDocRef);

    if (!docSnap.exists()) {
      return null;
    }

    const docData = docSnap.data();
    const isEncrypted = !!docData.isEncrypted;
    const updatedAt = docData.updatedAt || null;

    if (isEncrypted) {
      if (!passphrase) {
        // Cannot decrypt: returning an empty ledger would look like a valid
        // empty backup and could wipe local data on restore.
        return null;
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
  if (!uid || !db) return;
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
  if (!uid || !db) return null;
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

