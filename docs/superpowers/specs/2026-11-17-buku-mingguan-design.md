# Spesifikasi Desain: Buku Mingguan & Filter Periode Minggu

Tanggal: 2026-11-17
Status: Disetujui secara konseptual (Pendekatan A) — menunggu review spec

---

## 1. Ringkasan & Tujuan

Menambahkan dua fitur pada aplikasi PayLater (buku kasbon kantin, PWA offline-first):

1. **Filter / Pemilih Periode Minggu** di Beranda & Analitik: pilih *Minggu Ini*, *Minggu Lalu*, *Semua*, atau minggu Senin–Minggu tertentu.
2. **Buku Mingguan Terpisah** (sub-tab di dalam modal Analitik): rekap tiap minggu berdiri sendiri, bisa **ditutup (tutup buku)**, diarsipkan read-only, diekspor (CSV + snapshot JSON), dan snapshot JSON-nya bisa diimpor ulang.

Keputusan desain yang telah disetujui pengguna:

| # | Keputusan | Hasil |
|---|-----------|-------|
| 1 | Tutup buku terhadap kasbon belum lunas | Dibawa otomatis ke minggu berikutnya; rekap minggu tertutup menjadi arsip read-only |
| 2 | Lokasi buku mingguan | Sub-tab di dalam modal Analitik (nav bawah tidak bertambah) |
| 3 | Arti angka saat filter minggu aktif | Piutang & debitur tetap global; aktivitas (kasbon, kas masuk, jumlah transaksi) mengikuti periode terpilih |
| 4 | Bentuk arsip | In-app read-only + ekspor CSV + snapshot JSON mingguan yang dapat diimpor ulang |

**Pendekatan yang dipilih (A — Tampilan Turunan + Registri):** semua transaksi tetap tersimpan di `Debtor.transactions` (tidak ada duplikasi/pemindahan data). Minggu Senin–Minggu dihitung dari field `date` transaksi. Tambahan satu-satunya pada data adalah **registri minggu tertutup** (`ClosedWeekRecord[]`) yang tersimpan & tersinkron bersama payload utama. Rekap arsip selalu dapat dibangkitkan ulang dari data asli; snapshot angka disimpan saat tutup buku agar angka penutupan tetap historis walau transaksi lama kelak diedit/dihapus.

## 2. Non-Goals (di luar ruang lingkup)

- Tidak ada koleksi/dokumen Firestore terpisah per minggu; tidak ada subkoleksi mingguan.
- Tidak ada penutupan buku otomatis terjadwal (cron/push). Tutup buku selalu aksi manual.
- Tidak mengubah fitur Ranking, QR, bagikan WhatsApp, tema, font, atau autentikasi.
- Tidak ada grafik tren berbasis waktu baru (bisa jadi iterasi berikutnya).
- Pilihan periode tidak dipersistenkan antar kunjungan; selalu kembali ke default `all`.

## 3. Definisi Minggu & Util (`lib/weeks.ts` — file baru)

- **Definisi minggu:** Senin 00:00 s/d Minggu 23:59:59.999, zona waktu lokal perangkat.
- Semua tanggal berupa string `YYYY-MM-DD` (format field `Transaction.date` yang sudah ada).
- **Aturan emas implementasi:** hindari `new Date('YYYY-MM-DD')` (di-parsing sebagai UTC, bisa bergeser sehari). Gunakan `Date.UTC(y, m-1, d)` + `getUTCDay()` untuk aritmetika hari, dan lakukan **perbandingan rentang sebagai perbandingan string leksikografis** (`date >= weekStart && date <= weekEnd`) yang aman untuk format `YYYY-MM-DD`.

API util:

```ts
export type PeriodSelection = 'current' | 'previous' | 'all' | { custom: string }; // custom = weekStart
export function getWeekStart(date: string): string;        // YYYY-MM-DD Senin minggu tsb
export function getWeekKey(date: string): string;          // identik getWeekStart (ID minggu)
export function getWeekRange(weekStart: string): { weekStart: string; weekEnd: string; label: string };
export function getCurrentWeekStart(today?: string): string;
export function getPreviousWeekStart(today?: string): string;
export function weekLabel(weekStart: string): string;      // "16 – 22 Nov 2026"
export function listExistingWeeks(debtors: Debtor[], closedWeeks: ClosedWeekRecord[]): string[];
// gabungan unik: semua weekStart dari tanggal transaksi + weekStart pada registri + minggu berjalan; urut menurun
export function isDateInClosedWeek(date: string, closedWeeks: ClosedWeekRecord[]): ClosedWeekRecord | null;
export function canCloseWeek(weekStart: string, today: string): { ok: boolean; reason?: string };
// ok hanya jika today >= weekEnd (Minggu sudah lewat / hari ini Minggu)
```

## 4. Model Data & Migrasi (`lib/types.ts`, `lib/storage.ts`)

### 4.1 Tipe baru

```ts
export interface ClosedWeekRecord {
  weekStart: string;   // ID minggu = tanggal Senin YYYY-MM-DD (unik)
  weekEnd: string;     // tanggal Minggu YYYY-MM-DD
  closedAt: string;    // ISO datetime saat tutup buku
  totals: {
    totalCharge: number;      // total kasbon minggu itu
    totalPayment: number;     // total pembayaran minggu itu
    totalDeposit: number;     // total deposit minggu itu
    transactionCount: number;
    activeDebtorCount: number;
  };
  perDebtor: Array<{
    debtorId: string;
    name: string;
    department?: string;
    charge: number;
    payment: number;
    deposit: number;
  }>;
}

export interface AppDataPayload {
  version: 2;
  debtors: Debtor[];
  closedWeeks: ClosedWeekRecord[];
}
```

### 4.2 Perubahan skema penyimpanan & migrasi

- Key localStorage **tetap sama**: `PAYLATER_DATA_V1` (plaintext) dan `PAYLATER_E2EE_DATA` (terenkripsi). Isinya berubah dari `Debtor[]` menjadi objek `AppDataPayload`.
- E2EE mengenkripsi **payload utuh** (debtors + closedWeeks) — registri ikut terenkripsi. Alur passphrase/session tidak berubah.
- **Migrasi V1→V2** di `loadInitialData` (dan semua jalur baca): jika hasil parse berupa `Array` → bungkus `{ version: 2, debtors: array, closedWeeks: [] }`. Bentuk baru dibaca langsung. Tidak ada perubahan pada data transaksi individual.
- `resetToSeedData` mengembalikan payload `{ version: 2, debtors: seed, closedWeeks: [] }`.

### 4.3 Refactor API storage (payload-sentris)

Fungsi publik di `lib/storage.ts` disesuaikan agar tidak ada dua sumber kebenaran untuk satu key:

- `loadInitialData(): Promise<{ debtors; closedWeeks; isE2EE; isLocked }>` — hasil load + migrasi.
- `saveAppData(debtors, closedWeeks)` menggantikan `saveDebtorsLocally` (menyimpan payload sesuai status E2EE).
- `syncWithCloud(debtors, closedWeeks, onStatusChange?)`.
- `restoreFromCloud(): Promise<AppDataPayload | null>` (sebelumnya `Debtor[]`).
- `enableE2EE / disableE2EE / unlockVault / resetToSeedData` menerima/mengembalikan payload atau menerima `(debtors, closedWeeks)`.
- `page.tsx` memegang dua state: `debtors` dan `closedWeeks` (setiap mutasi keduanya disimpan bersama via `saveAppData`).

## 5. Filter Periode (Beranda & Analitik)

### 5.1 Komponen `components/PeriodFilter.tsx` (baru)

Chip selector satu baris (scroll horizontal di layar sempit):

