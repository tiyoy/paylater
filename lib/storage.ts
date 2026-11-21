import type {
  AppDataPayload,
  AppSettings,
  ClosedWeekRecord,
  ColorPalette,
  Debtor,
  SyncState,
  ThemeMode,
} from './types';
import { INITIAL_DEBTORS_DATA } from './seedData';
import { encryptData, decryptData } from './crypto';
import type { EncryptedPayload } from './crypto';
import { normalizeAppData } from './appData';
import {
  getCurrentUserId,
  syncDebtorsToFirestore,
  fetchAppDataFromFirestore,
  fetchCloudSyncSnapshot,
  syncSettingsToFirestore,
  fetchSettingsFromFirestore,
  getCachedGoogleUser,
  isFirebaseConfigured,
} from './firebase';
import { applyFontChoiceToDOM, normalizeFontChoice } from './fonts';

const STORAGE_KEY = 'PAYLATER_DATA_V1';
const E2EE_STORAGE_KEY = 'PAYLATER_E2EE_DATA';
const E2EE_SETTINGS_KEY = 'PAYLATER_E2EE_SETTINGS';
const LAST_SYNC_KEY = 'PAYLATER_LAST_SYNC';
const LOCAL_REVISION_KEY = 'PAYLATER_LOCAL_REVISION';

// A cloud timestamp newer than our local revision by more than this tolerance
// means another device wrote data after us, so we must not overwrite it.
const CLOUD_CONFLICT_TOLERANCE_MS = 10_000;

export interface StorageState {
  debtors: Debtor[];
  isE2EE: boolean;
  isLocked: boolean;
  lastSyncTime: string | null;
  syncState: SyncState;
}

export type DataSource = 'seed' | 'local' | 'encrypted';

export interface InitialDataResult {
  debtors: Debtor[];
  closedWeeks: ClosedWeekRecord[];
  isE2EE: boolean;
  isLocked: boolean;
  source: DataSource;
}

export type RestoreCloudResult =
  | { success: true; payload: AppDataPayload }
  | { success: false; error: string };

/** Payload v2 untuk data seed awal */
export const SEED_PAYLOAD: AppDataPayload = {
  version: 2,
  debtors: INITIAL_DEBTORS_DATA,
  closedWeeks: [],
};

function buildPayload(debtors: Debtor[], closedWeeks: ClosedWeekRecord[]): AppDataPayload {
  return { version: 2, debtors, closedWeeks };
}

// Session-only in-memory encryption key cache
let sessionPassphrase: string | null = null;
// True while an E2EE vault exists but has not been unlocked in this session.
let vaultLocked = false;

export function getSessionPassphrase(): string | null {
  return sessionPassphrase;
}

export function setSessionPassphrase(pass: string | null): void {
  sessionPassphrase = pass;
  if (pass) vaultLocked = false;
}

export function isVaultLocked(): boolean {
  return vaultLocked;
}

/**
 * Loads app data (debtors + closed weeks) from localStorage or initial seed.
 * `source` tells callers whether the ledger is generic demo seed data, which
 * must never be pushed over an existing cloud backup.
 * Bentuk lama (Debtor[]) maupun baru (AppDataPayload) dinormalkan ke v2.
 */
