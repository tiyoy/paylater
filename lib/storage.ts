import { Debtor, SyncState, AppSettings, AppDataPayload, ClosedWeekRecord } from './types';
import { INITIAL_DEBTORS_DATA } from './seedData';
import { EncryptedPayload, encryptData, decryptData } from './crypto';
import { normalizeAppData } from './appData';
import {
  getCurrentUserId,
  syncDebtorsToFirestore,
  fetchAppDataFromFirestore,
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

/** Payload v2 untuk data seed awal */
export const SEED_PAYLOAD: AppDataPayload = {
  version: 2,
  debtors: INITIAL_DEBTORS_DATA,
  closedWeeks: [],
};

function buildPayload(debtors: Debtor[], closedWeeks: ClosedWeekRecord[]): AppDataPayload {
  return { version: 2, debtors, closedWeeks };
}

export function getSessionPassphrase(): string | null {
  return sessionPassphrase;
}

export function setSessionPassphrase(pass: string | null): void {
  sessionPassphrase = pass;
}

/**
 * Loads app data (debtors + closed weeks) from localStorage or initial seed.
 * Membaca bentuk lama (Debtor[]) maupun baru (AppDataPayload) via normalizeAppData.
 */
export async function loadInitialData(): Promise<{
  debtors: Debtor[];
  closedWeeks: ClosedWeekRecord[];
  isE2EE: boolean;
  isLocked: boolean;
}> {
  if (typeof window === 'undefined') {
    return { debtors: SEED_PAYLOAD.debtors, closedWeeks: [], isE2EE: false, isLocked: false };
  }

  try {
    const e2eeSetting = localStorage.getItem(E2EE_SETTINGS_KEY);
    const hasE2EE = e2eeSetting === 'true';

    if (hasE2EE) {
      const encryptedRaw = localStorage.getItem(E2EE_STORAGE_KEY);
      if (encryptedRaw) {
        if (!sessionPassphrase) {
          // Locked state - awaiting user passphrase
          return { debtors: [], closedWeeks: [], isE2EE: true, isLocked: true };
        }
        try {
          const payload = JSON.parse(encryptedRaw) as EncryptedPayload;
          const decrypted = await decryptData<unknown>(payload, sessionPassphrase);
          const normalized = normalizeAppData(decrypted);
          if (normalized.debtors.length > 0) {
            return { debtors: normalized.debtors, closedWeeks: normalized.closedWeeks, isE2EE: true, isLocked: false };
          }
          return { debtors: SEED_PAYLOAD.debtors, closedWeeks: [], isE2EE: true, isLocked: false };
        } catch {
          return { debtors: [], closedWeeks: [], isE2EE: true, isLocked: true };
        }
      }
    }

    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const normalized = normalizeAppData(parsed);
      if (normalized.debtors.length > 0) {
        // Migrasi persisten: bentuk lama (Debtor[]) langsung ditulis ulang sebagai payload V2
        if (Array.isArray(parsed)) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        }
        return { debtors: normalized.debtors, closedWeeks: normalized.closedWeeks, isE2EE: false, isLocked: false };
      }
    }

    // Default to the photo seed data
    await saveAppData(SEED_PAYLOAD.debtors, SEED_PAYLOAD.closedWeeks);
    return { debtors: SEED_PAYLOAD.debtors, closedWeeks: [], isE2EE: false, isLocked: false };
  } catch (err) {
    console.error('Error loading data from localStorage:', err);
    return { debtors: SEED_PAYLOAD.debtors, closedWeeks: [], isE2EE: false, isLocked: false };
  }
}

/**
 * Saves the full app payload (debtors + closed weeks) locally,
 * encrypting the whole payload when E2EE is enabled.
 */
export async function saveAppData(debtors: Debtor[], closedWeeks: ClosedWeekRecord[]): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  try {
    const e2eeSetting = localStorage.getItem(E2EE_SETTINGS_KEY);
    const isE2EE = e2eeSetting === 'true';
    const payload = buildPayload(debtors, closedWeeks);

    if (isE2EE && sessionPassphrase) {
      const encryptedPayload = await encryptData(payload, sessionPassphrase);
      localStorage.setItem(E2EE_STORAGE_KEY, JSON.stringify(encryptedPayload));
      // Remove plain text data for security
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    }
    return true;
  } catch (err) {
    console.error('Error saving app data locally:', err);
    return false;
  }
}

/**
 * Triggers asynchronous background Cloud Sync to Firestore or API fallback
 */
