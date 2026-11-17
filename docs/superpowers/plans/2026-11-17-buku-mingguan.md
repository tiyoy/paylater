# Buku Mingguan & Filter Periode Minggu — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambahkan filter periode minggu (Senin–Minggu) di Beranda & Analitik serta sub-tab "Buku Mingguan" dengan tutup buku, arsip read-only, ekspor CSV/snapshot JSON, dan impor snapshot.

**Architecture:** Pendekatan A (spec `docs/superpowers/specs/2026-11-17-buku-mingguan-design.md`): transaksi tidak dipindah; minggu diturunkan dari `Transaction.date`; tambahan satu-satunya adalah registri `ClosedWeekRecord[]` yang tersimpan dalam payload V2 `{ version: 2, debtors, closedWeeks }` pada key localStorage & dokumen Firestore yang sama, dengan migrasi otomatis dari array lama.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind v4, node:test + tsx (runner test).

**Spec:** `docs/superpowers/specs/2026-11-17-buku-mingguan-design.md`

## Global Constraints

- Tanpa dependensi runtime baru; satu-satunya penambahan paket adalah devDependency `tsx` (runner test).
- Seluruh salinan UI berbahasa Indonesia (id-ID); ikuti pola gaya existing (palet dark slate, kelas `theme-accent-*`, ikon lucide-react).
- Tanggal selalu string `YYYY-MM-DD`. **DILARANG** `new Date('YYYY-MM-DD')` (geser UTC). Gunakan `Date.UTC(y, m-1, d)` + `getUTCDay()` untuk aritmetika hari; perbandingan rentang pakai pembanding string leksikografis (`>=`, `<=`).
- Minggu = Senin s/d Minggu waktu lokal perangkat.
- Minggu tertutup bersifat beku: tambah/edit/pindah/hapus transaksi di dalamnya ditolak; satu-satunya jalan keluar tombol "Buka Kembali".
- Key storage tidak berubah: `PAYLATER_DATA_V1`, `PAYLATER_E2EE_DATA`, `PAYLATER_E2EE_SETTINGS`, `PAYLATER_LAST_SYNC`. Isi berubah menjadi payload V2; baca harus toleran array lama (V1).
- Jangan mengubah `firestore.rules`, struktur nav bawah, fitur Ranking/QR/tema/auth.
- Setiap tugas diakhiri commit dengan konvensi repo (`feat:`, `test:`, `refactor:`, `docs:`).

## Review Focus

Input/keadaan yang paling berisiko namun belum tercakup test tugas manapun:

1. **Akhir tahun**: minggu Senin 29 Des 2026 — `weekEnd` harus 2027-01-04, label "29 Des 2026 – 4 Jan 2027". → Test di Task 2 (`weeks.test.ts`).
2. **Data lama**: pengguna existing membuka aplikasi versi baru dengan localStorage berisi `Debtor[]` murni — harus dimigrasi tanpa kehilangan. → Test di Task 4 (`appData.test.ts`) + QA manual Task 11.
3. **Impor snapshot dua kali** (idempoten): transaksi yang `tx.id`-nya sudah ada tidak boleh terduplikasi. → Test di Task 7 (`snapshot.test.ts`).
4. **Dokumen Firestore versi lama** dibaca perangkat baru (bentuk `data: Debtor[]` tanpa `version`). → Verifikasi Task 6 (memakai `normalizeAppData`) + QA Task 11.
5. **Tutup buku minggu yang masih berjalan** (belum Minggu) — harus ditolak dengan pesan tanggal akhir minggu. → Test di Task 2 (`canCloseWeek`) + gating UI Task 10.

---

### Task 1: Infrastruktur runner test (tsx)

**Files:**
- Modify: `package.json` (scripts.test, devDependencies)

**Interfaces:**
- Consumes: —
- Produces: perintah `npm test` yang menjalankan test `node:test` ber-TS; dipakai semua task berikutnya.

- [ ] **Step 1: Install tsx sebagai devDependency**

Run: `npm install --save-dev tsx`
Expected: `tsx` muncul di `package.json > devDependencies`.

- [ ] **Step 2: Tambahkan script test**

Di `package.json` scripts tambah: `"test": "node --import tsx --test lib/parser.test.ts"`

- [ ] **Step 3: Verifikasi test existing kini jalan**

