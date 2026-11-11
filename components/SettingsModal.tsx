'use client';

import React, { useState } from 'react';
import {
  X,
  Settings,
  Store,
  User,
  Download,
  Upload,
  Type,
  Palette,
  Check,
  RotateCcw,
  Trash2,
  Cloud,
  ShieldCheck,
  Sparkles,
  LogOut,
  LogIn,
  RefreshCw,
  FileSpreadsheet,
  Sun,
  Moon,
  Monitor,
  DownloadCloud,
} from 'lucide-react';
import { AppSettings, FontChoice, ColorPalette, ThemeMode, Debtor } from '@/lib/types';
import { exportDebtorsToCSV, downloadCSV } from '@/lib/csv';
import {
  signInWithGoogle,
  logOutFromGoogle,
} from '@/lib/firebase';
import { restoreFromCloud } from '@/lib/storage';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (newSettings: AppSettings) => void;
  debtors: Debtor[];
  onImportComplete: (imported: Debtor[]) => void;
  onResetSeedData: () => void;
  onClearAllData: () => void;
  onTriggerCloudSync: () => void;
  syncState: string;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
  debtors,
  onImportComplete,
  onResetSeedData,
  onClearAllData,
  onTriggerCloudSync,
  syncState,
}) => {
  const [storeName, setStoreName] = useState(settings.storeName);
  const [ownerName, setOwnerName] = useState(settings.ownerName);
  const [selectedFont, setSelectedFont] = useState<FontChoice>(settings.fontChoice);
  const [selectedPalette, setSelectedPalette] = useState<ColorPalette>(settings.colorPalette);
  const [selectedThemeMode, setSelectedThemeMode] = useState<ThemeMode>(
    settings.themeMode || 'system'
  );
  const [autoSync, setAutoSync] = useState(settings.autoSyncEnabled);

  // Real Google Auth State
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isRestoringCloud, setIsRestoringCloud] = useState(false);

  const [activeTab, setActiveTab] = useState<'general' | 'theme' | 'google' | 'fonts' | 'data'>(
    'general'
  );
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [saveToast, setSaveToast] = useState(false);

  if (!isOpen) return null;

  const handleSaveGeneral = () => {
    const updated: AppSettings = {
      ...settings,
      storeName: storeName.trim() || 'PayLater Kantin',
      ownerName: ownerName.trim() || 'Kasir / Pengelola',
      fontChoice: selectedFont,
      colorPalette: selectedPalette,
      themeMode: selectedThemeMode,
      autoSyncEnabled: autoSync,
    };
    onSaveSettings(updated);
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2000);
  };

  const handleThemeModeChange = (mode: ThemeMode) => {
    setSelectedThemeMode(mode);
    const updated: AppSettings = { ...settings, themeMode: mode };
    onSaveSettings(updated);
  };

  const handlePaletteChange = (palette: ColorPalette) => {
    setSelectedPalette(palette);
    const updated: AppSettings = { ...settings, colorPalette: palette };
    onSaveSettings(updated);
  };

  const handleFontChange = (font: FontChoice) => {
    setSelectedFont(font);
    const updated: AppSettings = { ...settings, fontChoice: font };
    onSaveSettings(updated);
  };

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const user = await signInWithGoogle();
      const updated: AppSettings = {
        ...settings,
        googleUser: user,
      };
      onSaveSettings(updated);
      // Auto trigger sync after login
      setTimeout(() => {
        onTriggerCloudSync();
      }, 500);
    } catch (err: any) {
      setAuthError(err.message || 'Gagal login dengan Google');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    try {
      await logOutFromGoogle();
      const updated: AppSettings = {
        ...settings,
        googleUser: null,
      };
      onSaveSettings(updated);
    } catch (err: any) {
      console.warn('Logout error:', err);
    }
  };

  const handleRestoreFromCloud = async () => {
    if (!settings.googleUser) {
      alert('Silakan login dengan Google terlebih dahulu untuk memulihkan data dari cloud.');
      return;
    }
    setIsRestoringCloud(true);
    try {
      const cloudData = await restoreFromCloud();
      if (cloudData && cloudData.length > 0) {
        onImportComplete(cloudData);
        alert(`✅ Berhasil memulihkan ${cloudData.length} data debitur dari Cloud Firestore!`);
      } else {
        alert('ℹ️ Tidak ditemukan catatan debitur di cloud untuk akun ini.');
      }
    } catch (err: any) {
      alert('Gagal memulihkan dari cloud: ' + (err.message || 'Terjadi kesalahan'));
    } finally {
      setIsRestoringCloud(false);
    }
  };

  // JSON Full Backup
  const handleExportJson = () => {
    const dataStr =
      'data:text/json;charset=utf-8,' +
      encodeURIComponent(
        JSON.stringify(
          {
            version: '1.0',
            exportedAt: new Date().toISOString(),
            storeName,
            ownerName,
            debtors,
          },
          null,
          2
        )
      );
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute(
      'download',
      `backup-paylater-${new Date().toISOString().split('T')[0]}.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // JSON Restore
  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed && Array.isArray(parsed.debtors)) {
          onImportComplete(parsed.debtors);
          if (parsed.storeName) setStoreName(parsed.storeName);
          if (parsed.ownerName) setOwnerName(parsed.ownerName);
          alert(`✅ Berhasil memulihkan ${parsed.debtors.length} data debitur dari file backup JSON!`);
        } else if (Array.isArray(parsed)) {
          onImportComplete(parsed);
          alert(`✅ Berhasil memulihkan ${parsed.length} data debitur!`);
        } else {
          alert('Format JSON tidak sesuai format data PayLater.');
        }
      } catch {
        alert('Gagal membaca file JSON. Pastikan file valid.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-md">
              <Settings className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-white">
                  Pengaturan Aplikasi
                </h3>
                {saveToast && (
                  <span className="rounded bg-green-500/20 text-green-400 text-[10px] font-bold px-2 py-0.5 animate-in fade-in">
                    Tersimpan!
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Mode tema sistem, Google Firebase Firestore & profil usaha
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            title="Tutup Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 p-2 bg-slate-950/80 border-b border-slate-800 text-xs overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab('general')}
            className={`flex items-center gap-1.5 py-2 px-3 rounded-xl font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'general'
                ? 'bg-emerald-600 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Nama & Pemilik</span>
          </button>

          <button
            onClick={() => setActiveTab('theme')}
            className={`flex items-center gap-1.5 py-2 px-3 rounded-xl font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'theme'
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Tema & Mode</span>
          </button>

          <button
            onClick={() => setActiveTab('google')}
            className={`flex items-center gap-1.5 py-2 px-3 rounded-xl font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'google'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>Google & Firestore</span>
          </button>

          <button
            onClick={() => setActiveTab('fonts')}
            className={`flex items-center gap-1.5 py-2 px-3 rounded-xl font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'fonts'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span>Jenis Font</span>
          </button>

          <button
            onClick={() => setActiveTab('data')}
            className={`flex items-center gap-1.5 py-2 px-3 rounded-xl font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'data'
                ? 'bg-teal-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor & Impor</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* TAB 1: General (Nama Toko / Pemilik) */}
          {activeTab === 'general' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4 space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Nama Toko / Kantin / Usaha:
                  </label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder="Contoh: PayLater Kantin Mak Neni"
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Nama ini akan muncul pada header aplikasi, struk cetak kasir, dan pesan WhatsApp.
                  </p>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Nama Pemilik / Kasir Pengelola:
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="Contoh: Mak Neni / Mas Budi"
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Ditampilkan sebagai tanda tangan penerima pembayaran atau catatan pengelola.
                  </p>
                </div>
              </div>

              <button
                onClick={handleSaveGeneral}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-sm shadow-md transition cursor-pointer"
              >
                Simpan Profil Usaha
              </button>
            </div>
          )}

          {/* TAB 2: Tema & Mode Tampilan */}
          {activeTab === 'theme' && (
            <div className="space-y-6">
              {/* Mode Tampilan: Light / Dark / Sistem */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Mode Tampilan (Terang / Gelap / Sistem)
                  </h4>
                  <span className="text-[11px] text-emerald-400 font-medium">
                    {selectedThemeMode === 'system'
                      ? 'Otomatis Sesuai OS'
                      : selectedThemeMode === 'light'
                      ? 'Mode Terang Aktif'
                      : 'Mode Gelap Aktif'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Mode Terang (Light) */}
                  <button
                    onClick={() => handleThemeModeChange('light')}
                    className={`flex flex-col items-center p-3.5 rounded-2xl border text-center transition cursor-pointer ${
                      selectedThemeMode === 'light'
                        ? 'border-amber-400 bg-amber-500/10 ring-2 ring-amber-400/40 text-amber-300'
                        : 'border-slate-800 bg-slate-950/40 text-slate-400 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="p-2.5 rounded-xl bg-amber-400/15 text-amber-400 mb-2">
                      <Sun className="w-5 h-5 stroke-[2.5]" />
                    </div>
                    <span className="text-xs font-bold text-white">Mode Terang</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      Cerah & bersih di siang hari
                    </span>
                    {selectedThemeMode === 'light' && (
                      <span className="mt-2 text-[10px] bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-full">
                        Aktif
                      </span>
                    )}
                  </button>

                  {/* Mode Gelap (Dark) */}
                  <button
                    onClick={() => handleThemeModeChange('dark')}
                    className={`flex flex-col items-center p-3.5 rounded-2xl border text-center transition cursor-pointer ${
                      selectedThemeMode === 'dark'
                        ? 'border-indigo-500 bg-indigo-500/10 ring-2 ring-indigo-500/40 text-indigo-300'
                        : 'border-slate-800 bg-slate-950/40 text-slate-400 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="p-2.5 rounded-xl bg-indigo-400/15 text-indigo-400 mb-2">
                      <Moon className="w-5 h-5 stroke-[2.5]" />
                    </div>
                    <span className="text-xs font-bold text-white">Mode Gelap</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      Nyaman & hemat baterai
                    </span>
                    {selectedThemeMode === 'dark' && (
                      <span className="mt-2 text-[10px] bg-indigo-500 text-white font-black px-2 py-0.5 rounded-full">
                        Aktif
                      </span>
                    )}
                  </button>

                  {/* Sesuai Sistem (System) */}
                  <button
                    onClick={() => handleThemeModeChange('system')}
                    className={`flex flex-col items-center p-3.5 rounded-2xl border text-center transition cursor-pointer ${
                      selectedThemeMode === 'system'
                        ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/40 text-emerald-300'
                        : 'border-slate-800 bg-slate-950/40 text-slate-400 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="p-2.5 rounded-xl bg-emerald-400/15 text-emerald-400 mb-2">
                      <Monitor className="w-5 h-5 stroke-[2.5]" />
                    </div>
                    <span className="text-xs font-bold text-white">Otomatis (Sistem)</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      Menyesuaikan setelan perangkat
                    </span>
                    {selectedThemeMode === 'system' && (
                      <span className="mt-2 text-[10px] bg-emerald-500 text-slate-950 font-black px-2 py-0.5 rounded-full">
                        Aktif (Auto)
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Nuansa Aksen Warna */}
              <div className="space-y-3 pt-3 border-t border-slate-800">
                <span className="text-xs font-semibold text-slate-400">
                  Nuansa warna aksen aplikasi:
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {/* 1. Emerald Canteen */}
                  <button
                    onClick={() => handlePaletteChange('emerald')}
                    className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                      selectedPalette === 'emerald'
                        ? 'border-emerald-500 bg-emerald-950/30 ring-1 ring-emerald-500'
                        : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className="h-5 w-5 rounded-full bg-emerald-500 shadow-md"
                        style={{ backgroundColor: '#10b981' }}
                      />
                      {selectedPalette === 'emerald' && (
                        <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
                      )}
                    </div>
                    <h5 className="text-xs font-bold text-white mt-2">Emerald Kantin</h5>
                    <span className="text-[10px] text-slate-400">Default Segar</span>
                  </button>

                  {/* 2. Amber Gold */}
                  <button
                    onClick={() => handlePaletteChange('amber')}
                    className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                      selectedPalette === 'amber'
                        ? 'border-amber-500 bg-amber-950/30 ring-1 ring-amber-500'
                        : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="h-5 w-5 rounded-full bg-amber-500 shadow-md" />
                      {selectedPalette === 'amber' && (
                        <Check className="w-4 h-4 text-amber-400 stroke-[3]" />
                      )}
                    </div>
                    <h5 className="text-xs font-bold text-white mt-2">Amber Warung</h5>
                    <span className="text-[10px] text-slate-400">Emas Kasir Hangat</span>
                  </button>

                  {/* 3. Indigo Modern */}
                  <button
                    onClick={() => handlePaletteChange('indigo')}
                    className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                      selectedPalette === 'indigo'
                        ? 'border-indigo-500 bg-indigo-950/30 ring-1 ring-indigo-500'
                        : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="h-5 w-5 rounded-full bg-indigo-500 shadow-md" />
                      {selectedPalette === 'indigo' && (
                        <Check className="w-4 h-4 text-indigo-400 stroke-[3]" />
                      )}
                    </div>
                    <h5 className="text-xs font-bold text-white mt-2">Indigo Modern</h5>
                    <span className="text-[10px] text-slate-400">Fintech Premium</span>
                  </button>

                  {/* 4. Rose Velvet */}
                  <button
                    onClick={() => handlePaletteChange('rose')}
                    className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                      selectedPalette === 'rose'
                        ? 'border-rose-500 bg-rose-950/30 ring-1 ring-rose-500'
                        : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="h-5 w-5 rounded-full bg-rose-500 shadow-md" />
                      {selectedPalette === 'rose' && (
                        <Check className="w-4 h-4 text-rose-400 stroke-[3]" />
                      )}
                    </div>
                    <h5 className="text-xs font-bold text-white mt-2">Rose Velvet</h5>
                    <span className="text-[10px] text-slate-400">Merah Elegan</span>
                  </button>

                  {/* 5. Cyan Cyber */}
                  <button
                    onClick={() => handlePaletteChange('cyan')}
                    className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                      selectedPalette === 'cyan'
                        ? 'border-cyan-500 bg-cyan-950/30 ring-1 ring-cyan-500'
                        : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="h-5 w-5 rounded-full bg-cyan-500 shadow-md" />
                      {selectedPalette === 'cyan' && (
                        <Check className="w-4 h-4 text-cyan-400 stroke-[3]" />
                      )}
                    </div>
                    <h5 className="text-xs font-bold text-white mt-2">Cyan Cyber</h5>
                    <span className="text-[10px] text-slate-400">Biru Aqua Terang</span>
                  </button>

                  {/* 6. Monochrome */}
                  <button
                    onClick={() => handlePaletteChange('monochrome')}
                    className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                      selectedPalette === 'monochrome'
                        ? 'border-slate-400 bg-slate-800/60 ring-1 ring-slate-400'
                        : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="h-5 w-5 rounded-full bg-slate-300 shadow-md" />
                      {selectedPalette === 'monochrome' && (
                        <Check className="w-4 h-4 text-slate-200 stroke-[3]" />
                      )}
                    </div>
                    <h5 className="text-xs font-bold text-white mt-2">Monochrome</h5>
                    <span className="text-[10px] text-slate-400">Minimalis Hitam Abu</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Google Firebase & Cloud Firestore */}
          {activeTab === 'google' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-blue-900/40 bg-blue-950/20 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {settings.googleUser?.avatarUrl ? (
                      <img
                        src={settings.googleUser.avatarUrl}
                        alt="Avatar"
                        referrerPolicy="no-referrer"
                        className="h-11 w-11 rounded-2xl object-cover border border-blue-400/30 shadow-md"
                      />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-950 font-black shadow-md">
                        <span className="text-lg">G</span>
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-white">
                          Firebase Google Sign-In
                        </h4>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            settings.googleUser
                              ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {settings.googleUser ? 'TERHUBUNG' : 'BELUM LOGIN'}
                        </span>
                      </div>
                      <p className="text-xs text-blue-200/80 mt-0.5">
                        {settings.googleUser
                          ? `${settings.googleUser.name} (${settings.googleUser.email})`
                          : 'Masuk dengan akun Google untuk sinkronisasi Cloud Firestore'}
                      </p>
                    </div>
                  </div>

                  {settings.googleUser ? (
                    <button
                      onClick={handleGoogleLogout}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 transition cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar</span>
                    </button>
                  ) : (
                    <button
                      onClick={handleGoogleLogin}
                      disabled={isSigningIn}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-500 shadow-md transition cursor-pointer disabled:opacity-50"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{isSigningIn ? 'Menghubungkan...' : 'Login Google'}</span>
                    </button>
                  )}
                </div>

                {authError && (
                  <div className="mt-3 p-2.5 rounded-xl bg-rose-950/40 border border-rose-800/50 text-xs text-rose-300">
                    ⚠️ {authError}
                  </div>
                )}

                {settings.googleUser && (
                  <div className="mt-4 pt-4 border-t border-blue-900/40 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 font-medium">
                        Sinkronkan Otomatis Setiap Buka & Online:
                      </span>
                      <button
                        onClick={() => {
                          const updated = { ...settings, autoSyncEnabled: !autoSync };
                          setAutoSync(!autoSync);
                          onSaveSettings(updated);
                        }}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                          autoSync ? 'bg-emerald-500' : 'bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            autoSync ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Status Firestore:</span>
                      <span
                        className={`font-mono font-bold ${
                          syncState === 'synced' ? 'text-green-400' : 'text-emerald-400'
                        }`}
                      >
                        {syncState === 'synced'
                          ? '✅ Tersinkron di Cloud Firestore'
                          : syncState === 'syncing'
                          ? '⏳ Sedang menyinkronkan...'
                          : '⚡ Tersimpan lokal (Offline-First)'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-blue-900/30 text-[11px] text-slate-400">
                      <span className="font-bold text-slate-300 block mb-0.5">
                        Keamanan & Isolasi Data Firestore:
                      </span>
                      Data kasbon tersimpan strictly terisolasi per akun di path{' '}
                      <code className="text-blue-300 font-mono">
                        users/{settings.googleUser.uid || 'user_id'}/data/debtors
                      </code>{' '}
                      sesuai Cloud Firestore Security Rules.
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={() => {
                          onTriggerCloudSync();
                          alert('☁️ Sinkronisasi data ke Cloud Firestore berhasil dipicu!');
                        }}
                        className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-blue-600/30 hover:bg-blue-600/50 text-blue-200 border border-blue-500/30 text-xs font-bold transition cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Sinkronkan Sekarang</span>
                      </button>

                      <button
                        onClick={handleRestoreFromCloud}
                        disabled={isRestoringCloud}
                        className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                      >
                        <DownloadCloud className="w-3.5 h-3.5" />
                        <span>
                          {isRestoringCloud ? 'Memulihkan...' : 'Pulihkan dari Cloud'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: Font Typography */}
          {activeTab === 'fonts' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                  Pilih gaya huruf (tipografi) seluruh tampilan aplikasi:
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Sans Modern */}
                <div
                  onClick={() => handleFontChange('sans')}
                  className={`p-4 rounded-2xl border transition cursor-pointer ${
                    selectedFont === 'sans'
                      ? 'border-emerald-500 bg-emerald-950/20 shadow-md ring-1 ring-emerald-500/40'
                      : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white font-sans">
                      Sans Modern (Inter)
                    </span>
                    {selectedFont === 'sans' && (
                      <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 font-sans">
                    Standar modern, bersih, tajam & mudah dibaca di ponsel.
                  </p>
                  <div className="mt-3 p-2 rounded-lg bg-slate-950 border border-slate-800 font-sans text-xs text-slate-300">
                    Mas Erik: Dunhill = 44rb + Teh = 15rb
                  </div>
                </div>

                {/* 2. Monospace POS */}
                <div
                  onClick={() => handleFontChange('mono')}
                  className={`p-4 rounded-2xl border transition cursor-pointer ${
                    selectedFont === 'mono'
                      ? 'border-emerald-500 bg-emerald-950/20 shadow-md ring-1 ring-emerald-500/40'
                      : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white font-mono">
                      Monospace POS (Kasir)
                    </span>
                    {selectedFont === 'mono' && (
                      <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 font-mono">
                    Gaya struk thermal kasir & kalkulator terminal.
                  </p>
                  <div className="mt-3 p-2 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs text-slate-300">
                    Mas Erik: Dunhill = 44rb + Teh = 15rb
                  </div>
                </div>

                {/* 3. Handwritten Casual */}
                <div
                  onClick={() => handleFontChange('handwriting')}
                  className={`p-4 rounded-2xl border transition cursor-pointer ${
                    selectedFont === 'handwriting'
                      ? 'border-emerald-500 bg-emerald-950/20 shadow-md ring-1 ring-emerald-500/40'
                      : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-white tracking-wide">
                      Handwritten (Coretan Santai)
                    </span>
                    {selectedFont === 'handwriting' && (
                      <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Gaya catatan buku notepad tulisan tangan asli.
                  </p>
                  <div
                    className="mt-3 p-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-amber-300"
                    style={{ fontFamily: '"Caveat", "Segoe Print", cursive' }}
                  >
                    Mas Erik: Dunhill = 44rb + Teh = 15rb
                  </div>
                </div>

                {/* 4. Rounded Friendly */}
                <div
                  onClick={() => handleFontChange('rounded')}
                  className={`p-4 rounded-2xl border transition cursor-pointer ${
                    selectedFont === 'rounded'
                      ? 'border-emerald-500 bg-emerald-950/20 shadow-md ring-1 ring-emerald-500/40'
                      : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">
                      Rounded Friendly
                    </span>
                    {selectedFont === 'rounded' && (
                      <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Tipografi kurva membulat yang ramah dan nyaman.
                  </p>
                  <div className="mt-3 p-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300">
                    Mas Erik: Dunhill = 44rb + Teh = 15rb
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: Ekspor & Impor Data */}
          {activeTab === 'data' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Ekspor & Unduh Cadangan
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    onClick={() => {
                      downloadCSV(exportDebtorsToCSV(debtors), 'paylater-debtors.csv');
                    }}
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-slate-950 text-xs font-bold shadow-md transition cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 stroke-[2.5]" />
                    <span>Ekspor File Excel / CSV</span>
                  </button>

                  <button
                    onClick={handleExportJson}
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 transition cursor-pointer"
                  >
                    <Download className="w-4 h-4 stroke-[2.5]" />
                    <span>Backup Penuh File JSON</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Impor & Pulihkan Data
                </h4>

                <div className="relative">
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportJson}
                    className="hidden"
                    id="restore-json-input"
                  />
                  <label
                    htmlFor="restore-json-input"
                    className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-bold transition cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-emerald-400 stroke-[2.5]" />
                    <span>Pulihkan dari File Backup JSON</span>
                  </label>
                </div>
              </div>

              <div className="rounded-2xl border border-amber-900/30 bg-amber-950/10 p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Tindakan Reset
                </h4>

                <div className="space-y-2">
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          'Muat ulang seluruh data contoh persis seperti catatan tulisan tangan di gambar foto?'
                        )
                      ) {
                        onResetSeedData();
                        alert('✅ Data berhasil dimuat ulang sesuai gambar foto catatan kasbon!');
                        onClose();
                      }
                    }}
                    className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-bold transition cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 stroke-[2.5]" />
                    <span>Muat Ulang Data Asli Catatan Gambar Foto</span>
                  </button>

                  {!showClearConfirm ? (
                    <button
                      onClick={() => setShowClearConfirm(true)}
                      className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl text-rose-400 hover:bg-rose-950/30 text-xs font-semibold transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Kosongkan Seluruh Database</span>
                    </button>
                  ) : (
                    <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-800/50 space-y-2">
                      <p className="text-xs text-rose-300">
                        ⚠️ Yakin ingin menghapus semua debitur dan kasbon?
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            onClearAllData();
                            setShowClearConfirm(false);
                            onClose();
                          }}
                          className="flex-1 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                        >
                          Ya, Hapus Semua
                        </button>
                        <button
                          onClick={() => setShowClearConfirm(false)}
                          className="flex-1 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
