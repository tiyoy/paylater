import type {Metadata, Viewport} from 'next';
import { FONT_OPTIONS, LEGACY_FONT_CHOICES } from '@/lib/fonts';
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
    var fontOptions = ${JSON.stringify(FONT_OPTIONS)};
    var legacyFontChoices = ${JSON.stringify(LEGACY_FONT_CHOICES)};
    var raw = localStorage.getItem('PAYLATER_APP_SETTINGS_V1');
    var mode = 'system';
    var font = 'default';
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
    font = legacyFontChoices[font] || font;
    var selectedFont = fontOptions.find(function(option) { return option.id === font; }) || fontOptions[0];
    html.setAttribute('data-font', selectedFont.id);
    if (selectedFont.family) {
      html.style.setProperty('--font-sans', selectedFont.family);
    } else {
      html.style.removeProperty('--font-sans');
    }
    if (document.body) document.body.setAttribute('data-font', selectedFont.id);
    var fontLink = document.getElementById('paylater-google-font');
    if (selectedFont.google) {
      var googleFontsOrigin = 'https://fonts.googleapis.com';
      var googleFontsStaticOrigin = 'https://fonts.gstatic.com';
      if (!document.head.querySelector('link[rel="preconnect"][href="' + googleFontsOrigin + '"]')) {
        var fontsPreconnect = document.createElement('link');
        fontsPreconnect.rel = 'preconnect';
        fontsPreconnect.href = googleFontsOrigin;
        document.head.appendChild(fontsPreconnect);
      }
      if (!document.head.querySelector('link[rel="preconnect"][href="' + googleFontsStaticOrigin + '"]')) {
        var staticPreconnect = document.createElement('link');
        staticPreconnect.rel = 'preconnect';
        staticPreconnect.href = googleFontsStaticOrigin;
        staticPreconnect.crossOrigin = 'anonymous';
        document.head.appendChild(staticPreconnect);
      }
      if (!fontLink) {
        fontLink = document.createElement('link');
        fontLink.id = 'paylater-google-font';
        fontLink.rel = 'stylesheet';
        document.head.appendChild(fontLink);
      }
      var fontStylesheetHref = 'https://fonts.googleapis.com/css2?family=' + selectedFont.google + ':wght@400;700&display=swap';
      if (fontLink.href !== fontStylesheetHref) fontLink.href = fontStylesheetHref;
    } else if (fontLink) {
      fontLink.remove();
    }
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