Run: `npm test`
Expected: PASS seluruh test `parser.test.ts` (sebelumnya gagal `ERR_MODULE_NOT_FOUND` di Node murni).

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json
git commit -m "test: tambah runner tsx agar test node:test bisa dijalankan"
```

### Task 2: Util minggu inti — `lib/weeks.ts`

**Files:**
- Create: `lib/weeks.ts`
- Create: `lib/weeks.test.ts`
- Modify: `package.json` (script test + `lib/weeks.test.ts`)

**Interfaces:**
- Consumes: —
- Produces (dipakai Task 3, 8, 9, 10):

```ts
export type PeriodSelection = 'current' | 'previous' | 'all' | { custom: string };
export function getWeekStart(date: string): string;   // '2026-11-17' -> '2026-11-16' (Senin minggu tsb)
export function getWeekRange(weekStart: string): { weekStart: string; weekEnd: string; label: string };
export function weekLabel(weekStart: string): string; // "16 – 22 Nov 2026"
export function getCurrentWeekStart(today?: string): string;   // default: tanggal hari ini
export function getPreviousWeekStart(today?: string): string;
export function canCloseWeek(weekStart: string, today: string): { ok: boolean; reason?: string };
// ok hanya jika today >= weekEnd (string compare); reason berisi pesan id-ID bila tidak ok
```

- [ ] **Step 1: Tulis test gagal `lib/weeks.test.ts`** (gaya `node:test` + `node:assert/strict`, import `./weeks`)

Kasus wajib (assert exact):
- `getWeekStart('2026-11-17')` (Selasa) → `'2026-11-16'`; `getWeekStart('2026-11-16')` (Senin) → tetap `'2026-11-16'`; `getWeekStart('2026-11-22')` (Minggu) → `'2026-11-16'`.
- Akhir tahun: `getWeekStart('2026-12-31')` → `'2026-12-28'`; `getWeekRange('2026-12-28')` → `weekEnd === '2027-01-04'`, `label === '28 Des 2026 – 4 Jan 2027'`.
- `weekLabel('2026-11-16')` → `'16 – 22 Nov 2026'`.
- `getCurrentWeekStart('2026-11-17')` → `'2026-11-16'`; `getPreviousWeekStart('2026-11-17')` → `'2026-11-09'`.
- `canCloseWeek('2026-11-16', '2026-11-18')` → `{ ok: false }` (minggu berjalan); `canCloseWeek('2026-11-16', '2026-11-22')` → `{ ok: true }` (hari Minggu); `canCloseWeek('2026-11-16', '2026-11-23')` → `{ ok: true }`.
- Validitas input: `getWeekStart('bukan-tanggal')` melempar Error.

- [ ] **Step 2: Update script test** tambah `lib/weeks.test.ts`, lalu Run: `npm test` — Expected: FAIL (modul `./weeks` belum ada).

- [ ] **Step 3: Implementasi `lib/weeks.ts`**

Algoritma minggu (satu-satunya body yang ditentukan rencana): parse `YYYY-MM-DD` dengan regex `/^(\d{4})-(\d{2})-(\d{2})$/` → `{y,m,d}` (lempar Error bila tidak cocok); hitung weekday via `new Date(Date.UTC(y, m-1, d)).getUTCDay()`; offset Senin = `(weekday + 6) % 7`; weekStart = tanggal minus offset hari (aritmetika milidetik UTC, baca kembali via `getUTCFullYear/Month/Date` lalu pad `'0'`-2 digit). `weekEnd` = weekStart + 6 hari. `label`: `Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })` untuk kedua ujung + tahun (tahun kedua bila beda tahun); pemisah `' – '`. Semua perbandingan rentang string.

- [ ] **Step 4: Run: `npm test`** — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/weeks.ts lib/weeks.test.ts package.json
git commit -m "feat: util minggu senin-minggu (weeks.ts) dengan test"
```

### Task 3: Tipe registri + helper minggu tertutup + agregasi periode

**Files:**
- Modify: `lib/types.ts` (tambah tipe di akhir file)
- Modify: `lib/weeks.ts` (tambah 2 fungsi)
- Modify: `lib/calculations.ts` (tambah interface + fungsi)
- Create: `lib/calculations.test.ts`
- Modify: `package.json` (script test + `lib/calculations.test.ts`)

**Interfaces:**
- Consumes: `getWeekStart` (Task 2).
- Produces (dipakai Task 5–10):

```ts
// lib/types.ts
export interface ClosedWeekTotals { totalCharge: number; totalPayment: number; totalDeposit: number; transactionCount: number; activeDebtorCount: number; }
export interface ClosedWeekDebtorRow { debtorId: string; name: string; department?: string; charge: number; payment: number; deposit: number; }
export interface ClosedWeekRecord { weekStart: string; weekEnd: string; closedAt: string; totals: ClosedWeekTotals; perDebtor: ClosedWeekDebtorRow[]; }
export interface AppDataPayload { version: 2; debtors: Debtor[]; closedWeeks: ClosedWeekRecord[]; }

// lib/weeks.ts
export function isDateInClosedWeek(date: string, closedWeeks: ClosedWeekRecord[]): ClosedWeekRecord | null; // match weekStart..weekEnd inclusive
export function listExistingWeeks(debtors: Debtor[], closedWeeks: ClosedWeekRecord[], today?: string): string[]; // union weekStart dari semua tx.date + registri + minggu berjalan; unik, urut menurun

// lib/calculations.ts
export interface PeriodAnalytics { totalCharge: number; totalPayment: number; totalDeposit: number; transactionCount: number; activeDebtorCount: number; perDebtor: ClosedWeekDebtorRow[]; }
export function calculatePeriodAnalytics(debtors: Debtor[], weekStart: string, weekEnd: string): PeriodAnalytics;
```