export async function loadInitialData(): Promise<InitialDataResult> {
  if (typeof window === 'undefined') {
    return {
      debtors: SEED_PAYLOAD.debtors,
      closedWeeks: [],
      isE2EE: false,
      isLocked: false,
      source: 'seed',
    };
  }

  try {
    const e2eeSetting = localStorage.getItem(E2EE_SETTINGS_KEY);
    const hasE2EE = e2eeSetting === 'true';

    if (hasE2EE) {
      const encryptedRaw = localStorage.getItem(E2EE_STORAGE_KEY);
      if (encryptedRaw) {
        if (!sessionPassphrase) {
          // Locked state - awaiting user passphrase
          vaultLocked = true;
          return {
            debtors: [],
            closedWeeks: [],
            isE2EE: true,
            isLocked: true,
            source: 'encrypted',
          };
        }
        try {
          const payload = JSON.parse(encryptedRaw) as EncryptedPayload;
          const decrypted = await decryptData<unknown>(payload, sessionPassphrase);
          const normalized = normalizeAppData(decrypted);
          vaultLocked = false;
          // Plaintext copy must never coexist with an encrypted vault.
          localStorage.removeItem(STORAGE_KEY);
          return {
            debtors: normalized.debtors,
            closedWeeks: normalized.closedWeeks,
            isE2EE: true,
            isLocked: false,
            source: 'encrypted',
          };
        } catch {
          vaultLocked = true;
          return {
            debtors: [],
            closedWeeks: [],
            isE2EE: true,
            isLocked: true,
            source: 'encrypted',
          };
        }
      }

      // E2EE flag without any encrypted payload: repair the inconsistent flag so
      // the app does not pretend data is encrypted (or get stuck locked).
      console.warn('E2EE flag found without an encrypted vault; disabling E2EE flag.');
      localStorage.removeItem(E2EE_SETTINGS_KEY);
    }

    vaultLocked = false;

    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw);
      const isPayload =
        Array.isArray(parsed) ||
        (parsed !== null &&
          typeof parsed === 'object' &&
          Array.isArray((parsed as { debtors?: unknown }).debtors));

      if (isPayload) {
        const normalized = normalizeAppData(parsed);
        // Migrasi persisten: bentuk lama (Debtor[]) langsung ditulis ulang V2.
        if (Array.isArray(parsed)) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        }
        // Empty array/payload is a valid, intentional state (user cleared data).
        return {
          debtors: normalized.debtors,
          closedWeeks: normalized.closedWeeks,
          isE2EE: false,
          isLocked: false,
          source: 'local',
        };
      }
    }

    // Default to the photo seed data (first run only)
    await saveAppData(SEED_PAYLOAD.debtors, SEED_PAYLOAD.closedWeeks);
    return {
      debtors: SEED_PAYLOAD.debtors,
      closedWeeks: [],
      isE2EE: false,
      isLocked: false,
      source: 'seed',
    };
  } catch (err) {
    console.error('Error loading data from localStorage:', err);
    vaultLocked = false;
    return {
      debtors: SEED_PAYLOAD.debtors,
      closedWeeks: [],
      isE2EE: false,
      isLocked: false,
      source: 'seed',
    };
  }
}

let saveQueue: Promise<boolean> = Promise.resolve(true);

/**
 * Saves the full app payload (debtors + closed weeks) locally, encrypting the
 * whole payload when E2EE is enabled.
 * Writes are serialized so async encryption of an older snapshot can never
 * overwrite a newer one. Returns false (and writes nothing) when the vault is
 * locked, so plaintext is never persisted while E2EE is active.
 */
export function saveAppData(
  debtors: Debtor[],
  closedWeeks: ClosedWeekRecord[],
  options?: { revision?: string }
): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);

  const write = async (): Promise<boolean> => {
    try {
      const e2eeSetting = localStorage.getItem(E2EE_SETTINGS_KEY);
      const isE2EE = e2eeSetting === 'true';
      const payload = buildPayload(debtors, closedWeeks);

      if (isE2EE) {
        if (!sessionPassphrase) {
          console.warn('Refusing to persist plaintext data while the E2EE vault is locked.');
          return false;
        }
        const encryptedPayload = await encryptData(payload, sessionPassphrase);
        localStorage.setItem(E2EE_STORAGE_KEY, JSON.stringify(encryptedPayload));
        // Remove plain text data for security
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        localStorage.removeItem(E2EE_STORAGE_KEY);
      }

      localStorage.setItem(
        LOCAL_REVISION_KEY,
        options?.revision ?? new Date().toISOString()
      );
      return true;
    } catch (err) {
      console.error('Error saving app data locally:', err);
      return false;
    }
  };

  const result = saveQueue.then(write, write);
  saveQueue = result.catch(() => false);
  return result;
}

export function getLocalRevision(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(LOCAL_REVISION_KEY);
}

export function getLastSyncTime(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(LAST_SYNC_KEY);
}

