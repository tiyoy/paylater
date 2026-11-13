import { Debtor, SyncState, AppSettings } from './types';
import { INITIAL_DEBTORS_DATA } from './seedData';
import { EncryptedPayload, encryptData, decryptData } from './crypto';
import {
  getCurrentUserId,
  syncDebtorsToFirestore,
  fetchDebtorsFromFirestore,
  syncSettingsToFirestore,
  fetchSettingsFromFirestore,
  getCachedGoogleUser,
} from './firebase';
import { applyFontChoiceToDOM, normalizeFontChoice } from './fonts';

const STORAGE_KEY = 'PAYLATER_DATA_V1';
const E2EE_STORAGE_KEY = 'PAYLATER_E2EE_DATA';
const E2EE_SETTINGS_KEY = 'PAYLATER_E2EE_SETTINGS';
const LAST_SYNC_KEY = 'PAYLATER_LAST_SYNC';

export interface StorageState {
  debtors: Debtor[];
  isE2EE: boolean;
  isLocked: boolean;
  lastSyncTime: string | null;
  syncState: SyncState;
}

// Session-only in-memory encryption key cache
let sessionPassphrase: string | null = null;

export function getSessionPassphrase(): string | null {
  return sessionPassphrase;
}

export function setSessionPassphrase(pass: string | null): void {
  sessionPassphrase = pass;
}

/**
 * Loads debtor data from localStorage or initial seed
 */
export async function loadInitialData(): Promise<{
  debtors: Debtor[];
  isE2EE: boolean;
  isLocked: boolean;
}> {
  if (typeof window === 'undefined') {
    return { debtors: INITIAL_DEBTORS_DATA, isE2EE: false, isLocked: false };
  }

  try {
    const e2eeSetting = localStorage.getItem(E2EE_SETTINGS_KEY);
    const hasE2EE = e2eeSetting === 'true';

    if (hasE2EE) {
      const encryptedRaw = localStorage.getItem(E2EE_STORAGE_KEY);
      if (encryptedRaw) {
        if (!sessionPassphrase) {
          // Locked state - awaiting user passphrase
          return { debtors: [], isE2EE: true, isLocked: true };
        }
        try {
          const payload = JSON.parse(encryptedRaw) as EncryptedPayload;
          const decrypted = await decryptData<Debtor[]>(payload, sessionPassphrase);
          return { debtors: decrypted || [], isE2EE: true, isLocked: false };
        } catch {
          return { debtors: [], isE2EE: true, isLocked: true };
        }
      }
    }

    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { debtors: parsed, isE2EE: false, isLocked: false };
      }
    }

    // Default to the photo seed data
    saveDebtorsLocally(INITIAL_DEBTORS_DATA);
    return { debtors: INITIAL_DEBTORS_DATA, isE2EE: false, isLocked: false };
  } catch (err) {
    console.error('Error loading data from localStorage:', err);
    return { debtors: INITIAL_DEBTORS_DATA, isE2EE: false, isLocked: false };
  }
}

/**
 * Saves debtors locally and handles encryption if enabled
 */
export async function saveDebtorsLocally(debtors: Debtor[]): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  try {
    const e2eeSetting = localStorage.getItem(E2EE_SETTINGS_KEY);
    const isE2EE = e2eeSetting === 'true';

    if (isE2EE && sessionPassphrase) {
      const encryptedPayload = await encryptData(debtors, sessionPassphrase);
      localStorage.setItem(E2EE_STORAGE_KEY, JSON.stringify(encryptedPayload));
      // Remove plain text data for security
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(debtors));
    }
    return true;
  } catch (err) {
    console.error('Error saving debtors locally:', err);
    return false;
  }
}

/**
 * Triggers asynchronous background Cloud Sync to Firestore or API fallback
 */
export async function syncWithCloud(
  debtors: Debtor[],
  onStatusChange?: (status: SyncState, time?: string) => void
): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  onStatusChange?.('syncing');

  try {
    const e2eeSetting = localStorage.getItem(E2EE_SETTINGS_KEY);
    const isEncrypted = e2eeSetting === 'true';
    const uid = getCurrentUserId();
    let syncTime = new Date().toISOString();

    if (uid) {
      // Direct Firestore synchronization strictly adhering to firestore.rules
      const result = await syncDebtorsToFirestore(
        uid,
        debtors,
        isEncrypted,
        sessionPassphrase
      );
      syncTime = result.syncTime;

      // Also persist app settings to Firestore
      const settings = loadAppSettings();
      syncSettingsToFirestore(uid, settings).catch(() => {});
    } else {
      // Fallback: local endpoint sync if not signed in to Firebase
      let payloadData: unknown = debtors;
      if (isEncrypted && sessionPassphrase) {
        payloadData = await encryptData(debtors, sessionPassphrase);
      }

      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: payloadData,
          isEncrypted,
          deviceId: navigator.userAgent.substring(0, 30),
        }),
      });

      if (!res.ok) throw new Error('Cloud sync server error');
      const result = await res.json();
      syncTime = result.syncMeta?.lastSyncTime || syncTime;
    }

    localStorage.setItem(LAST_SYNC_KEY, syncTime);
    onStatusChange?.('synced', syncTime);
    return true;
  } catch (err) {
    console.warn('Cloud sync error (will retry automatically):', err);
    onStatusChange?.(navigator.onLine ? 'pending' : 'offline');
    return false;
  }
}

/**
 * Restore debtors from Firestore Cloud
 */