Semantik `calculatePeriodAnalytics` (pin): sum per `tx.type` untuk transaksi dengan `tx.date >= weekStart && tx.date <= weekEnd`; `perDebtor` hanya debitur dengan ≥1 transaksi dalam rentang, urut `charge` menurun; `activeDebtorCount = perDebtor.length`; `transactionCount` = jumlah transaksi dalam rentang.

- [ ] **Step 1: Tulis test gagal `lib/calculations.test.ts`** (import `./calculations`, `./weeks`, dan seed inline kecil — bukan `seedData.ts`)

Fixture: 2 debitur; transaksi meliputi tanggal di luar rentang, tepat di `weekStart`, tepat di `weekEnd`, dan jenis charge/payment/deposit campur.
Kasus wajib: total charge/payment/deposit benar; transaksi di luar rentang diabaikan; transaksi tepat di kedua batas dihitung; `perDebtor` berisi hanya debitur aktif, urut charge menurun, dengan `department` ikut; `isDateInClosedWeek` menemukan record yang memuat tanggal & `null` bila di luar; `listExistingWeeks` union + dedup + urut menurun + memuat minggu berjalan.

- [ ] **Step 2: Update script test** tambah `lib/calculations.test.ts`, Run: `npm test` — Expected: FAIL.

- [ ] **Step 3: Implementasi** tipe di `lib/types.ts`, dua fungsi di `lib/weeks.ts`, `calculatePeriodAnalytics` di `lib/calculations.ts` (tambah `import { ClosedWeekDebtorRow } from './types'` — cek siklus import: `types.ts` tidak boleh meng-import `weeks.ts`).

- [ ] **Step 4: Run: `npm test`** — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/types.ts lib/weeks.ts lib/calculations.ts lib/calculations.test.ts package.json
git commit -m "feat: registri minggu tertutup, validasi tanggal, agregasi periode"
```

### Task 4: Migrasi payload — `lib/appData.ts`

**Files:**
- Create: `lib/appData.ts`
- Create: `lib/appData.test.ts`
- Modify: `package.json` (script test + `lib/appData.test.ts`)

**Interfaces:**
- Consumes: tipe `AppDataPayload`, `ClosedWeekRecord` (Task 3).
- Produces (dipakai Task 5 & 6):

```ts
export function normalizeAppData(raw: unknown): AppDataPayload;
```

Semantik (pin): `Array.isArray(raw)` → `{ version: 2, debtors: raw, closedWeeks: [] }`; objek dengan `Array.isArray(raw.debtors)` → `{ version: 2, debtors: raw.debtors, closedWeeks: Array.isArray(raw.closedWeeks) ? raw.closedWeeks : [] }`; selain itu → `{ version: 2, debtors: [], closedWeeks: [] }` (fallback seed tetap urusan pemanggil).

- [ ] **Step 1: Tulis test gagal `lib/appData.test.ts`**: array legacy (2 debitur dummy) → payload V2 `closedWeeks: []`; payload baru utuh → identik; payload tanpa `closedWeeks` → `closedWeeks: []`; `null`/`undefined`/`'string'`/`42` → debtors & closedWeeks kosong.

- [ ] **Step 2: Update script test** tambah `lib/appData.test.ts`, Run: `npm test` — Expected: FAIL.

- [ ] **Step 3: Implementasi `lib/appData.ts`** (hanya import dari `./types`; jangan import `./storage`/`./firebase` agar test tetap murni).

- [ ] **Step 4: Run: `npm test`** — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/appData.ts lib/appData.test.ts package.json
git commit -m "feat: normalisasi payload app data v1 ke v2"
```

### Task 5: Storage payload V2 — `lib/storage.ts`

**Files:**
- Modify: `lib/storage.ts`

**Interfaces:**
- Consumes: `normalizeAppData` (Task 4), tipe (Task 3).
- Produces (dipakai Task 6 & 8) — ganti total API berikut:

```ts
export async function loadInitialData(): Promise<{ debtors: Debtor[]; closedWeeks: ClosedWeekRecord[]; isE2EE: boolean; isLocked: boolean }>;
export async function saveAppData(debtors: Debtor[], closedWeeks: ClosedWeekRecord[]): Promise<boolean>;      // MENGGANTIKAN saveDebtorsLocally (hapus fungsi lama)
export async function syncWithCloud(debtors: Debtor[], closedWeeks: ClosedWeekRecord[], onStatusChange?: (status: SyncState, time?: string) => void): Promise<boolean>;
export async function restoreFromCloud(): Promise<AppDataPayload | null>;
export async function enableE2EE(passphrase: string, debtors: Debtor[], closedWeeks: ClosedWeekRecord[]): Promise<boolean>;
export async function disableE2EE(debtors: Debtor[], closedWeeks: ClosedWeekRecord[]): Promise<boolean>;
export async function unlockVault(passphrase: string): Promise<{ success: boolean; debtors?: Debtor[]; closedWeeks?: ClosedWeekRecord[]; error?: string }>;
export async function verifyE2EEPassphrase(passphrase: string): Promise<boolean>;
export function resetToSeedData(): AppDataPayload;
export function clearAllData(): AppDataPayload;
```

Semua jalur tulis menyimpan `AppDataPayload` utuh (plaintext di `STORAGE_KEY` atau terenkripsi via `encryptData(payload)` di `E2EE_STORAGE_KEY`); semua jalur baca mem-parse lalu `normalizeAppData`. `loadInitialData` mempertahankan perilaku fallback seed bila payload kosong (`debtors.length === 0` → seed). Enkripsi: `decryptData<AppDataPayload>`.

- [ ] **Step 1: Refactor `lib/storage.ts`** mengikuti signature di atas; hapus `saveDebtorsLocally`.

- [ ] **Step 2: Cari seluruh pemanggil fungsi lama**

Run: `grep -n "saveDebtorsLocally\|loadInitialData\|syncWithCloud\|restoreFromCloud\|enableE2EE\|disableE2EE\|unlockVault\|resetToSeedData\|clearAllData\|verifyE2EEPassphrase" app components lib --include=*.ts*`
Expected: pemanggil hanya `app/page.tsx` (dan internal storage). Task 8 memperbaiki `page.tsx`; pada titik ini build boleh merah di page — catat daftar barisnya untuk Task 8.

- [ ] **Step 3: Run: `npx tsc --noEmit -p tsconfig.json`** — Expected: error HANYA di `app/page.tsx` terkait signature lama (dokumentasikan daftarnya di catatan tugas); tidak ada error baru di `lib/`.

- [ ] **Step 4: Commit**

```bash
git add lib/storage.ts
git commit -m "refactor: storage payload v2 (debtors + closedWeeks) dengan migrasi"
```

### Task 6: Firestore payload-aware — `lib/firebase.ts`

**Files:**
- Modify: `lib/firebase.ts`
- Modify: `lib/storage.ts` (pemanggil `fetchDebtorsFromFirestore`)

**Interfaces:**
- Consumes: `normalizeAppData` (Task 4), `AppDataPayload` (Task 3), API storage Task 5.
- Produces:

```ts
export async function syncDebtorsToFirestore(uid: string, debtors: Debtor[], closedWeeks: ClosedWeekRecord[], isEncrypted?: boolean, passphrase?: string | null): Promise<{ success: boolean; syncTime: string }>;
export async function fetchAppDataFromFirestore(uid: string, passphrase?: string | null): Promise<{ debtors: Debtor[]; closedWeeks: ClosedWeekRecord[]; isEncrypted: boolean; updatedAt: string | null } | null>;
```

Detail (pin): `syncDebtorsToFirestore` menulis dokumen agregat `{ data: payload | EncryptedPayload, isEncrypted, updatedAt, count: debtors.length, version: 2, client }` — payload dibangun internal sebagai `{ version: 2, debtors, closedWeeks }`; batch per-debitor (payload plaintext) tidak berubah. `fetchDebtorsFromFirestore` DIGANTI NAMA menjadi `fetchAppDataFromFirestore`: jalur terenkripsi `decryptData<AppDataPayload>`; jalur plaintext `normalizeAppData(docData.data)` — dokumen lama (array) otomatis dimigrasi. Return locked (terenkripsi tanpa passphrase) → `debtors: [], closedWeeks: [], isEncrypted: true`.

- [ ] **Step 1: Update `lib/firebase.ts`** sesuai detail di atas.

- [ ] **Step 2: Update pemanggil di `lib/storage.ts`** (`restoreFromCloud` memanggil `fetchAppDataFromFirestore` dan mengembalikan `AppDataPayload`; `syncWithCloud` meneruskan `closedWeeks`).

Run: `grep -rn "fetchDebtorsFromFirestore\|syncDebtorsToFirestore" app components lib --include=*.ts*`
Expected: tidak ada pemanggil nama lama tersisa.

- [ ] **Step 3: Run: `npx tsc --noEmit -p tsconfig.json`** — Expected: error hanya di `app/page.tsx` (dibawa Task 8); tidak ada error baru di `lib/`.