/**
 * Triggers Cloud Sync to Firestore.
 * Returns true only when the data was actually written to the cloud.
 */
export async function syncWithCloud(
  debtors: Debtor[],
  closedWeeks: ClosedWeekRecord[],
  onStatusChange?: (status: SyncState, time?: string) => void,
  options?: { allowEncryptionDowngrade?: boolean }
): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  const isEncrypted = localStorage.getItem(E2EE_SETTINGS_KEY) === 'true';

  // Never upload while the vault is locked (and never upload empty local state
  // that only exists because decryption has not happened yet).
  if (isEncrypted && !sessionPassphrase) {
    onStatusChange?.('pending');
    return false;
  }

  const uid = getCurrentUserId();
  if (!uid) {
    onStatusChange?.(navigator.onLine ? 'pending' : 'offline');
    return false;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    onStatusChange?.('offline');
    return false;
  }

  onStatusChange?.('syncing');

  try {
    // Conflict guard: do not overwrite a cloud copy written later by another
    // device. The user can explicitly restore it instead.
    const snapshot = await fetchCloudSyncSnapshot(uid);
    if (!snapshot) {
      onStatusChange?.('pending');
      return false;
    }

    if (snapshot.exists && snapshot.updatedAt) {
      const localRevision = getLocalRevision();
      if (
        localRevision &&
        Date.parse(snapshot.updatedAt) >
          Date.parse(localRevision) + CLOUD_CONFLICT_TOLERANCE_MS
      ) {
        console.warn('Cloud copy is newer than local data; skipping upload.');
        onStatusChange?.('pending');
        return false;
      }
    }

    // Never downgrade an encrypted cloud backup to plaintext implicitly. This
    // happens if E2EE was disabled on this device but another device/backup is
    // still encrypted; the user must re-enable E2EE to upload again.
    if (snapshot.exists && snapshot.isEncrypted && !isEncrypted && !options?.allowEncryptionDowngrade) {
      console.warn('Cloud backup is encrypted; refusing to upload plaintext.');
      onStatusChange?.('pending');
      return false;
    }

    const result = await syncDebtorsToFirestore(
      uid,
      debtors,
      closedWeeks,
      isEncrypted,
      sessionPassphrase
    );

    // Our local revision now matches the copy we just wrote.
    localStorage.setItem(LAST_SYNC_KEY, result.syncTime);
    localStorage.setItem(LOCAL_REVISION_KEY, result.syncTime);

    // Also persist app settings to Firestore
    const settings = loadAppSettings();
    syncSettingsToFirestore(uid, settings).catch(() => {});

    onStatusChange?.('synced', result.syncTime);
    return true;
  } catch (err) {
    console.warn('Cloud sync error (will retry automatically):', err);
    onStatusChange?.(navigator.onLine ? 'pending' : 'offline');
    return false;
  }
}

export interface ReconcileOptions {
  /** True when the local ledger is still untouched demo seed data. */
  localIsSeed: boolean;
  onStatusChange?: (status: SyncState, time?: string) => void;
}

export interface ReconcileResult {
  debtors: Debtor[];
  closedWeeks: ClosedWeekRecord[];
  adoptedRemote: boolean;
  pushed: boolean;
}

/**
 * Chooses between the local ledger and the cloud backup on startup/login.
 * - Seed/demo data is never pushed over an existing cloud backup.
 * - A cloud copy newer than this device is adopted instead of overwritten.
 * - Local edits are pushed when this device is the newest source.
 */
