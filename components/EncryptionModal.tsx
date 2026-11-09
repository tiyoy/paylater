'use client';

import React, { useState } from 'react';
import { X, ShieldCheck, ShieldAlert, Lock, Unlock, Key, CheckCircle, AlertCircle } from 'lucide-react';
import { Debtor } from '@/lib/types';

interface EncryptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  isE2EE: boolean;
  isLocked: boolean;
  onEnableE2EE: (passphrase: string) => Promise<boolean>;
  onDisableE2EE: () => Promise<boolean>;
  onUnlockVault: (passphrase: string) => Promise<{ success: boolean; debtors?: Debtor[]; error?: string }>;
}

export const EncryptionModal: React.FC<EncryptionModalProps> = ({
  isOpen,
  onClose,
  isE2EE,
  isLocked,
  onEnableE2EE,
  onDisableE2EE,
  onUnlockVault,
}) => {
  const [passphrase, setPassphrase] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [unlockPass, setUnlockPass] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (passphrase.length < 6) {
      setErrorMsg('Kata sandi master minimal 6 karakter.');
      return;
    }
    if (passphrase !== confirmPass) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setIsProcessing(true);
    try {
      const ok = await onEnableE2EE(passphrase);
      if (ok) {
        setSuccessMsg('Enkripsi End-to-End (AES-256-GCM) berhasil diaktifkan!');
        setPassphrase('');
        setConfirmPass('');
        setTimeout(() => onClose(), 1500);
      } else {
        setErrorMsg('Gagal mengaktifkan enkripsi.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan sistem enkripsi.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsProcessing(true);
    try {
      const res = await onUnlockVault(unlockPass);
      if (res.success) {
        setSuccessMsg('Brankas berhasil dibuka!');
        setUnlockPass('');
        setTimeout(() => onClose(), 1000);
      } else {
        setErrorMsg(res.error || 'Kata sandi salah.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDisable = async () => {
    if (!confirm('Apakah Anda yakin ingin menonaktifkan enkripsi E2EE? Data akan disimpan dalam format teks JSON lokal standar.')) {
      return;
    }
    setIsProcessing(true);
    try {
      await onDisableE2EE();
      setSuccessMsg('Enkripsi E2EE dinonaktifkan.');
      setTimeout(() => onClose(), 1200);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div
              className={`p-2 rounded-xl ${
                isE2EE
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {isE2EE ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Keamanan & Enkripsi End-to-End</h3>
              <p className="text-xs text-slate-400">Web Crypto AES-GCM 256-Bit</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status explanation */}
        <div className="mt-4 p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-2">
          <div className="flex items-center gap-2 font-bold text-white">
            <Key className="w-4 h-4 text-emerald-400" />
            <span>Privasi Maksimal: Kunci Milik Pengguna</span>
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Data kasbon dan nama rekan Anda dienkripsi langsung di browser dengan algoritma standar militer{' '}
            <strong className="text-white">AES-256-GCM</strong> dan diturunkan dengan kunci{' '}
            <strong className="text-white">PBKDF2 (100.000 putaran)</strong>. Bahkan server cloud hanya menerima teks sandi terenkripsi.
          </p>
        </div>

        {errorMsg && (
          <div className="mt-3 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mt-3 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle className="w-4 h-4 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* State 1: Locked Vault */}
        {isE2EE && isLocked ? (
          <form onSubmit={handleUnlock} className="mt-4 space-y-3">
            <div className="text-center py-2">
              <Lock className="mx-auto w-8 h-8 text-amber-400 mb-2" />
              <h4 className="text-sm font-bold text-white">Brankas Data Terkunci</h4>
              <p className="text-xs text-slate-400">
                Masukkan kata sandi master untuk mendekripsi catatan kasbon Anda.
              </p>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Kata Sandi Master:
              </label>
              <input
                type="password"
                required
                autoFocus
                value={unlockPass}
                onChange={(e) => setUnlockPass(e.target.value)}
                placeholder="Masukkan kata sandi..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isProcessing}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-slate-950 transition flex items-center justify-center gap-1.5 shadow-md"
            >
              <Unlock className="w-4 h-4" />
              <span>Buka Brankas</span>
            </button>
          </form>
        ) : isE2EE && !isLocked ? (
          /* State 2: E2EE Active & Unlocked */
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-300 font-semibold">
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" />
                Enkripsi E2EE Aktif & Terlindungi
              </span>
              <span className="text-[10px] bg-emerald-500/20 px-2 py-0.5 rounded font-mono">
                AES-GCM 256
              </span>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleDisable}
                disabled={isProcessing}
                className="w-full py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-bold text-rose-300 transition"
              >
                Nonaktifkan Enkripsi E2EE
              </button>
            </div>
          </div>
        ) : (
          /* State 3: E2EE Inactive, enable form */
          <form onSubmit={handleEnable} className="mt-4 space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Buat Kata Sandi Master:
              </label>
              <input
                type="password"
                required
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Minimal 6 karakter..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Ulangi Kata Sandi:
              </label>
              <input
                type="password"
                required
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                placeholder="Konfirmasi kata sandi..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isProcessing}
              className="w-full mt-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-slate-950 transition flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Aktifkan Enkripsi E2EE Sekarang</span>
            </button>
          </form>
        )}

        <div className="mt-5 pt-3 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