- [ ] **Step 4: Commit**

```bash
git add lib/firebase.ts lib/storage.ts
git commit -m "refactor: sync firestore payload v2 toleran dokumen lama"
```

### Task 7: Snapshot mingguan + ekspor (CSV/JSON) — pustaka murni

**Files:**
- Create: `lib/snapshot.ts`
- Create: `lib/snapshot.test.ts`
- Modify: `lib/csv.ts` (tambah fungsi)
- Modify: `lib/export.ts` (ubah signature `exportToJSON`)
- Modify: `package.json` (script test + `lib/snapshot.test.ts`)

**Interfaces:**
- Consumes: `ClosedWeekRecord`/`ClosedWeekTotals`/`ClosedWeekDebtorRow` (Task 3), `isDateInClosedWeek`/`getWeekRange` (Task 2–3), `calculatePeriodAnalytics`? — TIDAK (snapshot dibangun dari transaksi mentah), `calculateDebtorBalance` (ada), `escapeCSV`/`downloadCSV` internal csv.ts.
- Produces (dipakai Task 10):

```ts
// lib/snapshot.ts
export interface WeeklySnapshotFile {
  format: 'paylater-weekly-snapshot';
  snapshotVersion: 1;
  weekStart: string; weekEnd: string;
  closedAt: string | null;                    // null = minggu masih berjalan
  totals: ClosedWeekTotals;
  perDebtor: Array<ClosedWeekDebtorRow & { transactions: Transaction[] }>;
}
export function buildWeeklySnapshot(weekStart: string, weekEnd: string, closedAt: string | null, debtors: Debtor[]): WeeklySnapshotFile;
export function parseWeeklySnapshot(text: string): { ok: true; snapshot: WeeklySnapshotFile } | { ok: false; error: string };
export interface SnapshotMergeResult { debtors: Debtor[]; newDebtors: number; addedTransactions: number; skippedTransactions: number; refusedTransactions: number; }
export function mergeWeeklySnapshot(snapshot: WeeklySnapshotFile, debtors: Debtor[], closedWeeks: ClosedWeekRecord[]): { ok: true; result: SnapshotMergeResult } | { ok: false; error: string };

// lib/csv.ts
export function exportWeeklyLedgerCSV(weekStart: string, weekEnd: string, debtors: Debtor[]): string;

// lib/export.ts
export function exportToJSON(debtors: Debtor[], closedWeeks: ClosedWeekRecord[] = []): string; // payload menambah field closedWeeks
```

Semantik `mergeWeeklySnapshot` (pin): tolak bila `isDateInClosedWeek(snapshot.weekStart, closedWeeks)` → `{ ok: false, error: 'Minggu {label} masih tertutup. Buka Kembali dulu bila ingin mengembalikan data.' }`. Per baris `perDebtor`: cari debitur by `debtorId` → else nama lowercase → else buat debitur baru (`id: 'deb-' + Date.now() + '-' + random`, `name`, `department`, `transactions: []`, `createdAt`/`updatedAt` ISO now). Tambah transaksi hanya jika `tx.id` belum ada pada debitur tsb (else `skippedTransactions++`) DAN `isDateInClosedWeek(tx.date, closedWeeks)` null (else `refusedTransactions++`); transaksi di luar rentang snapshot tetap diimpor. Debitur yang tersentuh dihitung ulang `status` via `calculateDebtorBalance`.

Semantik `exportWeeklyLedgerCSV` (pin): header `Tanggal,Hari,Deskripsi,Notasi,Kategori,Jenis,Nominal (Rp),Debitur`; satu baris per transaksi dalam rentang, urut `date` lalu nama debitur; Jenis = `Kasbon|Pembayaran|Deposit`; pakai `escapeCSV` existing.

- [ ] **Step 1: Tulis test gagal `lib/snapshot.test.ts`** — kasus wajib: `buildWeeklySnapshot` memasukkan hanya transaksi dalam rentang, `totals` benar, `closedAt` diteruskan; `parseWeeklySnapshot` menerima JSON valid & menolak (bukan JSON / `format` salah) dengan `{ ok: false, error }`; `mergeWeeklySnapshot` idempoten (impor 2× → `addedTransactions: 0` kedua kali, jumlah tx tetap), match by id & by nama & buat debitur baru, tolak bila minggu sasaran tertutup, transaksi ber tanggal di minggu tertutup lain → `refusedTransactions`, status debitur dihitung ulang; `exportWeeklyLedgerCSV` memuat header + baris terurut + nominal; `exportToJSON(debtors, closedWeeks)` memuat field `closedWeeks`.

- [ ] **Step 2: Update script test** tambah `lib/snapshot.test.ts`, Run: `npm test` — Expected: FAIL.

