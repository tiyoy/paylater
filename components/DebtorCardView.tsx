'use client';

import React from 'react';
import {
  Wallet,
  CheckCircle,
  Plus,
  Share2,
  ChevronRight,
  Banknote,
  Receipt,
  Building,
  QrCode,
} from 'lucide-react';
import { Debtor } from '@/lib/types';
import { calculateDebtorBalance } from '@/lib/calculations';
import { formatRupiah } from '@/lib/parser';
import { shareToWhatsApp } from '@/lib/export';

interface DebtorCardViewProps {
  debtors: Debtor[];
  onSelectDebtor: (debtor: Debtor) => void;
  onAddTransaction: (debtor: Debtor, type?: 'charge' | 'deposit') => void;
  onPayTransaction: (debtor: Debtor) => void;
  onSettleFull: (debtor: Debtor) => void;
  onDeleteDebtor: (debtorId: string) => void;
  onShowQr: (debtor: Debtor) => void;
  periodStatsByDebtor?: Map<string, { charge: number; payment: number; label: string }>;
  senderName?: string;
}

export const DebtorCardView: React.FC<DebtorCardViewProps> = ({
  debtors,
  onSelectDebtor,
  onAddTransaction,
  onPayTransaction,
  onSettleFull,
  onDeleteDebtor,
  onShowQr,
  periodStatsByDebtor,
  senderName = 'Kantin / Kasir',
}) => {
  if (debtors.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-12 text-center">
        <Receipt className="mx-auto w-12 h-12 text-slate-600 mb-3" />
        <h3 className="text-base font-bold text-white">Tidak ada data debitur ditemukan</h3>
        <p className="text-xs text-slate-400 mt-1">
          Coba sesuaikan kata kunci pencarian atau ubah filter status di atas.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {debtors.map((debtor) => {
        const bal = calculateDebtorBalance(debtor);
        const periodStats = periodStatsByDebtor?.get(debtor.id);
        const hasDebt = bal.netDebt > 0;
        const isPartial = bal.status === 'partial';
        const isDeposit = bal.status === 'deposit';

        return (
          <div
            key={debtor.id}
            className={`group relative flex flex-col justify-between rounded-2xl border transition-all duration-200 overflow-hidden ${
              isDeposit
                ? 'border-teal-500/30 bg-gradient-to-b from-slate-900 to-slate-900/90 hover:border-teal-500/60 shadow-lg shadow-teal-950/20'
                : hasDebt
                ? isPartial
                  ? 'border-blue-500/30 bg-gradient-to-b from-slate-900 to-slate-900/90 hover:border-blue-500/60 shadow-lg shadow-blue-950/20'
                  : 'border-amber-500/30 bg-gradient-to-b from-slate-900 to-slate-900/90 hover:border-amber-500/60 shadow-lg shadow-amber-950/20'
                : 'border-slate-800/80 bg-slate-900/40 hover:border-slate-700 opacity-90'
            }`}
          >
            {/* Card Header */}
            <div className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white truncate group-hover:text-emerald-400 transition">
                      {debtor.name}
                    </h3>
                    {debtor.department && (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                        <Building className="w-2.5 h-2.5 text-slate-400" />
                        {debtor.department}
                      </span>
                    )}
                  </div>
                  {debtor.notes && (
                    <p className="text-xs text-slate-400 mt-0.5 truncate font-mono">
                      {debtor.notes}
                    </p>
                  )}
                </div>

                {/* Status Badge */}
                <div className="flex-shrink-0">
                  {bal.status === 'deposit' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 border border-teal-500/30 px-2.5 py-0.5 text-[11px] font-bold text-teal-400">
                      <Wallet className="w-3 h-3" />
                      SALDO DEPOSIT
                    </span>
                  ) : bal.status === 'paid' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-500/15 border border-green-500/30 px-2.5 py-0.5 text-[11px] font-bold text-green-400">
                      <CheckCircle className="w-3 h-3" />
                      LUNAS
                    </span>
                  ) : bal.status === 'partial' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 border border-blue-500/30 px-2.5 py-0.5 text-[11px] font-bold text-blue-400">
                      SEBAGIAN
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[11px] font-bold text-amber-400">
                      BELUM BAYAR
                    </span>
                  )}
                </div>
              </div>

              {/* Debt Amount Display */}
              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-baseline justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider block text-slate-400">
                    {bal.remainingDeposit > 0 ? (
                      <span className="text-teal-400">Saldo Deposit:</span>
                    ) : (
                      'Sisa Kasbon:'
                    )}
                  </span>
                  <div
                    className={`text-xl sm:text-2xl font-black font-mono tracking-tight ${
                      bal.remainingDeposit > 0
                        ? 'text-teal-300'
                        : hasDebt
                        ? isPartial
                          ? 'text-blue-400'
                          : 'text-amber-400'
                        : 'text-green-400'
                    }`}
                  >
                    {formatRupiah(bal.remainingDeposit > 0 ? bal.remainingDeposit : bal.netDebt)}
                  </div>
                </div>

                <div className="text-right space-y-0.5">
                  {bal.totalPayment > 0 && (
                    <div>
                      <span className="text-[10px] text-slate-400 inline mr-1">Bayar:</span>
                      <span className="text-xs font-bold text-emerald-400 font-mono">
                        {formatRupiah(bal.totalPayment)}
                      </span>
                    </div>
                  )}
                  {bal.totalDeposit > 0 && (
                    <div>
                      <span className="text-[10px] text-slate-400 inline mr-1">Deposit:</span>
                      <span className="text-xs font-bold text-teal-400 font-mono">
                        {formatRupiah(bal.totalDeposit)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {periodStats && (
                <div className="mt-2 rounded-lg border border-slate-800/80 bg-slate-950/40 px-2.5 py-1.5 text-[10px] text-slate-400">
                  <span className="font-semibold text-slate-300">{periodStats.label}:</span>{' '}
                  <span>kasbon {formatRupiah(periodStats.charge)}</span>
                  <span className="mx-1">·</span>
                  <span>bayar {formatRupiah(periodStats.payment)}</span>
                </div>
              )}

              {/* Transaction Items Preview / Day Labels */}
              <div className="mt-3 space-y-1.5">
                {debtor.transactions.length === 0 ? (
                  <div className="rounded-xl bg-slate-950/40 p-2.5 text-center text-xs text-slate-500 italic">
                    Belum ada kasbon aktif
                  </div>
                ) : (
                  <div className="rounded-xl bg-slate-950/60 p-2.5 border border-slate-800/80 space-y-1 text-xs max-h-28 overflow-y-auto scrollbar-thin">
                    {debtor.transactions.slice(-3).map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between text-slate-300 py-0.5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                              tx.type === 'deposit'
                                ? 'bg-teal-400'
                                : tx.type === 'payment'
                                ? 'bg-emerald-400'
                                : 'bg-amber-400'
                            }`}
                          />
                          <span className="truncate text-[11px]">
                            {tx.dayLabel ? `[${tx.dayLabel}] ` : ''}
                            {tx.description}
                          </span>
                        </div>
                        <span
                          className={`font-mono text-[11px] font-semibold flex-shrink-0 ${
                            tx.type === 'deposit'
                              ? 'text-teal-400'
                              : tx.type === 'payment'
                              ? 'text-emerald-400'
                              : 'text-slate-200'
                          }`}
                        >
                          {tx.type === 'payment' ? '-' : '+'}
                          {formatRupiah(tx.amount)}
                        </span>
                      </div>
                    ))}
                    {debtor.transactions.length > 3 && (
                      <div className="text-[10px] text-center text-slate-400 pt-1 border-t border-slate-800/50">
                        + {debtor.transactions.length - 3} item lainnya
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons Bar */}
            <div className="p-3 bg-slate-950/60 border-t border-slate-800/80 overflow-x-auto scrollbar-thin">
              <div className="flex items-center justify-between gap-1.5 text-xs min-w-max sm:min-w-0 sm:w-full">
                <div className="flex items-center gap-1 shrink-0">
                  {/* Tambah Kasbon (+) */}
                  <button
                    onClick={() => onAddTransaction(debtor, 'charge')}
                    className="flex w-20 items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-semibold transition cursor-pointer shrink-0"
                    title="Tambah kasbon / belanja"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Kasbon</span>
                  </button>

                  {/* Tambah Deposit (💰) */}
                  <button
                    onClick={() => onAddTransaction(debtor, 'deposit')}
                    className="flex w-20 items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/30 text-teal-300 font-semibold transition cursor-pointer shrink-0"
                    title="Setor deposit / saldo perorangan"
                  >
                    <Wallet className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Depo</span>
                  </button>

                  {/* Bayar / Cicil */}
                  {hasDebt && (
                    <button
                      onClick={() => onPayTransaction(debtor)}
                      className="flex w-20 items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-semibold transition cursor-pointer shrink-0"
                      title="Bayar cicil atau lunas"
                    >
                      <Banknote className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Bayar</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0 sm:ml-auto">
                  {/* QR Code Tagihan */}
                  <button
                    onClick={() => onShowQr(debtor)}
                    className="p-1.5 rounded-lg text-teal-400 hover:bg-teal-950/50 hover:text-teal-300 transition cursor-pointer shrink-0"
                    title="Lihat / Bagikan QR Code Tagihan"
                  >
                    <QrCode className="w-4 h-4" />
                  </button>

                  {/* WA Share */}
                  <button
                    onClick={() => shareToWhatsApp(debtor, senderName)}
                    className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-950/50 hover:text-emerald-300 transition cursor-pointer shrink-0"
                    title="Kirim rincian tagihan via WhatsApp"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>

                  {/* View Detail Modal */}
                  <button
                    onClick={() => onSelectDebtor(debtor)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition cursor-pointer shrink-0"
                    title="Lihat rincian lengkap & riwayat"
                  >
                    <span>Detail</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
