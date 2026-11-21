'use client';

import React, { useState } from 'react';
import { KeyRound, Loader2, LockKeyhole, ShieldCheck } from 'lucide-react';

interface VaultLockScreenProps {
  storeName?: string;
  onUnlock: (
    passphrase: string
  ) => Promise<{ success: boolean; error?: string }>;
}

/**
 * Blocking screen shown when the E2EE vault exists but has not been unlocked.
 * It deliberately hides the whole ledger and prevents any write/sync action.
 */
export const VaultLockScreen: React.FC<VaultLockScreenProps> = ({
  storeName = 'PayLater Kantin',
  onUnlock,
}) => {
  const [passphrase, setPassphrase] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!passphrase.trim()) {
      setErrorMsg('Masukkan kata sandi master terlebih dahulu.');
      return;
    }

    setIsProcessing(true);
    try {
      const result = await onUnlock(passphrase);
      if (!result.success) {
        setErrorMsg(result.error || 'Kata sandi salah.');
        setPassphrase('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuka brankas.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-10 text-slate-100">
      <div className="w-full max-w-sm rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
            <LockKeyhole className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-black text-white">{storeName}</h1>
            <p className="text-xs text-slate-400">Brankas kasbon terenkripsi</p>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-emerald-500/20 bg-emerald-950/20 p-4 text-xs leading-relaxed text-slate-300">
          <p className="flex items-center gap-2 font-bold text-emerald-300">
            <ShieldCheck className="h-4 w-4" /> AES-GCM 256 • PBKDF2
          </p>
          <p className="mt-1.5 text-slate-400">
            Semua data kasbon masih terenkripsi di perangkat ini. Masukkan kata sandi master
            untuk membukanya. Tanpa kata sandi, data tidak dapat dipulihkan.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <label
            htmlFor="vault-passphrase"
            className="block text-xs font-semibold text-slate-300"
          >
            Kata Sandi Master
          </label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="vault-passphrase"
              type="password"
              autoFocus
              autoComplete="current-password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Masukkan kata sandi..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={isProcessing}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 shadow-md transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {isProcessing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LockKeyhole className="h-4 w-4" />
            )}
            <span>{isProcessing ? 'Membuka brankas...' : 'Buka Brankas'}</span>
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-500">
          Tidak ada sinkronisasi cloud selama brankas terkunci, sehingga backup tidak akan
          tertimpa data kosong.
        </p>
      </div>
    </div>
  );
};