- [ ] **Step 3: Implementasi** `lib/snapshot.ts`, `exportWeeklyLedgerCSV` di `lib/csv.ts`, ubah `exportToJSON` di `lib/export.ts` (pemanggil lama 1 arg tetap valid — parameter kedua default `[]`).

- [ ] **Step 4: Run: `npm test`** — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/snapshot.ts lib/snapshot.test.ts lib/csv.ts lib/export.ts package.json
git commit -m "feat: snapshot mingguan (build/parse/merge) + ekspor CSV & JSON"
```

### Task 8: State & handler inti — `app/page.tsx`

**Files:**
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: seluruh API Task 5–7.
- Produces (dipakai Task 9 & 10 sebagai props):

```ts
const [closedWeeks, setClosedWeeks] = useState<ClosedWeekRecord[]>([]);   // state baru
const [period, setPeriod] = useState<PeriodSelection>('all');             // state baru (dipakai Task 9)
const handleCloseWeek = (weekStart: string) => void;
const handleReopenWeek = (weekStart: string) => void;
const handleImportWeeklySnapshot = (rawText: string) => { ok: boolean; message: string };
```

Detail (pin):
- `persistChanges(newDebtors, nextClosedWeeks = closedWeeks)`: `setClosedWeeks(nextClosedWeeks)` bila argumen diberikan; simpan via `saveAppData(newDebtors, nextClosedWeeks)`; debounce sync `syncWithCloud(newDebtors, nextClosedWeeks, ...)`. Dependensi effect online/init ikut `closedWeeks`.
- Init: `setClosedWeeks(data.closedWeeks)`; sinkron awal `syncWithCloud(data.debtors, data.closedWeeks, ...)`.
- Guard defensif (helper lokal `assertDateOpen(date: string): boolean`): `isDateInClosedWeek` → `window.alert('Minggu {label} sudah ditutup. Buka Kembali buku mingguan bila perlu mengoreksi.')` + return false. Dipanggil di `handleSaveTransaction` (pada `txData.date || hari ini`), `handleEditTransaction` (tanggal BARU dan tanggal transaksi lama), `handleDeleteTransaction` (tanggal tx yang dihapus).
- `handleCloseWeek`: `canCloseWeek(weekStart, hariIni)` → jika gagal `window.alert(reason)`; jika ok → susun `ClosedWeekRecord` (`weekRange(weekStart)`, `closedAt` ISO now, `totals`+`perDebtor` dari `calculatePeriodAnalytics(debtors, weekStart, weekEnd)`), `setClosedWeeks([...closedWeeks, record])` + `persistChanges(debtors, newArray)`.
- `handleReopenWeek`: buang record `weekStart` tsb + `persistChanges(debtors, filtered)`.
- `handleImportWeeklySnapshot`: `parseWeeklySnapshot` → gagal: `{ ok: false, message: error }`; `mergeWeeklySnapshot` → `{ ok: false, message: error }` bila tertutup; sukses → `persistChanges(result.debtors)` + message ringkas (`N transaksi ditambahkan, M dilewati, K ditolak`).
- `handleRestoreFromCloud`: hasil `restoreFromCloud()` → `persistChanges(payload.debtors, payload.closedWeeks)`.
- `handleResetSeedData` & `handleClearAllData`: kini mengembalikan `AppDataPayload` → set kedua state.
- Perbarui SEMUA call site E2EE (`enableE2EE`, `disableE2EE`, `unlockVault`, `verifyE2EEPassphrase`) agar meneruskan/menerima `closedWeeks` (lihat daftar baris catatan Task 5).

- [ ] **Step 1: Implementasi perubahan `app/page.tsx`** di atas.

- [ ] **Step 2: Run: `npx tsc --noEmit -p tsconfig.json`** — Expected: 0 error.

- [ ] **Step 3: Run: `npm run build`** — Expected: sukses.

- [ ] **Step 4: QA manual cepat (`npm run dev`)**: buka app → data seed tampil; tambah transaksi → tersimpan; console tanpa error; localStorage `PAYLATER_DATA_V1` kini berisi objek `{version:2,...}`.

- [ ] **Step 5: Commit**

```bash
git add app/page.tsx
git commit -m "feat: state closedWeeks + guard minggu tertutup + handler buku mingguan"
```

### Task 9: Filter periode di Beranda — `PeriodFilter`, `SummaryCards`, `DebtorCardView`

**Files:**
- Create: `components/PeriodFilter.tsx`
- Modify: `components/SummaryCards.tsx`
- Modify: `components/DebtorCardView.tsx`
- Modify: `app/page.tsx` (integrasi)

**Interfaces:**
- Consumes: `PeriodSelection`, `listExistingWeeks`, `getWeekRange` (Task 2–3), `calculatePeriodAnalytics` (Task 3), state `period`/`closedWeeks` (Task 8).
- Produces:

```ts
// components/PeriodFilter.tsx
interface PeriodFilterProps { value: PeriodSelection; onChange: (p: PeriodSelection) => void; weeks: string[]; }
export const PeriodFilter: React.FC<PeriodFilterProps>;

