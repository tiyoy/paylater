# PayLater — Buku Kasbon & Piutang Kantin/Toko (PWA Offline-First)

Aplikasi pencatatan kasbon, piutang, dan paylater kantin/toko/kantor modern berbasis **PWA (Progressive Web App)** yang bekerja secara **Offline-First**, dilengkapi sinkronisasi otomatis **Google Firebase Firestore**, sistem keamanan **Isolasi Pengguna & Enkripsi E2EE**, serta **Tema Light/Dark Mode yang Adaptif Sesuai Sistem**.

---

## ✨ Fitur Utama

- ⚡ **Offline-First**: Aplikasi dapat digunakan secara penuh tanpa koneksi internet. Semua data tersimpan instan di penyimpanan lokal (*Local Storage / IndexedDB*) dan otomatis disinkronkan ke cloud saat perangkat kembali online.
- 🌓 **Tema Adaptif (Light / Dark / Auto Sistem)**:
  - **Mode Terang (Light)**: Tampilan bersih, kontras tinggi, dan nyaman untuk penggunaan siang hari.
  - **Mode Gelap (Dark)**: Tampilan elegan berlatar gelap yang nyaman di mata dan hemat konsumsi daya baterai.
  - **Otomatis (Sesuai Sistem)**: Menyesuaikan mode tampilan sistem operasi perangkat pengguna secara real-time via `prefers-color-scheme`.
  - Dilengkapi tombol *quick toggle* di bilah navigasi atas (Header) dan pilihan palet warna aksen (*Emerald*, *Amber*, *Indigo*, *Rose*, *Cyan*, *Monochrome*).
- 🔐 **Autentikasi Google Firebase**: Login resmi menggunakan Firebase Auth (`signInWithPopup`) dengan sesi yang tersimpan lokal untuk akses offline instan.
- ☁️ **Cloud Firestore Data Isolation**:
  - Seluruh data kasbon dan pengaturan tersimpan secara strictly terisolasi per pengguna pada dokumen `/users/{userId}/**` sesuai aturan keamanan Cloud Firestore.
  - Auto-sinkronisasi saat membuka aplikasi dan ketika jaringan internet terhubung kembali.
  - Tombol **Tarik / Pulihkan Data dari Cloud** untuk memulihkan seluruh kasbon saat berganti perangkat.
- 🛡️ **Enkripsi End-to-End (E2EE) AES-GCM 256-bit**: Opsi proteksi ekstra dengan master sandi (*passphrase*) untuk mengenkripsi seluruh buku kasbon sebelum disimpan atau dicadangkan ke awan.
- 🧮 **Kalkulator Notasi Cepat (Smart Expression)**: Masukkan transaksi layaknya mencatat di buku catatan fisik, contoh: `Gorengan = 20rb + Dunhill = 44rb`.
- 📱 **4 Mode Tampilan Fleksibel**:
  - **Kartu (Cards View)**: Tampilan kartu modern per debitur dengan riwayat transaksi cepat.
  - **Tabel Spreadsheet**: Format tabel ringkas untuk pemantauan massal.
  - **Kanban Status**: Pengelompokan status debitur (*Belum Bayar*, *Cicil/Sebagian*, *Lunas*, *Deposit*).
  - **Kasir Seluler (Quick POS)**: Tombol sentuh cepat untuk kasir kantin/warung.
- 📲 **PWA (Progressive Web App)**: Dapat diinstal langsung di layar utama smartphone (Android & iOS) maupun desktop (Windows, Mac, Linux) tanpa melalui App Store.
- 📊 **Dashboard Analitik & Peringkat Debitur**: Statistik kas masuk, piutang aktif, rasio penagihan, serta peringkat kasbon terbanyak.
- 🗓️ **Filter Periode Mingguan**: Pilih **Minggu Ini**, **Minggu Lalu**, **Semua**, atau minggu tertentu (Senin–Minggu) di Beranda dan Analitik. Angka kas masuk & item kasbon mengikuti periode, sedangkan piutang aktif dan jumlah debitur tetap global.
- 📚 **Buku Mingguan (Tutup Buku & Arsip)**: Sub-tab di modal Analitik untuk menutup buku per minggu. Minggu tertutup menjadi arsip *read-only* (transaksi beku dan sisa hutang tetap terbawa ke minggu berikutnya), dapat diekspor ke CSV, diunduh sebagai snapshot JSON, diimpor kembali, atau dibuka kembali bila perlu koreksi.
- 📄 **Ekspor & Impor**:
  - Ekspor data ke format **Excel / CSV**.
  - Backup penuh & restore file **JSON**.
  - Bagikan tagihan/rekap kasbon langsung ke **WhatsApp** debitur.

