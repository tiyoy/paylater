'use client';

import React, { useState } from 'react';
import { AlertTriangle, KeyRound, Loader2, Trash2 } from 'lucide-react';

interface ConfirmActionModalProps {
  isOpen: boolean;
  title: string;
  description: React.ReactNode;
  details?: React.ReactNode;
  confirmLabel?: string;
  requirePassword?: boolean;
  onVerifyE2EE?: (passphrase: string) => Promise<boolean>;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  isOpen,
  title,
  description,
  details,
  confirmLabel = 'Ya, Hapus',
  requirePassword = false,
  onVerifyE2EE,
  onCancel,
  onConfirm,
}) => {
  const [passphrase, setPassphrase] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  if (!isOpen) return null;

  const resetState = () => {
    setPassphrase('');
    setErrorMsg('');
    setIsVerifying(false);
  };

  const handleCancel = () => {
    resetState();
    onCancel();
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (requirePassword) {
      if (!passphrase.trim()) {
        setErrorMsg('Masukkan kata sandi enkripsi E2EE untuk melanjutkan.');
        return;
      }
      if (!onVerifyE2EE) {
        setErrorMsg('Verifikasi kata sandi tidak tersedia.');
        return;
      }

      setIsVerifying(true);
      try {
        const isValid = await onVerifyE2EE(passphrase);
        if (!isValid) {
          setErrorMsg('Kata sandi enkripsi E2EE salah.');
          return;
        }
      } finally {
        setIsVerifying(false);
      }
    }

    resetState();
    onConfirm();
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex-shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-bold text-white">{title}</h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">{description}</p>
            {details && <div className="mt-2">{details}</div>}
          </div>
        </div>

        <form onSubmit={handleConfirm} className="mt-4">
          {requirePassword && (
            <div className="mb-4 p-3 rounded-xl bg-slate-950 border border-amber-500/30 space-y-2">
              <label className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                Kata Sandi Enkripsi E2EE Diperlukan
              </label>
              <input
                type="password"
                autoFocus
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Masukkan kata sandi master..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
              {errorMsg && (
                <p className="text-[11px] text-rose-400 font-medium">{errorMsg}</p>
              )}
            </div>
          )}

          {!requirePassword && errorMsg && (
            <p className="mb-3 text-[11px] text-rose-400 font-medium">{errorMsg}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isVerifying}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-xs font-bold text-white shadow-md transition cursor-pointer"
            >
              {isVerifying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>{confirmLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};