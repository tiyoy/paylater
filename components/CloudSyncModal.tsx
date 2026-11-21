'use client';

import React, { useState } from 'react';
import {
  X,
  Cloud,
  RefreshCw,
  HardDrive,
  DownloadCloud,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { SyncState, GoogleAccount, ActionResult } from '@/lib/types';

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  syncState: SyncState;
  lastSyncTime: string | null;
  onTriggerSync: () => Promise<ActionResult>;
  onRestoreFromCloud?: () => Promise<ActionResult>;
  googleUser?: GoogleAccount | null;
  onOpenSettings?: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  onClose,
  syncState,
  lastSyncTime,
  onTriggerSync,
  onRestoreFromCloud,
  googleUser,
  onOpenSettings,
}) => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState('');
  const [feedbackType, setFeedbackType] = useState<'success' | 'error'>('success');

  if (!isOpen) return null;

  const handleManualSync = async () => {
    setIsSyncing(true);
    setSyncFeedback('');
    try {
      const result = await onTriggerSync();
      setFeedbackType(result.success ? 'success' : 'error');
      setSyncFeedback(`${result.success ? '✅' : '⚠️'} ${result.message}`);
    } catch (err) {
      setFeedbackType('error');
      setSyncFeedback(
        '⚠️ ' + (err instanceof Error ? err.message : 'Sinkronisasi gagal. Data lokal tetap aman.')
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleManualRestore = async () => {
    if (!onRestoreFromCloud) return;
    setIsRestoring(true);
    setSyncFeedback('');
    try {
      const result = await onRestoreFromCloud();
      setFeedbackType(result.success ? 'success' : 'error');
      setSyncFeedback(`${result.success ? '✅' : '⚠️'} ${result.message}`);
    } catch (err) {
      setFeedbackType('error');
      setSyncFeedback(
        '⚠️ ' + (err instanceof Error ? err.message : 'Gagal memulihkan dari cloud')
      );
    } finally {
      setIsRestoring(false);
    }
  };

  const formattedTime = lastSyncTime
    ? new Date(lastSyncTime).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Belum pernah';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Google Firestore Cloud Sync</h3>
              <p className="text-xs text-slate-400">Offline-First & Auto Sinkronisasi</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Account Info */}
        <div className="mt-4 p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            {googleUser?.avatarUrl ? (
              <img
                src={googleUser.avatarUrl}
                alt="Avatar"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-emerald-500/30 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center text-slate-300 shrink-0">
                <User className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {googleUser ? googleUser.name : 'Belum Login Akun Google'}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {googleUser ? googleUser.email : 'Login di Pengaturan untuk backup online'}
              </p>
            </div>
          </div>

          {!googleUser && onOpenSettings && (
            <button
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shrink-0 transition cursor-pointer"
            >
              Login
            </button>
          )}
        </div>

        {/* Sync Status Card */}
        <div className="mt-3 p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-semibold">Status Awan:</span>
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  syncState === 'synced'
                    ? 'bg-green-400 animate-pulse'
                    : syncState === 'syncing'
                    ? 'bg-blue-400 animate-spin'
                    : 'bg-amber-400'
                }`}
              />
              <span className="text-xs font-bold text-white">
                {syncState === 'synced'
                  ? 'Tersinkron Otomatis'
                  : syncState === 'syncing'
                  ? 'Sedang Menyinkronkan...'
                  : syncState === 'pending'
                  ? 'Tertunda (perlu koneksi/restore)'
                  : 'Mode Offline'}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-900">
            <span className="text-slate-400">Sinkronisasi Terakhir:</span>
            <span className="font-mono font-bold text-slate-200">{formattedTime}</span>
          </div>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-900">
            <span className="text-slate-400">Penyimpanan Lokal:</span>
            <span className="font-bold text-green-400 flex items-center gap-1">
              <HardDrive className="w-3.5 h-3.5" />
              Aktif (Offline-First / PWA)
            </span>
          </div>

          {googleUser && googleUser.uid && (
            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-900">
              <span className="text-slate-400">Isolasi Database:</span>
              <span className="font-mono text-[11px] text-blue-300 flex items-center gap-1 truncate max-w-[200px]">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                users/{googleUser.uid.substring(0, 8)}...
              </span>
            </div>
          )}
        </div>

        {/* Background info */}
        <p className="mt-4 text-xs text-slate-400 leading-relaxed">
          ⚡ <strong>Offline-First:</strong> Aplikasi selalu dapat digunakan tanpa internet. Saat terkoneksi kembali, perubahan akan disinkronkan otomatis ke Google Firestore Anda.
        </p>

        {syncFeedback && (
          <div
            className={`mt-3 p-2.5 rounded-lg text-xs font-semibold text-center border ${
              feedbackType === 'success'
                ? 'bg-green-500/20 text-green-300 border-green-500/30'
                : 'bg-rose-500/20 text-rose-200 border-rose-500/30'
            }`}
          >
            {syncFeedback}
          </div>
        )}

        {/* Sync action buttons */}
        <div className="mt-5 space-y-2">
          <button
            onClick={handleManualSync}
            disabled={isSyncing}
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-bold text-white transition flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}</span>
          </button>

          {googleUser && onRestoreFromCloud && (
            <button
              onClick={handleManualRestore}
              disabled={isRestoring}
              className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-bold text-slate-200 border border-slate-700 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <DownloadCloud className={`w-4 h-4 ${isRestoring ? 'animate-bounce' : ''}`} />
              <span>{isRestoring ? 'Memulihkan...' : 'Tarik / Pulihkan Data dari Firestore'}</span>
            </button>
          )}
        </div>

        <div className="mt-5 pt-3 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
