'use client';

import React from 'react';
import {
  X,
  UserPlus,
  PlusCircle,
  Banknote,
  Wallet,
  Zap,
  FileSpreadsheet,
  ShieldCheck,
  Cloud,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

interface QuickActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAddDebtor: () => void;
  onQuickAddCharge: () => void;
  onQuickAddPayment: () => void;
  onQuickAddDeposit: () => void;
  onOpenPos: () => void;
  onOpenCsv: () => void;
  onOpenE2EE: () => void;
  onOpenSync: () => void;
}

export const QuickActionModal: React.FC<QuickActionModalProps> = ({
  isOpen,
  onClose,
  onOpenAddDebtor,
  onQuickAddCharge,
  onQuickAddPayment,
  onQuickAddDeposit,
  onOpenPos,
  onOpenCsv,
  onOpenE2EE,
  onOpenSync,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-6 shadow-2xl animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle for mobile bottom sheet */}
        <div className="w-12 h-1.5 rounded-full bg-slate-700 mx-auto -mt-2 mb-4 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-emerald-500 text-slate-950 font-bold shadow-md">
              <Sparkles className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">
                Pusat Aksi & Tambah Data
              </h3>
              <p className="text-xs text-slate-400">
                Pilih aksi cepat atau daftarkan debitur baru
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            title="Tutup Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1. Primary Highlight Action: Tambah Debitur / Teman Baru */}
        <div className="mt-4">
          <button
            onClick={() => {
              onClose();
              onOpenAddDebtor();
            }}
            className="group relative flex w-full items-center justify-between overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 p-4 text-left shadow-lg shadow-emerald-950/50 hover:brightness-110 active:scale-[0.99] transition cursor-pointer border border-emerald-500/30"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-950/40 text-emerald-300 backdrop-blur-md shadow-inner border border-emerald-400/20">
                <UserPlus className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-white tracking-wide">
                    + Tambah Debitur / Teman Baru
                  </h4>
                  <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    Utama
                  </span>
                </div>
                <p className="text-xs text-emerald-100/90 mt-0.5">
                  Daftarkan nama, divisi kantor, nomor WA & catatan debitur
                </p>
              </div>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white group-hover:translate-x-1 transition">
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </div>
          </button>
        </div>

        {/* 2. Grid of Quick Actions */}
        <div className="mt-4">
          <div className="flex items-center justify-between pb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Aksi Cepat Transaksi & Kasir
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Kasbon Belanja */}
            <button
              onClick={() => {
                onClose();
                onQuickAddCharge();
              }}
              className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-800/40 hover:bg-slate-800/80 p-3 text-left transition hover:border-amber-500/40 cursor-pointer group"
            >
              <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 group-hover:bg-amber-500 group-hover:text-slate-950 transition">
                <PlusCircle className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-white block truncate">
                  + Kasbon Belanja
                </span>
                <span className="text-[11px] text-slate-400 block truncate">
                  Kalkulator notasi cepat
                </span>
              </div>
            </button>

            {/* Setor Deposit Saldo */}
            <button
              onClick={() => {
                onClose();
                onQuickAddDeposit();
              }}
              className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-800/40 hover:bg-slate-800/80 p-3 text-left transition hover:border-teal-500/40 cursor-pointer group"
            >
              <div className="p-2 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20 group-hover:bg-teal-500 group-hover:text-slate-950 transition">
                <Wallet className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-white block truncate">
                  💰 Setor Deposit
                </span>
                <span className="text-[11px] text-slate-400 block truncate">
                  Saldo belanja di muka
                </span>
              </div>
            </button>

            {/* Catat Pembayaran / Cicil */}
            <button
              onClick={() => {
                onClose();
                onQuickAddPayment();
              }}
              className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-800/40 hover:bg-slate-800/80 p-3 text-left transition hover:border-emerald-500/40 cursor-pointer group"
            >
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 group-hover:bg-emerald-500 group-hover:text-slate-950 transition">
                <Banknote className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-white block truncate">
                  💳 Catat Bayar / Cicil
                </span>
                <span className="text-[11px] text-slate-400 block truncate">
                  Potong sisa piutang
                </span>
              </div>
            </button>

            {/* Mode Layar Kasir POS */}
            <button
              onClick={() => {
                onClose();
                onOpenPos();
              }}
              className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-800/40 hover:bg-slate-800/80 p-3 text-left transition hover:border-purple-500/40 cursor-pointer group"
            >
              <div className="p-2 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/20 group-hover:bg-purple-500 group-hover:text-white transition">
                <Zap className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-white block truncate">
                  ⚡ Kasir POS Cepat
                </span>
                <span className="text-[11px] text-slate-400 block truncate">
                  Mode sentuh seluler
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* 3. Utility Shortcuts */}
        <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between gap-2 text-xs">
          <button
            onClick={() => {
              onClose();
              onOpenCsv();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-300 font-medium transition cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-teal-400" />
            <span className="truncate">Ekspor CSV</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onOpenE2EE();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-300 font-medium transition cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span className="truncate">Enkripsi E2EE</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onOpenSync();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-300 font-medium transition cursor-pointer"
          >
            <Cloud className="w-3.5 h-3.5 text-blue-400" />
            <span className="truncate">Cloud Sync</span>
          </button>
        </div>
      </div>
    </div>
  );
};