export async function reconcileWithCloud(
  localDebtors: Debtor[],
  localClosedWeeks: ClosedWeekRecord[],
  options: ReconcileOptions
): Promise<ReconcileResult> {
  const fallback: ReconcileResult = {
    debtors: localDebtors,
    closedWeeks: localClosedWeeks,
    adoptedRemote: false,
    pushed: false,
  };

  if (typeof window === 'undefined') return fallback;

  const isEncrypted = localStorage.getItem(E2EE_SETTINGS_KEY) === 'true';
  if (isEncrypted && !sessionPassphrase) {
    options.onStatusChange?.('pending');
    return fallback;
  }

  const uid = getCurrentUserId();
  if (!uid || !navigator.onLine) {
    return fallback;
  }

  options.onStatusChange?.('syncing');

  try {
    const snapshot = await fetchCloudSyncSnapshot(uid);
    if (!snapshot) {
      options.onStatusChange?.('pending');
      return fallback;
    }

    if (!snapshot.exists) {
      // Nothing stored yet: keep demo data local until the user edits it.
      if (options.localIsSeed) {
        options.onStatusChange?.('pending');
        return fallback;
      }
      const pushed = await syncWithCloud(
        localDebtors,
        localClosedWeeks,
        options.onStatusChange
      );
      return {
        debtors: localDebtors,
        closedWeeks: localClosedWeeks,
        adoptedRemote: false,
        pushed,
      };
    }

    const cloud = await fetchAppDataFromFirestore(uid, sessionPassphrase);
    if (!cloud) {
      // Cloud document exists but could not be read/decrypted: do not push.
      options.onStatusChange?.('pending');
      return fallback;
    }

    const localRevision = getLocalRevision();
    const remoteIsNewer = Boolean(
      localRevision &&
        cloud.updatedAt &&
        Date.parse(cloud.updatedAt) >
          Date.parse(localRevision) + CLOUD_CONFLICT_TOLERANCE_MS
    );

    if (options.localIsSeed || remoteIsNewer) {
      const saved = await saveAppData(cloud.debtors, cloud.closedWeeks, {
        revision: cloud.updatedAt ?? undefined,
      });
      if (cloud.updatedAt) {
        localStorage.setItem(LAST_SYNC_KEY, cloud.updatedAt);
      }
      if (!saved) {
        console.warn('Cloud data loaded in memory but could not be persisted locally.');
        options.onStatusChange?.('pending');
      } else {
        options.onStatusChange?.('synced', cloud.updatedAt ?? undefined);
      }
      return {
        debtors: cloud.debtors,
        closedWeeks: cloud.closedWeeks,
        adoptedRemote: true,
        pushed: false,
      };
    }

    const pushed = await syncWithCloud(
      localDebtors,
      localClosedWeeks,
      options.onStatusChange
    );
    return {
      debtors: localDebtors,
      closedWeeks: localClosedWeeks,
      adoptedRemote: false,
      pushed,
    };
  } catch (err) {
    console.warn('Reconcile with cloud failed:', err);
    options.onStatusChange?.(navigator.onLine ? 'pending' : 'offline');
    return fallback;
  }
}

/**
 * Restore full app payload (debtors + closed weeks) from Firestore Cloud.
 * Returns a truthful error when nothing could be read/saved.
 */
export async function restoreFromCloud(): Promise<RestoreCloudResult> {
  if (typeof window === 'undefined') {
    return { success: false, error: 'Restore hanya tersedia di browser.' };
  }

  if (localStorage.getItem(E2EE_SETTINGS_KEY) === 'true' && !sessionPassphrase) {
    return {
      success: false,
      error: 'Brankas E2EE masih terkunci. Buka brankas terlebih dahulu sebelum memulihkan data.',
    };
  }

  const uid = getCurrentUserId();
  if (!uid) {
    return { success: false, error: 'Belum login ke akun Google. Silakan login terlebih dahulu.' };
  }

  try {
    const cloudData = await fetchAppDataFromFirestore(uid, sessionPassphrase);
    if (!cloudData) {
      return {
        success: false,
        error:
          'Backup cloud tidak dapat dibaca. Kemungkinan backup terenkripsi (buka brankas E2EE dengan kata sandi yang sama) atau belum ada backup untuk akun ini.',
      };
    }

    const saved = await saveAppData(cloudData.debtors, cloudData.closedWeeks, {
      revision: cloudData.updatedAt ?? undefined,
    });
    if (!saved) {
      return {
        success: false,
        error:
          'Backup cloud terbaca, tetapi gagal disimpan di perangkat. Periksa ruang penyimpanan atau status brankas E2EE.',
      };
    }
    if (cloudData.updatedAt) {
      localStorage.setItem(LAST_SYNC_KEY, cloudData.updatedAt);
    }
    return {
      success: true,
      payload: buildPayload(cloudData.debtors, cloudData.closedWeeks),
    };
  } catch (err) {
    console.warn('Gagal memulihkan data dari cloud:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal memulihkan data dari cloud.',
    };
  }
}

