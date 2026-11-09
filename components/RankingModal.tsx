'use client';

import React, { useState, useMemo } from 'react';
import {
  Trophy,
  X,
  Medal,
  TrendingUp,
  Banknote,
  Wallet,
  ShoppingBag,
  ArrowRight,
  Flame,
  Award,
  Crown,
} from 'lucide-react';
import { Debtor } from '@/lib/types';
import { calculateDebtorBalance } from '@/lib/calculations';
import { formatRupiah } from '@/lib/parser';

interface RankingModalProps {
  isOpen: boolean;
  onClose: () => void;
  debtors: Debtor[];
  onSelectDebtor: (debtor: Debtor) => void;
}

type RankingCategory = 'debt' | 'payment' | 'deposit' | 'items';

export const RankingModal: React.FC<RankingModalProps> = ({
  isOpen,
  onClose,
  debtors,
  onSelectDebtor,
}) => {
  const [activeCategory, setActiveCategory] = useState<RankingCategory>('debt');

  // Compute debtors with balances
  const debtorsWithBalance = useMemo(() => {
    return debtors.map((d) => ({
      debtor: d,
      balance: calculateDebtorBalance(d),
    }));
  }, [debtors]);

  // 1. Top Kasbon Terbesar
  const topDebtList = useMemo(() => {
    return [...debtorsWithBalance]
      .filter((item) => item.balance.netDebt > 0)
      .sort((a, b) => b.balance.netDebt - a.balance.netDebt);
  }, [debtorsWithBalance]);

  // 2. Paling Rajin Nyicil / Total Pembayaran
  const topPaymentList = useMemo(() => {
    return [...debtorsWithBalance]
      .filter((item) => item.balance.totalPayment > 0 || item.debtor.status === 'paid')
      .sort((a, b) => b.balance.totalPayment - a.balance.totalPayment);
  }, [debtorsWithBalance]);

  // 3. Top Saldo Deposit
  const topDepositList = useMemo(() => {
    return [...debtorsWithBalance]
      .filter((item) => item.balance.remainingDeposit > 0 || item.balance.totalDeposit > 0)
      .sort((a, b) => b.balance.remainingDeposit - a.balance.remainingDeposit);
  }, [debtorsWithBalance]);

  // 4. Menu Kantin Terlaris (Ekstraksi dari transaksi)
  const topItemsList = useMemo(() => {
    const itemMap = new Map<string, { count: number; totalRupiah: number; category: string }>();

    for (const d of debtors) {
      for (const tx of d.transactions) {
        if (tx.type === 'charge') {
          // Normalize item name
          const cleanName = tx.description
            .replace(/^\[.*?\]\s*/, '') // Remove day tags like [Selasa]
            .trim();
          
          if (!cleanName) continue;
          
          const current = itemMap.get(cleanName) || {
            count: 0,
            totalRupiah: 0,
            category: tx.category || 'food',
          };
          current.count += 1;
          current.totalRupiah += tx.amount || 0;
          itemMap.set(cleanName, current);
        }
      }
    }

    return Array.from(itemMap.entries())
      .map(([name, data]) => ({
        name,
        count: data.count,
        totalRupiah: data.totalRupiah,
        category: data.category,
      }))
      .sort((a, b) => b.totalRupiah - a.totalRupiah);
  }, [debtors]);

  if (!isOpen) return null;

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
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/30 shadow-md">
              <Trophy className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-white">
                  Leaderboard & Ranking
                </h3>
                <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-400 border border-amber-500/20">
                  TOP STATS
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Peringkat kasbon, pembayaran tercepat & menu kantin terlaris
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

        {/* Category Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-2 sm:p-3 bg-slate-950/80 border-b border-slate-800 text-xs">
          <button
            onClick={() => setActiveCategory('debt')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl font-bold transition cursor-pointer ${
              activeCategory === 'debt'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Kasbon Tertinggi</span>
          </button>

          <button
            onClick={() => setActiveCategory('payment')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl font-bold transition cursor-pointer ${
              activeCategory === 'payment'
                ? 'bg-emerald-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Paling Rajin Bayar</span>
          </button>

          <button
            onClick={() => setActiveCategory('deposit')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl font-bold transition cursor-pointer ${
              activeCategory === 'deposit'
                ? 'bg-teal-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Saldo Deposit</span>
          </button>

          <button
            onClick={() => setActiveCategory('items')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl font-bold transition cursor-pointer ${
              activeCategory === 'items'
                ? 'bg-purple-500 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Menu Terlaris</span>
          </button>
        </div>

        {/* Content Section */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* TAB 1: Kasbon Terbesar */}
          {activeCategory === 'debt' && (
            <div>
              <div className="flex items-center justify-between pb-3">
                <span className="text-xs font-semibold text-slate-400">
                  Daftar rekan dengan nominal kasbon aktif terbesar yang belum lunas:
                </span>
                <span className="text-xs font-bold text-amber-400">
                  {topDebtList.length} Debitur Aktif
                </span>
              </div>

              {topDebtList.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-sm">
                  🎉 Hebat! Semua debitur sudah lunas, tidak ada kasbon aktif.
                </div>
              ) : (
                <div className="space-y-2">
                  {topDebtList.map((item, idx) => {
                    const isTop1 = idx === 0;
                    const isTop2 = idx === 1;
                    const isTop3 = idx === 2;

                    return (
                      <div
                        key={item.debtor.id}
                        onClick={() => {
                          onClose();
                          onSelectDebtor(item.debtor);
                        }}
                        className={`flex items-center justify-between p-3.5 rounded-2xl border transition cursor-pointer ${
                          isTop1
                            ? 'bg-amber-950/20 border-amber-500/40 hover:bg-amber-950/30 shadow-md shadow-amber-950/20'
                            : isTop2
                            ? 'bg-slate-800/40 border-slate-700 hover:bg-slate-800/70'
                            : isTop3
                            ? 'bg-amber-950/10 border-amber-800/30 hover:bg-slate-800/60'
                            : 'bg-slate-900/60 border-slate-800/80 hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-xl font-mono text-xs font-black ${
                              isTop1
                                ? 'bg-amber-400 text-slate-950 shadow-md'
                                : isTop2
                                ? 'bg-slate-300 text-slate-950'
                                : isTop3
                                ? 'bg-amber-700 text-white'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {isTop1 ? '🥇' : isTop2 ? '🥈' : isTop3 ? '🥉' : `#${idx + 1}`}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-white">
                                {item.debtor.name}
                              </h4>
                              {item.debtor.department && (
                                <span className="text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                                  {item.debtor.department}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {item.debtor.transactions.length} catatan transaksi
                            </span>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-sm font-mono font-bold text-amber-400">
                            {formatRupiah(item.balance.netDebt)}
                          </div>
                          <span className="text-[10px] font-medium text-slate-400">
                            {item.balance.totalPayment > 0
                              ? `Dicicil: ${formatRupiah(item.balance.totalPayment)}`
                              : 'Belum ada cicilan'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Paling Rajin Nyicil / Lunas */}
          {activeCategory === 'payment' && (
            <div>
              <div className="flex items-center justify-between pb-3">
                <span className="text-xs font-semibold text-slate-400">
                  Daftar rekan paling rajin membayar / mencicil kasbon:
                </span>
                <span className="text-xs font-bold text-emerald-400">
                  {topPaymentList.length} Orang
                </span>
              </div>

              {topPaymentList.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-sm">
                  Belum ada catatan pembayaran kasbon yang tercatat.
                </div>
              ) : (
                <div className="space-y-2">
                  {topPaymentList.map((item, idx) => {
                    const isTop1 = idx === 0;
                    const isTop2 = idx === 1;
                    const isTop3 = idx === 2;

                    return (
                      <div
                        key={item.debtor.id}
                        onClick={() => {
                          onClose();
                          onSelectDebtor(item.debtor);
                        }}
                        className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-800 bg-slate-900/60 hover:bg-slate-800/40 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-xl font-mono text-xs font-black ${
                              isTop1
                                ? 'bg-emerald-400 text-slate-950 shadow-md'
                                : isTop2
                                ? 'bg-teal-400/80 text-slate-950'
                                : isTop3
                                ? 'bg-slate-700 text-emerald-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {isTop1 ? '🥇' : isTop2 ? '🥈' : isTop3 ? '🥉' : `#${idx + 1}`}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-white">
                                {item.debtor.name}
                              </h4>
                              {item.debtor.status === 'paid' && (
                                <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded font-bold">
                                  LUNAS
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {item.debtor.department || 'Umum'}
                            </span>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-sm font-mono font-bold text-emerald-400">
                            +{formatRupiah(item.balance.totalPayment)}
                          </div>
                          <span className="text-[10px] text-slate-400">
                            {item.balance.netDebt > 0
                              ? `Sisa: ${formatRupiah(item.balance.netDebt)}`
                              : '✅ Lunas Bersih'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Top Saldo Deposit */}
          {activeCategory === 'deposit' && (
            <div>
              <div className="flex items-center justify-between pb-3">
                <span className="text-xs font-semibold text-slate-400">
                  Daftar rekan dengan simpanan saldo kantin / deposit di muka:
                </span>
                <span className="text-xs font-bold text-teal-400">
                  {topDepositList.length} Orang
                </span>
              </div>

              {topDepositList.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-sm">
                  Belum ada rekan yang menyimpan saldo deposit uang di muka.
                </div>
              ) : (
                <div className="space-y-2">
                  {topDepositList.map((item, idx) => (
                    <div
                      key={item.debtor.id}
                      onClick={() => {
                        onClose();
                        onSelectDebtor(item.debtor);
                      }}
                      className="flex items-center justify-between p-3.5 rounded-2xl border border-teal-500/30 bg-teal-950/20 hover:bg-teal-950/40 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-500 text-slate-950 font-mono text-xs font-black shadow-md">
                          #{idx + 1}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-white">
                            {item.debtor.name}
                          </h4>
                          <span className="text-[11px] text-teal-300/80">
                            Total Deposit: {formatRupiah(item.balance.totalDeposit)}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-sm font-mono font-bold text-teal-400">
                          {formatRupiah(item.balance.remainingDeposit)}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          Saldo Aktif
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Menu Kantin Terlaris */}
          {activeCategory === 'items' && (
            <div>
              <div className="flex items-center justify-between pb-3">
                <span className="text-xs font-semibold text-slate-400">
                  Daftar menu / barang kantin paling laris berdasarkan omset & frekuensi:
                </span>
                <span className="text-xs font-bold text-purple-400">
                  {topItemsList.length} Item
                </span>
              </div>

              {topItemsList.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-sm">
                  Belum ada item belanja kasbon yang tercatat.
                </div>
              ) : (
                <div className="space-y-2">
                  {topItemsList.map((item, idx) => {
                    const isTop1 = idx === 0;
                    const isTop2 = idx === 1;
                    const isTop3 = idx === 2;

                    return (
                      <div
                        key={item.name}
                        className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-800 bg-slate-900/60"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-xl font-mono text-xs font-black ${
                              isTop1
                                ? 'bg-purple-500 text-white shadow-md'
                                : isTop2
                                ? 'bg-purple-600/70 text-white'
                                : isTop3
                                ? 'bg-slate-700 text-purple-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {isTop1 ? '🥇' : isTop2 ? '🥈' : isTop3 ? '🥉' : `#${idx + 1}`}
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-white capitalize">
                              {item.name}
                            </h4>
                            <span className="text-[11px] text-slate-400">
                              Dipesan {item.count} kali
                            </span>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-sm font-mono font-bold text-purple-300">
                            {formatRupiah(item.totalRupiah)}
                          </div>
                          <span className="text-[10px] text-slate-500">
                            Total Omset
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