// components/SummaryCards.tsx (props diperluas, backward-compatible)
interface SummaryCardsProps { analytics: GlobalAnalytics; periodAnalytics?: PeriodAnalytics | null; periodLabel?: string | null; }

// components/DebtorCardView.tsx (props opsional)
periodStats?: { charge: number; payment: number; label: string };
```

Detail (pin):
- Chips: `Minggu Ini` / `Minggu Lalu` / `Semua` / `Minggu Tertentu ▾`; chip aktif pakai `theme-accent-soft`; panel "Minggu Tertentu" = daftar `weeks` (label + tombol pilih) + navigasi panah ‹ › memilih minggu sebelum/berikutnya dari daftar.
- `SummaryCards`: `Total Kas Masuk` & `Total Item Kasbon` memakai `periodAnalytics` bila tersedia (fallback analytics global); caption kedua kartu menampilkan `periodLabel`; kartu Piutang/Saldo Deposit/Debitur tetap global (caption Total Debitur menambah "N aktif {label}").
- `DebtorCardView`: baris kecil `"{label}: kasbon {charge} · bayar {payment}"` bila `periodStats` diberikan.
- `page.tsx`: chip diletakkan di atas `SummaryCards`; memo `periodRange` (weekStart/weekEnd dari `period`; `'all'` → null); memo `periodAnalytics` (`calculatePeriodAnalytics` bila bukan `'all'`); `filteredDebtors` ditambah filter periode SEBELUM filter status/search: `'current'` → punya tx dalam minggu berjalan ATAU `netDebt > 0`; `'previous'`/custom → punya tx dalam rentang; `'all'` → tanpa perubahan. `periodStats` per debitur dari `periodAnalytics.perDebtor` (map by `debtorId`).

- [ ] **Step 1: Buat `components/PeriodFilter.tsx`** + langkah UI chips/panel.
- [ ] **Step 2: Perluas `components/SummaryCards.tsx` & `components/DebtorCardView.tsx`.**
- [ ] **Step 3: Integrasi `app/page.tsx`** (state `period`, memo, filter semantics, props).
- [ ] **Step 4: Run: `npx tsc --noEmit -p tsconfig.json` && `npm run build`** — Expected: sukses.
- [ ] **Step 5: QA manual (`npm run dev`)**: default "Semua" tidak mengubah tampilan lama; pilih "Minggu Ini" → hanya debitur aktif minggu ini/berutang; kartu ringkasan berlabel periode; pilih minggu lama via panel.
- [ ] **Step 6: Commit**

```bash
git add components/PeriodFilter.tsx components/SummaryCards.tsx components/DebtorCardView.tsx app/page.tsx
git commit -m "feat: pemilih periode minggu di beranda + kartu ringkasan periode"
```

### Task 10: Buku Mingguan — `WeeklyLedgerTab` + sub-tab Analitik

**Files:**
- Create: `components/WeeklyLedgerTab.tsx`
- Modify: `components/AnalyticsDashboard.tsx`
- Modify: `components/CsvImportExportModal.tsx`
- Modify: `app/page.tsx` (props)

**Interfaces:**
- Consumes: `listExistingWeeks`, `getWeekRange`, `canCloseWeek`, `isDateInClosedWeek` (Task 2–3), `calculatePeriodAnalytics` (Task 3), `buildWeeklySnapshot`/`parseWeeklySnapshot` (Task 7), `exportWeeklyLedgerCSV`, `downloadCSV` (Task 7/ada), `downloadFile` (ada), `ConfirmActionModal` (ada), handler Task 8.
- Produces:

```ts
// components/WeeklyLedgerTab.tsx
interface WeeklyLedgerTabProps {
  debtors: Debtor[];
  closedWeeks: ClosedWeekRecord[];
  onCloseWeek: (weekStart: string) => void;
  onReopenWeek: (weekStart: string) => void;
  onImportSnapshot: (rawText: string) => { ok: boolean; message: string };
}
export const WeeklyLedgerTab: React.FC<WeeklyLedgerTabProps>;

