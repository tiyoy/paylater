'use client';

import React from 'react';
import { Wallet, CheckCircle2, Users, Receipt, TrendingUp } from 'lucide-react';
import { GlobalAnalytics, PeriodAnalytics } from '@/lib/calculations';
import { formatRupiah } from '@/lib/parser';

interface SummaryCardsProps {
  analytics: GlobalAnalytics;
  periodAnalytics?: PeriodAnalytics | null;
  periodLabel?: string | null;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({
  analytics,
  periodAnalytics,
  periodLabel,
}) => {
  const collectionRate =
    analytics.totalGrossDebt > 0
      ? Math.min(100, Math.round((analytics.totalCollected / analytics.totalGrossDebt) * 100))
      : 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-6">
      {/* Total Piutang Aktif */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 to-slate-900/90 border border-amber-500/30 p-4 sm:p-5 shadow-lg shadow-amber-950/20 group hover:border-amber-500/50 transition">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-amber-400/90 uppercase tracking-wider">
            Total Piutang Aktif
          </span>
          <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Wallet className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-lg sm:text-xl font-black text-white tracking-tight">
            {formatRupiah(analytics.totalActiveDebt)}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
            <span className="font-bold text-amber-400">{analytics.debtorWithDebtCount} orang</span>
            <span>belum bayar</span>
          </div>
        </div>
        <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-amber-500/5 rounded-full blur-xl pointer-events-none" />
      </div>

      {/* Total Terbayar / Terkumpul */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 to-slate-900/90 border border-emerald-500/30 p-4 sm:p-5 shadow-lg shadow-emerald-950/20 group hover:border-emerald-500/50 transition">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-emerald-400/90 uppercase tracking-wider">
            Total Kas Masuk
          </span>
          <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-lg sm:text-xl font-black text-white tracking-tight">
            {formatRupiah(periodAnalytics ? periodAnalytics.totalPayment : analytics.totalCollected)}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
            {periodLabel ? (
              <span className="font-bold text-emerald-400">{periodLabel}</span>
            ) : (
              <>
                <span className="font-bold text-emerald-400">{collectionRate}%</span>
                <span>dari omset kasbon</span>
              </>
            )}
          </div>
        </div>
        <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-emerald-500/5 rounded-full blur-xl pointer-events-none" />
      </div>

      {/* Total Saldo Deposit Mengendap */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 to-slate-900/90 border border-teal-500/30 p-4 sm:p-5 shadow-lg shadow-teal-950/20 group hover:border-teal-500/50 transition">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-teal-400 uppercase tracking-wider">
            Saldo Deposit
          </span>
          <div className="p-2 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
            <Wallet className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-lg sm:text-xl font-black text-teal-300 tracking-tight">
            {formatRupiah(analytics.totalRemainingDeposit)}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
            <span className="font-bold text-teal-400">{analytics.debtorWithDepositCount} orang</span>
            <span>punya deposit</span>
          </div>
        </div>
        <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-teal-500/5 rounded-full blur-xl pointer-events-none" />
      </div>

      {/* Debitur Terdaftar */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 to-slate-900/90 border border-slate-800 p-4 sm:p-5 shadow-lg shadow-slate-950/40 group hover:border-slate-700 transition">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Total Debitur
          </span>
          <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <Users className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-lg sm:text-xl font-black text-white tracking-tight">
            {analytics.totalDebtors} <span className="text-xs font-medium text-slate-400">Orang</span>
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
            <span className="font-bold text-green-400">{analytics.settledDebtorCount} Lunas</span>
            <span>•</span>
            <span className="font-bold text-amber-400">{analytics.debtorWithDebtCount} Aktif</span>
          </div>
          {periodLabel && periodAnalytics && (
            <div className="mt-1 text-[10px] text-slate-500">
              {periodAnalytics.activeDebtorCount} aktif {periodLabel}
            </div>
          )}
        </div>
      </div>

      {/* Total Transaksi / Aktivitas */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 to-slate-900/90 border border-slate-800 p-4 sm:p-5 shadow-lg shadow-slate-950/40 group hover:border-slate-700 transition col-span-2 lg:col-span-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Total Item Kasbon
          </span>
          <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Receipt className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-lg sm:text-xl font-black text-white tracking-tight">
            {periodAnalytics ? periodAnalytics.transactionCount : analytics.recentTransactionsCount}{' '}
            <span className="text-xs font-medium text-slate-400">Catatan</span>
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
            {periodLabel ? (
              <span>{periodLabel}</span>
            ) : (
              <>
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                <span>Kantin & Paylater</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
