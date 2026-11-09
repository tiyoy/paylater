import type {Metadata, Viewport} from 'next';
import './globals.css';

export const viewport: Viewport = {
  themeColor: '#0f172a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export const metadata: Metadata = {
  title: 'PayLater — Buku Kasbon & Piutang Kantin/Kantor',
  description: 'Aplikasi pencatatan kasbon, piutang, dan paylater kantin/kantor offline-first dengan Firebase Auth, Firestore sync, enkripsi E2EE, ekspor/impor CSV, dashboard analitik, dan mode adaptif sistem.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'PayLater',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
  openGraph: {
    title: 'PayLater — Buku Kasbon & Piutang Kantin/Kantor',
    description: 'Catat kasbon dan piutang dengan kalkulator ekspresi, ekspor CSV, enkripsi E2EE, dan sinkronisasi otomatis Google Firestore.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PayLater — Buku Kasbon & Piutang Kantin/Kantor',
    description: 'Catat kasbon dan piutang dengan kalkulator ekspresi, ekspor CSV, enkripsi E2EE, dan sinkronisasi otomatis Google Firestore.',
  },
};

const themeInitScript = `
(function() {
  try {
    var raw = localStorage.getItem('PAYLATER_APP_SETTINGS_V1');
    var mode = 'system';
    var font = 'sans';
    var theme = 'emerald';
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed.themeMode) mode = parsed.themeMode;
      if (parsed.fontChoice) font = parsed.fontChoice;
      if (parsed.colorPalette) theme = parsed.colorPalette;
    }
    var isDark = true;
    if (mode === 'light') {
      isDark = false;
    } else if (mode === 'system') {
      isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    var html = document.documentElement;
    html.classList.remove('light', 'dark');
    html.classList.add(isDark ? 'dark' : 'light');
    html.setAttribute('data-theme-mode', isDark ? 'dark' : 'light');
    html.setAttribute('data-theme', theme);
  } catch (e) {}
})();
`;

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="id" className="dark" suppressHydrationWarning>
      <body
        className="min-h-screen bg-slate-950 text-slate-100 antialiased selection:bg-emerald-500 selection:text-slate-950 font-sans transition-colors duration-200"
        suppressHydrationWarning
      >
        <script
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
          suppressHydrationWarning
        />
        {children}
      </body>
    </html>
  );
}