// components/AnalyticsDashboard.tsx (props diperluas)
interface AnalyticsDashboardProps {
  isOpen: boolean; onClose: () => void; debtors: Debtor[];
  closedWeeks: ClosedWeekRecord[];
  onCloseWeek: (weekStart: string) => void;
  onReopenWeek: (weekStart: string) => void;
  onImportSnapshot: (rawText: string) => { ok: boolean; message: string };
}
```

Detail (pin):
- `AnalyticsDashboard`: sub-tab internal `[ Analitik ] [ Buku Mingguan ]` (state lokal). Sub-tab Analitik memperoleh chip `PeriodFilter` (state period internal komponen) + bagian "Rekap Periode" (kasbon/kas masuk/deposit/transaksi/debitur aktif) di atas analitik global existing. Sub-tab Buku Mingguan merender `WeeklyLedgerTab`.
- `WeeklyLedgerTab`: daftar minggu dari `listExistingWeeks` urut menurun; baris = label minggu, totals (minggu tertutup → `record.totals`; minggu berjalan → `calculatePeriodAnalytics`), badge `Berjalan`/`Ditutup` (tanggal & jam dari `closedAt`); minggu tertutup expandable → tabel `perDebtor` (read-only). Tombol per baris: berjalan → `Tutup Buku` (disabled bila `canCloseWeek` gagal; tooltip alasannya) + `Unduh Snapshot JSON` (`buildWeeklySnapshot(..., closedAt: null)` → `downloadFile(..., 'paylater_snapshot_{weekStart}.json')`); tertutup → `Ekspor CSV` (`exportWeeklyLedgerCSV` + `downloadCSV`, file `buku_mingguan_{weekStart}_{weekEnd}.csv`), `Unduh Snapshot JSON` (`closedAt` dari record), `Buka Kembali` (ConfirmActionModal: judul "Buka Kembali Buku Mingguan", deskripsi peringatan snapshot hilang, `confirmLabel: "Ya, Buka Kembali"`). Tutup buku juga via `ConfirmActionModal` (`confirmLabel: "Ya, Tutup Buku"`, details berisi ringkasan angka). Header tab: tombol `Impor Snapshot` → input file JSON → `parseWeeklySnapshot` gagal → tampil error inline; sukses → preview ringkas + ConfirmActionModal konfirmasi → `onImportSnapshot(text)` → tampilkan `message`.
- `CsvImportExportModal`: props + `closedWeeks: ClosedWeekRecord[]`; panggilan `exportToJSON` meneruskan `closedWeeks`.
- `page.tsx`: pass `closedWeeks`/`onCloseWeek`/`onReopenWeek`/`onImportSnapshot` ke `AnalyticsDashboard` dan `closedWeeks` ke `CsvImportExportModal`.

- [ ] **Step 1: Buat `components/WeeklyLedgerTab.tsx`**.
- [ ] **Step 2: Modifikasi `components/AnalyticsDashboard.tsx`** (sub-tab + chip + rekap periode).
- [ ] **Step 3: Modifikasi `components/CsvImportExportModal.tsx` & wiring `app/page.tsx`.**
- [ ] **Step 4: Run: `npx tsc --noEmit -p tsconfig.json` && `npm run build`** — Expected: sukses.
- [ ] **Step 5: QA manual (`npm run dev`)**: buka Analitik → sub-tab muncul; daftar minggu dari seed; Tutup Buku minggu lama → badge Ditutup + snapshot angka; ekspor CSV & JSON → file valid; tutup minggu berjalan → tombol disabled/tooltipp; impor snapshot file yang sama dua kali → pesan idempoten (0 ditambahkan); setelah tutup, coba hapus transaksi minggu itu via detail debitur → tertolak dengan alert; Buka Kembali → minggu kembali Berjalan.
- [ ] **Step 6: Commit**

```bash
git add components/WeeklyLedgerTab.tsx components/AnalyticsDashboard.tsx components/CsvImportExportModal.tsx app/page.tsx
git commit -m "feat: sub-tab buku mingguan (tutup/buka buku, arsip, ekspor & impor snapshot)"
```

### Task 11: Dokumentasi & QA akhir

**Files:**
- Modify: `README.md`
- Modify: `package.json` (pastikan script test final)

- [ ] **Step 1: Update `README.md`**: daftarkan 2 fitur baru di "Fitur Utama" (pemilih periode minggu; sub-tab Buku Mingguan dengan tutup buku/arsip/ekspor/impor snapshot), dan skrip `npm test` di bagian memulai.

- [ ] **Step 2: Pastikan script test final** memuat semua file test:

```json
"test": "node --import tsx --test lib/parser.test.ts lib/weeks.test.ts lib/calculations.test.ts lib/appData.test.ts lib/snapshot.test.ts"
```

Run: `npm test` — Expected: PASS semua.

- [ ] **Step 3: QA regresi data lama**: isi localStorage `PAYLATER_DATA_V1` dengan array `Debtor[]` versi lama (dari seed sebelum perubahan) → reload → data tampil, `Buku Mingguan` berjalan, localStorage kini payload V2.

- [ ] **Step 4: QA lint & build final**: `npm run lint` && `npm run build` — Expected: bersih.

- [ ] **Step 5: Commit**

```bash
git add README.md package.json
git commit -m "docs: dokumentasi buku mingguan & filter periode"
```