**[ Minggu Ini ] [ Minggu Lalu ] [ Semua ] [ Minggu Tertentu ▾ ]**

- Chip aktif memakai pola aksen tema yang sudah ada (`theme-accent-soft`).
- "Minggu Tertentu" membuka panel dropdown: daftar minggu dari `listExistingWeeks` (label + total kasbon ringkas) dengan navigasi panah mundur/maju per minggu; memilih satu minggu menetapkan `{ custom: weekStart }` dan chip menampilkan label minggunya.
- Props: `value: PeriodSelection`, `onChange`, `weeks: string[]` (daftar tersedia).

### 5.2 Semantik filter di Beranda (`app/page.tsx`)

State `period: PeriodSelection` (default `'all'`). Aturan penyaringan daftar debitur (`filteredDebtors`):

- `'all'`: perilaku saat ini tidak berubah (semua debitur, filter status/min-amount/search tetap berlaku di atasnya).
- `'current'`: tampilkan debitur yang **(a)** punya ≥1 transaksi ber tanggal dalam minggu berjalan, **atau (b)** masih punya `netDebt > 0` (utang dibawa tetap terlihat).
- `'previous'` / `custom`: hanya debitur yang punya ≥1 transaksi pada rentang minggu tersebut.
- Kartu debitur (`DebtorCardView`) menerima statistik aktivitas periode opsional: `periodStats?: { charge: number; payment: number }`, ditampilkan sebagai baris kecil "Minggu ini: kasbon X · bayar Y" di bawah saldo global. Tampilan tabel/kanban tidak diubah.

### 5.3 Kartu Ringkasan (`components/SummaryCards.tsx`)

Props ditambah `periodAnalytics` + `periodLabel: string | null`. Per kartu:

| Kartu | Sumber angka |
|---|---|
| Total Piutang Aktif | Global (tidak berubah) |
| Total Kas Masuk | Periode (payment+deposit pada rentang); rasio % dihitung terhadap kasbon periode; caption menampilkan label periode |
| Saldo Deposit | Global (tidak berubah) |
| Total Debitur | Global (tidak berubah); caption kecil menambah "N aktif {label periode}" |
| Total Item Kasbon | Periode (jumlah transaksi pada rentang); caption label periode |

### 5.4 Analitik (`components/AnalyticsDashboard.tsx`)

- Chip `PeriodFilter` ditampilkan di bagian atas **sub-tab Analitik** (tidak di sub-tab Buku Mingguan).
- Bagian baru "Rekap Periode": kasbon, kas masuk, deposit, jumlah transaksi, debitur aktif pada periode — di atas konten analitik global yang tetap ada.

### 5.5 Agregasi periode (`lib/calculations.ts`)

```ts
export function calculatePeriodAnalytics(debtors: Debtor[], weekStart: string, weekEnd: string): {
  totalCharge: number; totalPayment: number; totalDeposit: number;
  transactionCount: number; activeDebtorCount: number;
  perDebtor: Array<{ debtorId; name; department?; charge; payment; deposit; }>;
};
```

Dipakai oleh SummaryCards, Rekap Periode Analitik, **dan** untuk mengisi `ClosedWeekRecord` saat tutup buku (satu sumber kebenaran angka).

## 6. Buku Mingguan (sub-tab Analitik) — `components/WeeklyLedgerTab.tsx` (baru)

`AnalyticsDashboard` memperoleh sub-tab internal: **[ Analitik ] [ Buku Mingguan ]** (state lokal komponen).

### 6.1 Daftar minggu

Baris per minggu (urut menurun) dari `listExistingWeeks`:

- Label: "Senin 16 – Minggu 22 Nov 2026"
- Totals: kasbon · kas masuk · aktivitas bersih · jumlah transaksi
- Badge status: **Berjalan** (bukan di registri) atau **Ditutup** (ada di registri; tooltip tanggal & jam penutupan)
- Minggu tanpa transaksi apa pun tidak ditampilkan (kecuali ada di registri).