/**
 * Pull synced app settings (theme, font, store profile) from Firestore and
 * apply them locally. Returns the merged settings when cloud settings exist.
 */
export async function pullSettingsFromCloud(): Promise<AppSettings | null> {
  if (typeof window === 'undefined') return null;
  const uid = getCurrentUserId();
  if (!uid) return null;

  const remote = await fetchSettingsFromFirestore(uid);
  if (!remote) return null;

  const current = loadAppSettings();
  const colorPalettes: ColorPalette[] = [
    'emerald',
    'amber',
    'indigo',
    'rose',
    'cyan',
    'monochrome',
  ];
  const themeModes: ThemeMode[] = ['light', 'dark', 'system'];

  const merged: AppSettings = {
    ...current,
    storeName:
      typeof remote.storeName === 'string' && remote.storeName.trim()
        ? remote.storeName
        : current.storeName,
    ownerName:
      typeof remote.ownerName === 'string' && remote.ownerName.trim()
        ? remote.ownerName
        : current.ownerName,
    fontChoice: normalizeFontChoice(remote.fontChoice ?? current.fontChoice),
    colorPalette:
      typeof remote.colorPalette === 'string' &&
      colorPalettes.includes(remote.colorPalette as ColorPalette)
        ? (remote.colorPalette as ColorPalette)
        : current.colorPalette,
    themeMode:
      typeof remote.themeMode === 'string' &&
      themeModes.includes(remote.themeMode as ThemeMode)
        ? (remote.themeMode as ThemeMode)
        : current.themeMode,
    autoSyncEnabled:
      typeof remote.autoSyncEnabled === 'boolean'
        ? remote.autoSyncEnabled
        : current.autoSyncEnabled,
    googleUser: current.googleUser,
  };

  saveAppSettings(merged);
  return merged;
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

  const previousPassphrase = sessionPassphrase;
  sessionPassphrase = passphrase;
  localStorage.setItem(E2EE_SETTINGS_KEY, 'true');
  vaultLocked = false;

  const saved = await saveAppData(debtors, closedWeeks);
  if (!saved) {
    // Roll back so the app cannot claim E2EE is active when nothing was saved.
    localStorage.removeItem(E2EE_SETTINGS_KEY);
    sessionPassphrase = previousPassphrase;
    return false;
  }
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

  // Write through the serialized queue: pending encrypted saves must finish
  // before the plaintext snapshot, otherwise a stale encrypted write could
  // land after E2EE has been turned off.
  localStorage.removeItem(E2EE_SETTINGS_KEY);
  try {
    const saved = await saveAppData(debtors, closedWeeks);
    if (!saved) {
      localStorage.setItem(E2EE_SETTINGS_KEY, 'true');
      return false;
    }
    sessionPassphrase = null;
    vaultLocked = false;
    localStorage.removeItem(E2EE_STORAGE_KEY);
    return true;
  } catch (err) {
    console.error('Error disabling E2EE:', err);
    localStorage.setItem(E2EE_SETTINGS_KEY, 'true');
    return false;
  }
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
    vaultLocked = false;
    localStorage.removeItem(STORAGE_KEY);
    return {
      success: true,
      debtors: normalized.debtors,
      closedWeeks: normalized.closedWeeks,
    };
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
    vaultLocked = false;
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
    localStorage.setItem(LOCAL_REVISION_KEY, new Date().toISOString());
  }
  sessionPassphrase = null;
  vaultLocked = false;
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
        googleUser: cachedUser || (isFirebaseConfigured ? parsed.googleUser || null : null),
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
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch (err) {
    console.error('Error saving app settings:', err);
  }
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
  vaultLocked = false;
  return { version: 2, debtors: [], closedWeeks: [] };
}