export async function restoreFromCloud(): Promise<Debtor[] | null> {
  if (typeof window === 'undefined') return null;
  const uid = getCurrentUserId();
  if (!uid) return null;

  try {
    const cloudData = await fetchDebtorsFromFirestore(uid, sessionPassphrase);
    if (cloudData && Array.isArray(cloudData.debtors) && cloudData.debtors.length > 0) {
      await saveDebtorsLocally(cloudData.debtors);
      if (cloudData.updatedAt) {
        localStorage.setItem(LAST_SYNC_KEY, cloudData.updatedAt);
      }
      return cloudData.debtors;
    }
  } catch (err) {
    console.warn('Gagal memulihkan data dari cloud:', err);
  }
  return null;
}

/**
 * Enable E2EE with new passphrase
 */
export async function enableE2EE(passphrase: string, currentDebtors: Debtor[]): Promise<boolean> {
  if (typeof window === 'undefined' || !passphrase) return false;
  sessionPassphrase = passphrase;
  localStorage.setItem(E2EE_SETTINGS_KEY, 'true');
  await saveDebtorsLocally(currentDebtors);
  return true;
}

/**
 * Disable E2EE
 */
export async function disableE2EE(currentDebtors: Debtor[]): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  sessionPassphrase = null;
  localStorage.removeItem(E2EE_SETTINGS_KEY);
  localStorage.removeItem(E2EE_STORAGE_KEY);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(currentDebtors));
  return true;
}

/**
 * Unlock vault with passphrase
 */
export async function unlockVault(passphrase: string): Promise<{ success: boolean; debtors?: Debtor[]; error?: string }> {
  try {
    const encryptedRaw = localStorage.getItem(E2EE_STORAGE_KEY);
    if (!encryptedRaw) {
      return { success: false, error: 'Tidak ada data terenkripsi yang ditemukan.' };
    }
    const payload = JSON.parse(encryptedRaw) as EncryptedPayload;
    const decrypted = await decryptData<Debtor[]>(payload, passphrase);
    sessionPassphrase = passphrase;
    return { success: true, debtors: decrypted };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Kata sandi salah atau dekripsi gagal.',
    };
  }
}

/**
 * Returns true if E2EE vault is configured (passphrase set) on this device
 */
export function isE2EEEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(E2EE_SETTINGS_KEY) === 'true';
}

/**
 * Verifies a passphrase against the stored encrypted vault without mutating data
 */
export async function verifyE2EEPassphrase(passphrase: string): Promise<boolean> {
  if (typeof window === 'undefined' || !passphrase) return false;
  const encryptedRaw = localStorage.getItem(E2EE_STORAGE_KEY);
  if (!encryptedRaw) return false;

  try {
    const payload = JSON.parse(encryptedRaw) as EncryptedPayload;
    await decryptData<Debtor[]>(payload, passphrase);
    sessionPassphrase = passphrase;
    return true;
  } catch {
    return false;
  }
}

/**
 * Reset data back to initial seed data from photo
 */
export function resetToSeedData(): Debtor[] {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(E2EE_SETTINGS_KEY);
    localStorage.removeItem(E2EE_STORAGE_KEY);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DEBTORS_DATA));
  }
  sessionPassphrase = null;
  return INITIAL_DEBTORS_DATA;
}

export const SETTINGS_STORAGE_KEY = 'PAYLATER_APP_SETTINGS_V1';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  storeName: 'PayLater Kantin',
  ownerName: 'Kasir / Pengelola',
  fontChoice: 'default',
  colorPalette: 'emerald',
  themeMode: 'system',
  googleUser: null,
  autoSyncEnabled: true,
};

export function loadAppSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_APP_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    const cachedUser = getCachedGoogleUser();
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_APP_SETTINGS,
        ...parsed,
        fontChoice: normalizeFontChoice(parsed.fontChoice),
        googleUser: cachedUser || parsed.googleUser || null,
      };
    }
    if (cachedUser) {
      return { ...DEFAULT_APP_SETTINGS, googleUser: cachedUser };
    }
  } catch {
    // fallback
  }
  return DEFAULT_APP_SETTINGS;
}

export function saveAppSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  applyAppSettingsToDOM(settings);

  const uid = getCurrentUserId();
  if (uid) {
    syncSettingsToFirestore(uid, settings).catch(() => {});
  }
}

export function resolveThemeMode(mode: 'light' | 'dark' | 'system'): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'dark';
  if (mode === 'system') {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return mode;
}

export function initSystemThemeWatcher(onThemeChange?: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const listener = () => {
    const settings = loadAppSettings();
    if (settings.themeMode === 'system') {
      applyAppSettingsToDOM(settings);
      onThemeChange?.();
    }
  };
  mediaQuery.addEventListener('change', listener);
  return () => {
    mediaQuery.removeEventListener('change', listener);
  };
}

export function applyAppSettingsToDOM(settings: AppSettings): void {
  if (typeof document === 'undefined') return;
  applyFontChoiceToDOM(settings.fontChoice);
  document.documentElement.setAttribute('data-theme', settings.colorPalette);

  const resolved = resolveThemeMode(settings.themeMode);
  document.documentElement.classList.remove('light', 'dark');
  document.documentElement.classList.add(resolved);
  document.documentElement.setAttribute('data-theme-mode', resolved);
  document.documentElement.style.colorScheme = resolved;

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', resolved === 'dark' ? '#0f172a' : '#f8fafc');
  }
}

export function clearAllData(): Debtor[] {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(E2EE_SETTINGS_KEY);
    localStorage.removeItem(E2EE_STORAGE_KEY);
  }
  sessionPassphrase = null;
  return [];
}