### 6.2 Tutup buku

- Tombol **Tutup Buku** pada minggu berjalan (dan minggu lama yang belum tertutup).
- Validasi `canCloseWeek`: hanya boleh bila `today >= weekEnd`. Jika masih berjalan → pesan error "Minggu ini masih berjalan hingga {Minggu, tanggal}." (Kasbon minggu berjalan tetap harus bisa dicatat sampai Minggu malam.)
- Konfirmasi lewat `ConfirmActionModal` (pola existing), ringkas angka yang akan dibekukan.
- Aksi: push `ClosedWeekRecord` (diisi dari `calculatePeriodAnalytics` pada saat itu) + simpan payload. Tidak ada mutasi pada transaksi/debitur.

### 6.3 Arsip minggu tertutup (read-only)

- Expand baris menampilkan snapshot: totals + tabel per debitur (dari `perDebtor`).
- Tombol **Ekspor CSV** (`exportWeeklyLedgerCSV`, lihat §8) dan **Unduh Snapshot JSON** (§8).
- Tombol **Buka Kembali**: konfirmasi kuat ("angka snapshot penutupan akan hilang dan minggu kembali berjalan") → hapus record dari registri + simpan. Data transaksi tidak tersentuh.

### 6.4 Impor snapshot mingguan

- Tombol **Impor Snapshot JSON** di header sub-tab; hanya menerima file dengan `format === 'paylater-weekly-snapshot'`.
- Refuse jika minggu sasaran sedang tertutup: "Minggu {label} masih tertutup. Buka Kembali dulu bila ingin mengembalikan data."
- Merge (tanpa duplikat): untuk tiap entri `perDebtor` → temukan debitur by `debtorId`; jika tidak ada, match nama (case-insensitive); jika tetap tidak ada, buat debitur baru (nama + department). Tambahkan transaksi yang `tx.id`-nya belum ada pada debitur tsb. Transaksi dengan tanggal di minggu tertutup lain ditolak sesuai §7.
- Setelah impor: totals dihitung ulang otomatis (derived); preview ringkas hasil merge ditampilkan sebelum konfirmasi akhir.

## 7. Validasi "Minggu Sudah Ditutup"

Fakta kode saat ini (diverifikasi): seluruh jalur input UI — `QuickAddTransactionModal`, `DebtorInputModal`, impor CSV, POS — **selalu memakai tanggal hari ini**; tidak ada input tanggal bebas. Titik validasi yang nyata karenanya:

- **Impor snapshot mingguan** (§6.4): transaksi dengan tanggal di minggu tertutup *lain* ditolak (difilter dengan penghitung `refusedTransactions`).
- **Guard defensif di `page.tsx`** pada `handleSaveTransaction`, `handleEditTransaction`, dan `handleDeleteTransaction`: cek `isDateInClosedWeek(date, closedWeeks)`; jika kena → batalkan mutasi + tampilkan pesan. Guard ini tidak terjangkau UI saat ini, tetapi melindungi fitur tanggal bebas di masa depan dan jalur pemulihan data.

Aturan kebekuan minggu tertutup (jalan keluar satu-satunya: **Buka Kembali**, §6.3):

- Tambah transaksi ber tanggal di minggu tertutup → tolak.
- Edit transaksi yang tanggalnya berada di minggu tertutup → tolak.
- Memindah tanggal transaksi masuk ke minggu tertutup → tolak.
- Hapus transaksi milik minggu tertutup → tolak.

Pesan: *"Minggu {label} sudah ditutup. Buka Kembali buku mingguan bila perlu mengoreksi."*

## 8. Ekspor & Backup

- **CSV mingguan** — `exportWeeklyLedgerCSV(weekStart, weekEnd, debtors, closedWeeks?)` di `lib/csv.ts` / `export.ts`, memakai mesin escape/download existing: header rekap + satu baris per transaksi minggu tsb (tanggal, hari, deskripsi, notasi, kategori, jenis, nominal). Nama file `buku_mingguan_{weekStart}_{weekEnd}.csv`.
- **Snapshot JSON mingguan** —

