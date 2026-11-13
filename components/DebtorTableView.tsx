'use client';

import React, { useState } from 'react';
import { Plus, Banknote, Share2, Eye, Trash2, CheckCircle2, AlertCircle, QrCode, Wallet, AlertTriangle } from 'lucide-react';
import { Debtor } from '@/lib/types';
import { calculateDebtorBalance } from '@/lib/calculations';
import { formatRupiah } from '@/lib/parser';
import { shareToWhatsApp } from '@/lib/export';

interface DebtorTableViewProps {
  debtors: Debtor[];
  onSelectDebtor: (debtor: Debtor) => void;
  onAddTransaction: (debtor: Debtor, type?: 'charge' | 'deposit') => void;
  onPayTransaction: (debtor: Debtor) => void;
  onDeleteDebtor: (debtorId: string) => void;
  onShowQr: (debtor: Debtor) => void;
}

export const DebtorTableView: React.FC<DebtorTableViewProps> = ({
  debtors,
  onSelectDebtor,
  onAddTransaction,
  onPayTransaction,
  onDeleteDebtor,
  onShowQr,
}) => {
  const [debtorToDelete, setDebtorToDelete] = useState<Debtor | null>(null);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 shadow-xl backdrop-blur-md">
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full text-left text-sm text-slate-300">
          <thead className="border-b border-slate-800 bg-slate-950/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-3.5">Nama Debitur</th>
              <th className="px-4 py-3.5">Departemen</th>
              <th className="px-4 py-3.5 text-right">Total Kasbon</th>
              <th className="px-4 py-3.5 text-right">Terbayar</th>
              <th className="px-4 py-3.5 text-right">Deposit</th>
              <th className="px-4 py-3.5 text-right">Sisa Hutang / Saldo</th>
              <th className="px-4 py-3.5 text-center">Status</th>
              <th className="px-4 py-3.5">Notasi Terakhir</th>
              <th className="px-4 py-3.5 text-center">Aksi Cepat</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs">
            {debtors.map((debtor, idx) => {
              const bal = calculateDebtorBalance(debtor);
              const lastTx = debtor.transactions[debtor.transactions.length - 1];

              return (
                <tr
                  key={debtor.id}
                  className={`hover:bg-slate-800/40 transition ${
                    idx % 2 === 0 ? 'bg-slate-900/20' : 'bg-transparent'
                  }`}
                >
                  <td className="px-4 py-3.5 font-bold text-white whitespace-nowrap">
                    <button
                      onClick={() => onSelectDebtor(debtor)}
                      className="hover:text-emerald-400 text-left transition cursor-pointer"
                    >
                      {debtor.name}
                    </button>
                  </td>
                  <td className="px-4 py-3.5 text-slate-400 whitespace-nowrap">
                    {debtor.department || '-'}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-medium text-slate-300">
                    {formatRupiah(bal.totalCharge)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-medium text-emerald-400">
                    {formatRupiah(bal.totalPayment)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-medium text-teal-400">
                    {bal.totalDeposit > 0 ? formatRupiah(bal.totalDeposit) : '-'}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-bold whitespace-nowrap">
                    {bal.remainingDeposit > 0 ? (
                      <span className="text-sm text-teal-300">
                        Saldo: {formatRupiah(bal.remainingDeposit)}
                      </span>
                    ) : (
                      <span
                        className={`text-sm ${
                          bal.netDebt > 0
                            ? bal.status === 'partial'
                              ? 'text-blue-400'
                              : 'text-amber-400'
                            : 'text-green-400'
                        }`}
                      >
                        {formatRupiah(bal.netDebt)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-center whitespace-nowrap">
                    {bal.status === 'deposit' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/10 border border-teal-500/20 px-2 py-0.5 text-[10px] font-bold text-teal-400">
                        <Wallet className="w-3 h-3" />
                        Deposit
                      </span>
                    ) : bal.status === 'paid' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-green-500/10 border border-green-500/20 px-2 py-0.5 text-[10px] font-bold text-green-400">
                        <CheckCircle2 className="w-3 h-3" />
                        Lunas
                      </span>
                    ) : bal.status === 'partial' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 text-[10px] font-bold text-blue-400">
                        Sebagian
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                        <AlertCircle className="w-3 h-3" />
                        Belum Bayar
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-slate-400 max-w-[200px] truncate font-mono text-[11px]">
                    {lastTx ? `${lastTx.description} (${formatRupiah(lastTx.amount)})` : debtor.notes || '-'}
                  </td>
                  <td className="px-4 py-3.5 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => onAddTransaction(debtor, 'charge')}
                        className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 transition cursor-pointer"
                        title="Tambah Kasbon"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onAddTransaction(debtor, 'deposit')}
                        className="p-1.5 rounded-lg bg-teal-500/15 hover:bg-teal-500/30 text-teal-300 transition cursor-pointer"
                        title="Setor Deposit Saldo"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onPayTransaction(debtor)}
                        className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 transition cursor-pointer"
                        title="Bayar Kasbon"
                      >
                        <Banknote className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onShowQr(debtor)}
                        className="p-1.5 rounded-lg text-teal-400 hover:bg-teal-950 transition cursor-pointer"
                        title="Lihat / Bagikan QR Code Tagihan"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => shareToWhatsApp(debtor)}
                        className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-950 transition cursor-pointer"
                        title="Kirim Tagihan WhatsApp"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onSelectDebtor(debtor)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                        title="Lihat Detail Transaksi"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDebtorToDelete(debtor)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 transition cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Confirmation Popup Modal */}
      {debtorToDelete && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-white">Hapus Data Debitur?</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Apakah Anda yakin ingin menghapus debitur{' '}
                  <strong className="text-white">{debtorToDelete.name}</strong> beserta seluruh{' '}
                  <strong className="text-white">{debtorToDelete.transactions.length} transaksi</strong>{' '}
                  di dalamnya? Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setDebtorToDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteDebtor(debtorToDelete.id);
                  setDebtorToDelete(null);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white shadow-md transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Ya, Hapus Debitur</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