---

## 🛠️ Teknologi yang Digunakan

- **Framework**: [Next.js 15 (App Router)](https://nextjs.org/) & [React 19](https://react.dev/)
- **Bahasa**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
- **Autentikasi & Database Cloud**: [Google Firebase Auth & Cloud Firestore](https://firebase.google.com/)
- **Ikonografi**: [Lucide React](https://lucide.dev/)
- **Animasi & Efek**: [Motion](https://motion.dev/) & Canvas Confetti

---

## 🚀 Panduan Memulai Cepat

### 1. Prasyarat
- [Node.js](https://nodejs.org/) versi 18 ke atas (direkomendasikan versi 20+ atau 24+).
- Paket manajer `npm`.

### 2. Instalasi Dependensi
Clone repository ini dan jalankan instalasi:
```bash
npm install
```

### 3. Konfigurasi Firebase (`.env.local`)
Salin file `.env.example` menjadi `.env.local`:
```bash
cp .env.example .env.local
```

Isi kredensial Firebase Web App dari [Firebase Console](https://console.firebase.google.com/) (*Project Settings -> General -> Your apps*):
```env
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSy...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=nama-projek-anda.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=nama-projek-anda
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=nama-projek-anda.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1234567890
NEXT_PUBLIC_FIREBASE_APP_ID=1:1234567890:web:...
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=
NEXT_PUBLIC_FIREBASE_DATABASE_ID=(default)
```

> **Catatan:** Aplikasi **tidak** memakai kredensial Firebase cadangan. Tanpa `.env.local`, aplikasi tetap berjalan penuh secara offline (Local Storage), tetapi fitur login/cloud dinonaktifkan sampai variabel `NEXT_PUBLIC_FIREBASE_*` diisi. Ini mencegah data pengguna tersimpan tanpa sengaja di proyek Firebase milik pihak lain.

### 4. Menjalankan Aplikasi (Mode Pengembangan)
```bash
npm run dev
```
Buka browser di `http://localhost:3000`.

### 5. Membangun untuk Produksi
```bash
npm run build
npm start
```

### 6. Menjalankan Test Otomatis
```bash
npm test
```
Perintah ini menjalankan seluruh unit test (`node:test` + `tsx`): parser, CSV, tanggal lokal, QR, util minggu, agregasi periode, normalisasi payload, dan snapshot buku mingguan.

### 7. Deploy Otomatis ke Vercel Hobby via GitHub

Vercel mendukung Next.js, termasuk Route Handler, sehingga aplikasi ini dapat di-deploy tanpa mengubahnya menjadi static export. Paket **Hobby** gratis untuk proyek personal dan penggunaan nonkomersial; pastikan penggunaan Anda sesuai [ketentuan paket Hobby](https://vercel.com/docs/plans/hobby) dan batas kuotanya.

#### A. Hubungkan repository GitHub

1. Pastikan repository sudah di-push ke GitHub.
2. Masuk ke [Vercel](https://vercel.com/) menggunakan akun GitHub, lalu pilih **Add New → Project**.
3. Import repository proyek ini dan izinkan Vercel mengakses repository tersebut.
4. Pastikan **Framework Preset** terdeteksi sebagai **Next.js** dan **Root Directory** menunjuk ke folder utama yang berisi `package.json`.
5. Pilih branch produksi, umumnya `main`, kemudian pilih **Deploy**. Vercel akan menjalankan build Next.js dan menyediakan domain `*.vercel.app`.

Setelah repository terhubung, setiap push ke branch produksi otomatis membuat deployment production baru. Push ke branch lain atau pull request akan membuat Preview Deployment. Atur branch produksi dan perilaku deployment dari pengaturan proyek Vercel.

#### B. Atur variabel Firebase

Sebelum deployment pertama (atau sebelum mengandalkan fitur Firebase), buka **Project → Settings → Environment Variables** di Vercel. Tambahkan variabel berikut dengan nilai Firebase Web App Anda:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=
NEXT_PUBLIC_FIREBASE_DATABASE_ID=
```

Pilih environment yang sesuai, minimal **Production**; tambahkan **Preview** dan **Development** jika dibutuhkan. Variabel `NEXT_PUBLIC_*` dimasukkan ke bundle browser saat build, jadi perubahan nilainya memerlukan deployment ulang. Jangan commit `.env.local` atau kredensial privat ke GitHub. Nilai `NEXT_PUBLIC_*` dapat dilihat pengguna di browser dan tidak boleh berisi rahasia server.

#### C. Firebase Authentication dan sinkronisasi

- Tambahkan domain produksi Vercel (contoh: `nama-proyek.vercel.app`, atau domain kustom) ke **Firebase Console → Authentication → Settings → Authorized domains** agar login Google dapat digunakan.
- Pastikan Authentication dan Cloud Firestore aktif pada proyek Firebase yang sama dengan nilai environment Vercel.
- Sinkronisasi data lintas perangkat tersimpan melalui Firestore saat pengguna login. Tidak ada endpoint server cadangan: tanpa login, data hanya tersimpan di perangkat (offline-first) dan tidak dikirim ke mana pun.
- Saat login di perangkat baru, aplikasi membaca backup cloud terlebih dahulu dan tidak menimpa backup yang lebih baru. Jika cloud berisi data yang lebih baru dari perangkat, unggahan otomatis ditahan; gunakan tombol **Pulihkan dari Cloud** untuk mengambilnya.
- Aturan Firestore tetap di-deploy terpisah setelah memilih proyek Firebase yang benar:

  ```bash
  firebase login
  firebase use --add
  firebase deploy --only firestore:rules
  ```

  Perintah di atas menerapkan aturan Firestore dan tidak mengubah deployment aplikasi di Vercel.

---

## 🔒 Aturan Keamanan Firestore (`firestore.rules`)

Aplikasi ini menggunakan aturan keamanan Cloud Firestore yang ketat dan memastikan data setiap pengguna hanya dapat dibaca dan ditulis oleh pemilik akun yang sah (`request.auth.uid == userId`):

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    function isOwner(userId) {
      return isSignedIn() && request.auth.uid == userId;
    }

    // Isolasi data debitur dan pengaturan per akun Google
    match /users/{userId} {
      allow read, write: if isOwner(userId);

      match /{document=**} {
        allow read, write: if isOwner(userId);
      }
    }

    // Dokumen uji konektivitas
    match /test/{testId} {
      allow read: if true;
      allow write: if isSignedIn();
    }
  }
}
```

Untuk menerapkan aturan ini ke proyek Firebase Anda:
```bash
firebase deploy --only firestore:rules
```

---

## 📂 Struktur Proyek

```
paylater-buku-kasbon-piutang-pwa/
├── app/
│   ├── globals.css          # Styling Tailwind CSS & override Light/Dark Mode
│   ├── layout.tsx           # Root layout, meta PWA & script inisialisasi tema instan
│   ├── manifest.ts          # Konfigurasi PWA Manifest
│   ├── page.tsx             # Halaman utama & orkestrasi sync/tema/auth
├── components/
│   ├── Header.tsx           # Navigasi atas, quick theme switch & status Google user
│   ├── SettingsModal.tsx    # Modal pengaturan tema sistem, Google Auth, font & data
│   ├── CloudSyncModal.tsx   # Modal status Firestore sync, isolasi data & restore
│   ├── DebtorCardView.tsx   # Tampilan kartu debitur
│   ├── DebtorTableView.tsx  # Tampilan tabel spreadsheet
│   ├── DebtorKanbanView.tsx # Tampilan kanban status
│   ├── QuickPosView.tsx     # Tampilan kasir sentuh cepat (POS)
│   ├── PeriodFilter.tsx     # Pemilih periode minggu (Minggu Ini/Lalu/Semua/Tertentu)
│   ├── WeeklyLedgerTab.tsx  # Sub-tab buku mingguan: tutup/buka buku, arsip, ekspor/impor
│   └── SummaryCards.tsx     # Kartu metrik total piutang, kas masuk & statistik
├── lib/
│   ├── firebase.ts          # Inisialisasi Firebase Auth & Cloud Firestore sync engine
│   ├── storage.ts           # Offline-first storage, sync controller & theme DOM manager
│   ├── weeks.ts             # Util minggu Senin–Minggu, label & validasi tutup buku
│   ├── snapshot.ts          # Build/parse/merge snapshot mingguan JSON
│   ├── appData.ts           # Normalisasi payload v1 → v2 (debtors + closedWeeks)
│   ├── crypto.ts            # Enkripsi & dekripsi E2EE AES-GCM 256-bit
│   ├── calculations.ts      # Penghitungan saldo, kategori & analitik kasbon
│   └── types.ts             # Definisi TypeScript (Debtor, ThemeMode, AppSettings, dll.)
├── firestore.rules          # Cloud Firestore Security Rules
├── firebase.json            # Konfigurasi Firebase CLI
├── .env.example             # Contoh variabel lingkungan Firebase
└── README.md                # Dokumentasi proyek
```

---

## 📄 Lisensi

Didistribusikan di bawah lisensi MIT. Bebas digunakan, dimodifikasi, dan didistribusikan untuk kebutuhan usaha kantin, warung, toko, maupun kantor Anda.