```json
{
  "format": "paylater-weekly-snapshot",
  "snapshotVersion": 1,
  "weekStart": "2026-11-16",
  "weekEnd": "2026-11-22",
  "closedAt": "2026-11-22T21:00:00.000Z",
  "totals": { "totalCharge": 0, "totalPayment": 0, "totalDeposit": 0, "transactionCount": 0, "activeDebtorCount": 0 },
  "perDebtor": [
    { "debtorId": "...", "name": "...", "department": "...",
      "charge": 0, "payment": 0, "deposit": 0,
      "transactions": [ /* Transaction[] pada minggu tsb, detail penuh */ ] }
  ]
}
```

  Dibangkitkan on-demand dari data asli saat tombol Unduh ditekan (bukan file yang disimpan diam-diam).
- Snapshot dapat diunduh untuk **minggu mana pun** (berjalan maupun tertutup); untuk minggu berjalan `closedAt` diisi `null`. Impor snapshot ke minggu berjalan diizinkan (merge), ke minggu tertutup ditolak (§6.4).
- **Backup JSON global** (fitur ada): `exportToJSON(debtors, closedWeeks)` kini menyertakan `closedWeeks`; tidak ada UI impor backup JSON hari ini, jadi sisi baca tidak berubah.

## 9. Sync Cloud, Firestore & Kompatibilitas (`lib/firebase.ts`)

- `syncDebtorsToFirestore` → menulis payload (atau payload terenkripsi) ke dokumen agregat `/users/{uid}/data/debtors` dengan field `version: 2`; penulisan per-debitor (`/users/{uid}/debtors/{id}`, hanya saat tidak terenkripsi) tetap berjalan untuk payload debtors.
- `fetchDebtorsFromFirestore` → `fetchAppDataFromFirestore`: menerima **bentuk lama** (`data: Debtor[]`) maupun baru (`data: AppDataPayload`) dan selalu mengembalikan `AppDataPayload` (migrasi di sisi baca) — aman saat sinkron antar perangkat lama/baru.
- Fallback `/api/sync` (route existing) tidak diubah: payload JSON pass-through.
- Firestore rules tidak berubah (dokumen masih di bawah `/users/{uid}/`).

## 10. UX & Salinan Bahasa (id-ID)

- Chip periode: "Minggu Ini", "Minggu Lalu", "Semua", "Minggu Tertentu".
- Label minggu: "Senin 16 – Minggu 22 Nov 2026" (urutan hari Indonesia).
- Badge: "Berjalan" / "Ditutup". Tombol: "Tutup Buku", "Buka Kembali", "Ekspor CSV", "Unduh Snapshot JSON", "Impor Snapshot".
- Pesan error validasi tanggal & tutup buku seperti dirinci di §6–§7.
- PWA/offline: seluruh fitur bekerja lokal; registri ikut sync saat online (mengikuti mekanisme existing).

## 11. Penanganan Error (ringkas)

| Situasi | Perlakuan |
|---|---|
| Tutup minggu yang masih berjalan | Tolak + pesan tanggal akhir minggu |
| Tutup minggu yang sudah tertutup | Tombol tidak tersedia (regulasi UI) |
| Tambah/edit/pindah/hapus transaksi di minggu tertutup | Tolak + pesan §7 (guard defensif di page.tsx; UI saat ini tidak menghasilkan tanggal tertutup) |
| Impor snapshot ke minggu tertutup | Refuse + instruksi Buka Kembali |
| Snapshot JSON rusak / format salah | Pesan file tidak valid; tidak ada perubahan state |
| `debtorId` snapshot tidak cocok | Match nama; kalau tetap tidak ada → buat debitur baru |
| `tx.id` sudah ada | Lewati (idempoten) |
| Restore cloud berbentuk lama | Migrasi otomatis ke payload V2 |

