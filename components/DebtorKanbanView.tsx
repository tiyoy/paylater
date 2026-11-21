'use client';

import React from 'react';
import { Debtor } from '@/lib/types';
import { calculateDebtorBalance } from '@/lib/calculations';
import { formatRupiah } from '@/lib/parser';
import { Plus, Banknote, Share2, ChevronRight, QrCode, Wallet } from 'lucide-react';
import { shareToWhatsApp } from '@/lib/export';

interface DebtorKanbanViewProps {
  debtors: Debtor[];
  onSelectDebtor: (debtor: Debtor) => void;
  onAddTransaction: (debtor: Debtor, type?: 'charge' | 'deposit') => void;
  onPayTransaction: (debtor: Debtor) => void;
  onShowQr: (debtor: Debtor) => void;
  senderName?: string;
}

export const DebtorKanbanView: React.FC<DebtorKanbanViewProps> = ({
  debtors,
  onSelectDebtor,
  onAddTransaction,
  onPayTransaction,
  onShowQr,
  senderName = 'Kantin / Kasir',
}) => {
  const unpaidList = debtors.filter((d) => calculateDebtorBalance(d).status === 'unpaid');
  const partialList = debtors.filter((d) => calculateDebtorBalance(d).status === 'partial');
  const depositList = debtors.filter((d) => calculateDebtorBalance(d).status === 'deposit');
  const paidList = debtors.filter((d) => calculateDebtorBalance(d).status === 'paid');

  const columns = [
    {
      id: 'unpaid',
      title: 'Belum Dibayar',
      color: 'border-amber-500/40 text-amber-400 bg-amber-500/10',
      list: unpaidList,
    },
    {
      id: 'partial',
      title: 'Cicil / Sebagian',
      color: 'border-blue-500/40 text-blue-400 bg-blue-500/10',
      list: partialList,
    },
    {
      id: 'deposit',
      title: 'Saldo Deposit',
      color: 'border-teal-500/40 text-teal-400 bg-teal-500/10',
      list: depositList,
    },
    {
      id: 'paid',
      title: 'Lunas',
      color: 'border-green-500/40 text-green-400 bg-green-500/10',
      list: paidList,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {columns.map((col) => {
        const totalColumnDebt = col.list.reduce(
          (sum, d) => {
            const balance = calculateDebtorBalance(d);
            return sum + (col.id === 'deposit' ? balance.remainingDeposit : balance.netDebt);
          },
          0
        );

        return (
          <div
            key={col.id}
            className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/40 p-4 shadow-lg backdrop-blur-sm"
          >
            {/* Column Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${col.color}`}>
                  {col.title}
                </span>
                <span className="text-xs font-semibold text-slate-400">({col.list.length})</span>
              </div>
              <span className="text-xs font-mono font-bold text-slate-300">
                {formatRupiah(totalColumnDebt)}
              </span>
            </div>

            {/* Cards List in Column */}
            <div className="mt-3 space-y-3 flex-1 overflow-y-auto max-h-[calc(100vh-280px)] pr-1 scrollbar-thin">
              {col.list.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 italic rounded-xl border border-dashed border-slate-800">
                  Tidak ada data
                </div>
              ) : (
                col.list.map((debtor) => {
                  const bal = calculateDebtorBalance(debtor);
                  return (
                    <div
                      key={debtor.id}
                      className="group rounded-xl border border-slate-800/80 bg-slate-950/80 p-3.5 hover:border-slate-700 transition shadow-sm"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h4
                            onClick={() => onSelectDebtor(debtor)}
                            className="text-sm font-bold text-white group-hover:text-emerald-400 transition cursor-pointer"
                          >
                            {debtor.name}
                          </h4>
                          {debtor.department && (
                            <span className="text-[10px] text-slate-400 font-medium">
                              {debtor.department}
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          {bal.remainingDeposit > 0 ? (
                            <span className="text-xs font-mono font-black text-teal-300 block">
                              Saldo: {formatRupiah(bal.remainingDeposit)}
                            </span>
                          ) : (
                            <span className="text-xs font-mono font-black text-amber-400 block">
                              {formatRupiah(bal.netDebt)}
                            </span>
                          )}
                          {bal.totalPayment > 0 && (
                            <span className="text-[10px] text-emerald-400 block font-mono">
                              Dibayar: {formatRupiah(bal.totalPayment)}
                            </span>
                          )}
                          {bal.totalDeposit > 0 && (
                            <span className="text-[10px] text-teal-400 block font-mono">
                              Deposit: {formatRupiah(bal.totalDeposit)}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Quick Item snippet */}
                      {debtor.transactions.length > 0 && (
                        <p className="mt-2 text-[11px] text-slate-400 truncate font-mono bg-slate-900/60 px-2 py-1 rounded">
                          {debtor.transactions[debtor.transactions.length - 1].description}
                        </p>
                      )}

                      {/* Actions */}
                      <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => onAddTransaction(debtor, 'charge')}
                            className="p-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 transition"
                            title="Tambah Kasbon"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onAddTransaction(debtor, 'deposit')}
                            className="p-1 rounded bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 transition"
                            title="Setor Deposit Saldo"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                          </button>
                          {bal.netDebt > 0 && (
                            <button
                              onClick={() => onPayTransaction(debtor)}
                              className="p-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 transition"
                              title="Bayar Kasbon"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => onShowQr(debtor)}
                            className="p-1 rounded text-teal-400 hover:bg-teal-950 transition"
                            title="Lihat QR Code Tagihan"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => shareToWhatsApp(debtor, senderName)}
                            className="p-1 rounded text-emerald-400 hover:bg-emerald-950 transition"
                            title="Kirim WA Tagihan"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          onClick={() => onSelectDebtor(debtor)}
                          className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white transition"
                        >
                          <span>Rincian</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
