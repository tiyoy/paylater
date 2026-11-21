'use client';

import React, { useState } from 'react';
import { X, TrendingUp, PieChart, Users, Award, ShieldAlert, FileDown, CalendarDays } from 'lucide-react';
import type { Debtor, ClosedWeekRecord } from '@/lib/types';
import { calculateGlobalAnalytics, calculatePeriodAnalytics, CATEGORY_META } from '@/lib/calculations';
import { formatRupiah, formatCompactRupiah } from '@/lib/parser';
import { downloadCSV, exportDebtorsToCSV } from '@/lib/csv';
import { PeriodFilter } from '@/components/PeriodFilter';
import { WeeklyLedgerTab } from '@/components/WeeklyLedgerTab';
import {
  PeriodSelection,
  getCurrentWeekStart,
  getPreviousWeekStart,
  getWeekRange,
  listExistingWeeks,
} from '@/lib/weeks';

interface AnalyticsDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  debtors: Debtor[];
  closedWeeks: ClosedWeekRecord[];
  onCloseWeek: (weekStart: string) => void;
  onReopenWeek: (weekStart: string) => void;
  onImportSnapshot: (rawText: string) => { ok: boolean; message: string };
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  isOpen,
  onClose,
  debtors,
  closedWeeks,
  onCloseWeek,
  onReopenWeek,
  onImportSnapshot,
}) => {
  const [activeView, setActiveView] = useState<'analytics' | 'weekly'>('analytics');
  const [period, setPeriod] = useState<PeriodSelection>('all');

  if (!isOpen) return null;

  const analytics = calculateGlobalAnalytics(debtors);
  const weeks = listExistingWeeks(debtors, closedWeeks);
  const periodRange =
    period === 'all'
      ? null
      : period === 'current'
      ? getWeekRange(getCurrentWeekStart())
      : period === 'previous'
      ? getWeekRange(getPreviousWeekStart())
      : getWeekRange(period.custom);
  const periodAnalytics = periodRange
    ? calculatePeriodAnalytics(debtors, periodRange.weekStart, periodRange.weekEnd)
    : null;
  const rekap = periodAnalytics
    ? {
        charge: periodAnalytics.totalCharge,
        payment: periodAnalytics.totalPayment,
        deposit: periodAnalytics.totalDeposit,
        count: periodAnalytics.transactionCount,
        active: periodAnalytics.activeDebtorCount,
      }
    : {
        charge: analytics.totalGrossDebt,
        payment: analytics.totalCollected,
        deposit: analytics.totalDeposit,
        count: analytics.recentTransactionsCount,
        active: analytics.debtorWithDebtCount,
      };
  const rekapLabel = periodRange?.label ?? 'Semua waktu';

  const recoveryRate =
    analytics.totalGrossDebt > 0
      ? Math.round((analytics.totalCollected / analytics.totalGrossDebt) * 100)
      : 0;

  const avgDebt =
    analytics.debtorWithDebtCount > 0
      ? Math.round(analytics.totalActiveDebt / analytics.debtorWithDebtCount)
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-7 shadow-2xl animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white">
                Dashboard Analitik & Laporan Keuangan Kasbon
              </h2>
              <p className="text-xs text-slate-400">
                Wawasan mendalam piutang, perputaran kas kantin, dan profil debitur
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tab internal */}
        <div className="mt-3 flex flex-shrink-0 gap-1 rounded-xl border border-slate-800 bg-slate-950/60 p-1">
          <button
            type="button"
            onClick={() => setActiveView('analytics')}
            className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
              activeView === 'analytics'
                ? 'theme-accent-soft theme-accent-text'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Analitik
          </button>
          <button
            type="button"
            onClick={() => setActiveView('weekly')}
            className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
              activeView === 'weekly'
                ? 'theme-accent-soft theme-accent-text'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Buku Mingguan
          </button>
        </div>

        {/* Scrollable Analytics Body */}
        <div className="mt-4 flex-1 overflow-y-auto pr-1 space-y-5 scrollbar-thin">
          {activeView === 'weekly' ? (
            <WeeklyLedgerTab
              debtors={debtors}
              closedWeeks={closedWeeks}
              onCloseWeek={onCloseWeek}
              onReopenWeek={onReopenWeek}
              onImportSnapshot={onImportSnapshot}
            />
          ) : (
            <>
          <PeriodFilter value={period} onChange={setPeriod} weeks={weeks} />

          {/* Rekap Periode */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-1">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-emerald-400" />
                Rekap Periode
              </h3>
              <span className="text-xs text-slate-400">{rekapLabel}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div className="rounded-xl border border-amber-500/20 bg-slate-900/60 p-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Kasbon
                </span>
                <span className="font-mono text-sm font-black text-amber-300">
                  {formatRupiah(rekap.charge)}
                </span>
              </div>
              <div className="rounded-xl border border-emerald-500/20 bg-slate-900/60 p-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Kas Masuk
                </span>
                <span className="font-mono text-sm font-black text-emerald-300">
                  {formatRupiah(rekap.payment)}
                </span>
              </div>
              <div className="rounded-xl border border-teal-500/20 bg-slate-900/60 p-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Deposit
                </span>
                <span className="font-mono text-sm font-black text-teal-300">
                  {formatRupiah(rekap.deposit)}
                </span>
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Transaksi
                </span>
                <span className="font-mono text-sm font-black text-slate-200">{rekap.count}</span>
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Debitur Aktif
                </span>
                <span className="font-mono text-sm font-black text-slate-200">{rekap.active}</span>
              </div>
            </div>
          </div>

          {/* 4 Metric Highlights */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                Total Omset Kasbon
              </span>
              <div className="mt-1 text-lg sm:text-xl font-black font-mono text-white">
                {formatRupiah(analytics.totalGrossDebt)}
              </div>
              <span className="text-[10px] text-slate-500 mt-0.5 block">Akumulasi seluruh belanja</span>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-slate-950 p-4">
              <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-400 block">
                Tingkat Pengembalian
              </span>
              <div className="mt-1 text-lg sm:text-xl font-black font-mono text-emerald-400">
                {recoveryRate}%
              </div>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                {formatRupiah(analytics.totalCollected)} tertagih
              </span>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-slate-950 p-4">
              <span className="text-[10px] uppercase font-bold tracking-wider text-amber-400 block">
                Sisa Piutang Berjalan
              </span>
              <div className="mt-1 text-lg sm:text-xl font-black font-mono text-amber-400">
                {formatRupiah(analytics.totalActiveDebt)}
              </div>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Masih dipinjam {analytics.debtorWithDebtCount} orang
              </span>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                Rata-rata Kasbon / Orang
              </span>
              <div className="mt-1 text-lg sm:text-xl font-black font-mono text-white">
                {formatRupiah(avgDebt)}
              </div>
              <span className="text-[10px] text-slate-500 mt-0.5 block">Bagi peminjam aktif</span>
            </div>
          </div>

          {/* Section: Category Spend Breakdown */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <PieChart className="w-4 h-4 text-emerald-400" />
                Distribusi Kategori Belanja Kasbon
              </h3>
              <span className="text-xs text-slate-400">Berdasarkan barang yang paling sering dikasbon</span>
            </div>

            <div className="space-y-3">
              {analytics.categoryBreakdown.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200 flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="font-mono text-slate-300">
                      <strong>{formatRupiah(item.amount)}</strong>{' '}
                      <span className="text-slate-500">({item.percentage}%)</span>
                    </span>
                  </div>
                  {/* Progress bar */}
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${item.percentage}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section: Top 5 Kasbon Terbesar */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                Top 5 Debitur dengan Kasbon Terbesar
              </h3>
              <span className="text-xs text-slate-400">Prioritas utama penagihan</span>
            </div>

            <div className="divide-y divide-slate-800/60">
              {analytics.topDebtors.map((item, idx) => (
                <div key={item.debtor.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${
                        idx === 0
                          ? 'bg-amber-500 text-slate-950'
                          : idx === 1
                          ? 'bg-slate-300 text-slate-950'
                          : idx === 2
                          ? 'bg-amber-800 text-amber-100'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="font-bold text-white text-sm">{item.debtor.name}</div>
                      <div className="text-slate-500 text-[11px]">
                        {item.debtor.department || 'Umum'} • {item.debtor.transactions.length} transaksi
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-sm font-mono font-black text-amber-400">
                      {formatRupiah(item.netDebt)}
                    </div>
                    {item.debtor.phone && (
                      <span className="text-[10px] text-emerald-400">WA Tersedia</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs flex-shrink-0">
          <button
            onClick={() => {
              const csv = exportDebtorsToCSV(debtors);
              downloadCSV(csv, `laporan_analitik_kasbon_${new Date().toISOString().split('T')[0]}.csv`);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition"
          >
            <FileDown className="w-4 h-4 text-teal-400" />
            <span>Ekspor Data ke CSV</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold transition"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