## 12. Strategi Testing

- Gaya test: `node:test` + `node:assert/strict` (mengikuti `lib/parser.test.ts`).
- Runner: `npm test` = `node --import tsx --test <file test>`; menambahkan devDependency **tsx**. Alasannya: test existing saat ini tidak dapat dijalankan Node murni (import tanpa ekstensi `.ts`, gagal `ERR_MODULE_NOT_FOUND`); tsx menyelesaikannya untuk test lama dan baru sekaligus.
- `lib/weeks.test.ts` (baru): Senin tepat; batas Minggu; akhir tahun (2026→2027), Februari kabisat; `getPreviousWeekStart`; `canCloseWeek` (belum berakhir vs sudah); `isDateInClosedWeek`; `listExistingWeeks` union + dedup + urutan.
- Test agregasi `calculatePeriodAnalytics` (transaksi lintas minggu, tepat di batas Senin/Minggu).
- Test migrasi storage V1→V2 (array → payload; payload → tetap).
- Test validasi closed-week pada merge impor snapshot (idempoten, refuse minggu tertutup).
- Komponen UI (chips, sub-tab, tutup buku) diverifikasi manual via `npm run dev` dengan seed data.
- Implementasi memakai TDD: test util ditulis lebih dulu sebelum implementasi tiap modul.

## 13. Berkas yang Disentuh

| Berkas | Perubahan |
|---|---|
| `lib/weeks.ts` | **Baru** — util minggu + `PeriodSelection` + validasi |
| `lib/weeks.test.ts` | **Baru** — test util minggu |
| `lib/appData.ts` | **Baru** — `normalizeAppData` (migrasi V1→V2, fungsi murni teruji) |
| `lib/snapshot.ts` | **Baru** — build/parse/merge snapshot mingguan (murni, teruji) |
| `lib/types.ts` | `ClosedWeekRecord`, `ClosedWeekTotals`, `ClosedWeekDebtorRow`, `AppDataPayload` |
| `lib/storage.ts` | Payload V2 + migrasi via `normalizeAppData`, refactor save/load/sync/restore/E2EE/reset |
| `lib/firebase.ts` | Payload-aware sync/fetch, toleran bentuk lama |
| `lib/calculations.ts` | `calculatePeriodAnalytics` |
| `lib/csv.ts` | `exportWeeklyLedgerCSV` |
| `lib/export.ts` | `exportToJSON(debtors, closedWeeks)` |
| `components/PeriodFilter.tsx` | **Baru** — chip pemilih periode |
| `components/WeeklyLedgerTab.tsx` | **Baru** — daftar minggu, tutup/buka, ekspor/impor |
| `components/AnalyticsDashboard.tsx` | Sub-tab internal + chip periode + Rekap Periode |
| `components/SummaryCards.tsx` | Kartu periode-aware |
| `components/DebtorCardView.tsx` | Baris statistik aktivitas periode |
| `components/CsvImportExportModal.tsx` | Teruskan `closedWeeks` ke `exportToJSON` |
| `app/page.tsx` | State `closedWeeks` & `period`, guard mutasi, wiring semua di atas |
| `README.md` | Dokumentasi fitur baru |

## 14. Kriteria Selesai

1. Chip periode berfungsi di Beranda & Analitik dengan semantik angka sesuai §5.
2. Buku Mingguan menampilkan semua minggu dari data; tutup buku mematuhi aturan §6.2; arsip read-only dengan snapshot historis.
3. Ekspor CSV & snapshot JSON mingguan menghasilkan file valid; impor snapshot idempoten dan mematuhi §6.4/§7.
4. Data lama (V1) dimigrasi tanpa kehilangan; sync Firestore & E2EE tetap berjalan dengan payload V2.
5. Semua test baru lulus; `npm run lint` dan `npm run build` bersih.