export async function syncWithCloud(
  debtors: Debtor[],
  closedWeeks: ClosedWeekRecord[],
  onStatusChange?: (status: SyncState, time?: string) => void
): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  onStatusChange?.('syncing');

  try {
    const e2eeSetting = localStorage.getItem(E2EE_SETTINGS_KEY);
    const isEncrypted = e2eeSetting === 'true';
    const uid = getCurrentUserId();
    const payload = buildPayload(debtors, closedWeeks);
    let syncTime = new Date().toISOString();

    if (uid) {
      // Direct Firestore synchronization strictly adhering to firestore.rules
      const result = await syncDebtorsToFirestore(
        uid,
        debtors,
        closedWeeks,
        isEncrypted,
        sessionPassphrase
      );
      syncTime = result.syncTime;

      // Also persist app settings to Firestore
      const settings = loadAppSettings();
      syncSettingsToFirestore(uid, settings).catch(() => {});
    } else {
      // Fallback: local endpoint sync if not signed in to Firebase
      let payloadData: unknown = payload;
      if (isEncrypted && sessionPassphrase) {
        payloadData = await encryptData(payload, sessionPassphrase);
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
 * Restore full app payload from Firestore Cloud
 */
export async function restoreFromCloud(): Promise<AppDataPayload | null> {
  if (typeof window === 'undefined') return null;
  const uid = getCurrentUserId();
  if (!uid) return null;

  try {
    const cloudData = await fetchAppDataFromFirestore(uid, sessionPassphrase);
    if (cloudData && Array.isArray(cloudData.debtors) && cloudData.debtors.length > 0) {
      await saveAppData(cloudData.debtors, cloudData.closedWeeks);
      if (cloudData.updatedAt) {
        localStorage.setItem(LAST_SYNC_KEY, cloudData.updatedAt);
      }
      return { version: 2, debtors: cloudData.debtors, closedWeeks: cloudData.closedWeeks };
    }
  } catch (err) {
    console.warn('Gagal memulihkan data dari cloud:', err);
  }
  return null;
}

/**
 * Enable E2EE with new passphrase
 */
export async function enableE2EE(
  passphrase: string,
  debtors: Debtor[],
  closedWeeks: ClosedWeekRecord[]
): Promise<boolean> {
  if (typeof window === 'undefined' || !passphrase) return false;
  sessionPassphrase = passphrase;
  localStorage.setItem(E2EE_SETTINGS_KEY, 'true');
  await saveAppData(debtors, closedWeeks);
  return true;
}

/**
 * Disable E2EE
 */
export async function disableE2EE(
  debtors: Debtor[],
  closedWeeks: ClosedWeekRecord[]
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  sessionPassphrase = null;
  localStorage.removeItem(E2EE_SETTINGS_KEY);
  localStorage.removeItem(E2EE_STORAGE_KEY);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(buildPayload(debtors, closedWeeks)));
  return true;
}

/**
 * Unlock vault with passphrase
 */
export async function unlockVault(passphrase: string): Promise<{
  success: boolean;
  debtors?: Debtor[];
  closedWeeks?: ClosedWeekRecord[];
  error?: string;
}> {
  try {
    const encryptedRaw = localStorage.getItem(E2EE_STORAGE_KEY);
    if (!encryptedRaw) {
      return { success: false, error: 'Tidak ada data terenkripsi yang ditemukan.' };
    }
    const payload = JSON.parse(encryptedRaw) as EncryptedPayload;
    const decrypted = await decryptData<unknown>(payload, passphrase);
    const normalized = normalizeAppData(decrypted);
    sessionPassphrase = passphrase;
    return { success: true, debtors: normalized.debtors, closedWeeks: normalized.closedWeeks };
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
    await decryptData<unknown>(payload, passphrase);
    sessionPassphrase = passphrase;
    return true;
  } catch {
    return false;
  }
}

/**
 * Reset data back to initial seed data from photo
 */
export function resetToSeedData(): AppDataPayload {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(E2EE_SETTINGS_KEY);
    localStorage.removeItem(E2EE_STORAGE_KEY);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_PAYLOAD));
  }
  sessionPassphrase = null;
  return SEED_PAYLOAD;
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

export function clearAllData(): AppDataPayload {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(E2EE_SETTINGS_KEY);
    localStorage.removeItem(E2EE_STORAGE_KEY);
  }
  sessionPassphrase = null;
  return { version: 2, debtors: [], closedWeeks: [] };
}
