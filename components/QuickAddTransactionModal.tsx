'use client';

import React, { useState } from 'react';
import { X, Plus, Banknote, Sparkles, Calendar, Tag, Wallet, Pencil } from 'lucide-react';
import { Debtor, Transaction, TransactionCategory } from '@/lib/types';
import { parseExpression, formatRupiah } from '@/lib/parser';
import { calculateDebtorBalance } from '@/lib/calculations';
import { toLocalDateString } from '@/lib/date';

interface QuickAddTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  debtors: Debtor[];
  defaultDebtorId?: string;
  defaultType?: 'charge' | 'payment' | 'deposit';
  transactionToEdit?: Transaction | null;
  onSaveTransaction: (
    debtorId: string,
    transaction: {
      description: string;
      expression?: string;
      amount: number;
      type: 'charge' | 'payment' | 'deposit';
      category: TransactionCategory;
      dayLabel?: string;
      date?: string;
    }
  ) => void;
  onEditTransaction?: (
    debtorId: string,
    transactionId: string,
    transaction: {
      description: string;
      expression?: string;
      amount: number;
      type: 'charge' | 'payment' | 'deposit';
      category: TransactionCategory;
      dayLabel?: string;
      date?: string;
    }
  ) => void;
}

export const QuickAddTransactionModal: React.FC<QuickAddTransactionModalProps> = ({
  isOpen,
  onClose,
  debtors,
  defaultDebtorId,
  defaultType = 'charge',
  transactionToEdit,
  onSaveTransaction,
  onEditTransaction,
}) => {
  const [selectedDebtorId, setSelectedDebtorId] = useState(defaultDebtorId || debtors[0]?.id || '');
  const [txType, setTxType] = useState<'charge' | 'payment' | 'deposit'>(
    transactionToEdit?.type || defaultType
  );
  const [inputExpression, setInputExpression] = useState(
    transactionToEdit
      ? transactionToEdit.expression ||
          (transactionToEdit.amount % 1000 === 0
            ? `${transactionToEdit.amount / 1000}rb`
            : String(transactionToEdit.amount))
      : ''
  );
  const [description, setDescription] = useState(transactionToEdit?.description || '');
  const [category, setCategory] = useState<TransactionCategory>(
    transactionToEdit &&
      transactionToEdit.category !== 'payment' &&
      transactionToEdit.category !== 'deposit'
      ? transactionToEdit.category
      : 'food'
  );
  const [isCategoryManuallySet, setIsCategoryManuallySet] = useState(!!transactionToEdit);
  const [dayLabel, setDayLabel] = useState(transactionToEdit?.dayLabel || '');

  if (!isOpen) return null;

  const selectedDebtor = debtors.find((d) => d.id === selectedDebtorId);
  const bal = selectedDebtor ? calculateDebtorBalance(selectedDebtor) : null;

  const parsed = inputExpression.trim() ? parseExpression(inputExpression) : null;

  const calculatedAmount =
    parsed && (parsed.totalCharge > 0 || parsed.totalPayment > 0)
      ? txType === 'payment' || txType === 'deposit'
        ? parsed.totalPayment > 0
          ? parsed.totalPayment
          : parsed.totalCharge
        : parsed.totalCharge > 0
        ? parsed.totalCharge
        : parsed.totalPayment
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDebtorId) return;

    if (calculatedAmount <= 0) {
      alert('Silakan masukkan nominal atau rumus nominal yang valid (misal: 25rb, 50rb, atau 100rb).');
      return;
    }

    const finalDesc =
      description.trim() ||
      (parsed?.items[0]?.name && parsed.items[0].name !== 'Kasbon' && parsed.items[0].name !== 'Pembayaran'
        ? parsed.items.map((i) => i.name).join(' + ')
        : txType === 'deposit'
        ? 'Deposit Saldo Kantin'
        : txType === 'payment'
        ? 'Pembayaran Kasbon'
        : 'Kasbon Kantin');

    const resolvedCategory: TransactionCategory =
      txType === 'deposit'
        ? 'deposit'
        : txType === 'payment'
        ? 'payment'
        : isCategoryManuallySet
        ? category
        : parsed?.items[0]?.category && parsed.items[0].category !== 'other'
        ? parsed.items[0].category
        : category;

    const txPayload = {
      description: finalDesc,
      expression: inputExpression.trim() || undefined,
      amount: calculatedAmount,
      type: txType,
      category: resolvedCategory,
      dayLabel: dayLabel.trim() || undefined,
      date: transactionToEdit?.date || toLocalDateString(),
    };

    if (transactionToEdit && onEditTransaction) {
      onEditTransaction(selectedDebtorId, transactionToEdit.id, txPayload);
    } else {
      onSaveTransaction(selectedDebtorId, txPayload);
    }

    // Reset and close
    setInputExpression('');
    setDescription('');
    setDayLabel('');
    onClose();
  };

  const handleQuickAmount = (val: number) => {
    if (txType === 'payment' && val === -1 && bal) {
      // Pay in full
      setInputExpression(`${bal.netDebt / 1000}rb`);
    } else {
      setInputExpression(`${val / 1000}rb`);
    }
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div
              className={`p-2 rounded-xl ${
                txType === 'deposit'
                  ? 'bg-teal-500/10 text-teal-400 border border-teal-500/20'
                  : txType === 'charge'
                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                  : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              }`}
            >
              {transactionToEdit ? (
                <Pencil className="w-5 h-5" />
              ) : txType === 'deposit' ? (
                <Wallet className="w-5 h-5" />
              ) : txType === 'charge' ? (
                <Plus className="w-5 h-5" />
              ) : (
                <Banknote className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {transactionToEdit
                  ? 'Edit Transaksi'
                  : txType === 'deposit'
                  ? 'Deposit / Saldo Perorangan'
                  : txType === 'charge'
                  ? 'Tambah Kasbon / Hutang'
                  : 'Catat Pembayaran / Cicil'}
              </h3>
              <p className="text-xs text-slate-400">
                {transactionToEdit
                  ? 'Perbarui nominal, notasi, atau keterangan transaksi'
                  : txType === 'deposit'
                  ? 'Setor saldo uang di muka untuk kantin'
                  : 'Kalkulator otomatis & notasi cepat'}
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

        {/* 3-Way Toggle: Kasbon (+) vs Bayar (-) vs Deposit (💰) */}
        <div className="mt-4 grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => setTxType('charge')}
            className={`py-2 rounded-lg font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              txType === 'charge'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span>Kasbon</span>
          </button>
          <button
            type="button"
            onClick={() => setTxType('payment')}
            className={`py-2 rounded-lg font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              txType === 'payment'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Banknote className="w-3.5 h-3.5" />
            <span>Bayar</span>
          </button>
          <button
            type="button"
            onClick={() => setTxType('deposit')}
            className={`py-2 rounded-lg font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              txType === 'deposit'
                ? 'bg-teal-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Deposit</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Select Debtor */}
          <div>
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1">
              Debitur / Teman:
            </label>
            <select
              value={selectedDebtorId}
              onChange={(e) => setSelectedDebtorId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              {debtors.map((deb) => {
                const b = calculateDebtorBalance(deb);
                return (
                  <option key={deb.id} value={deb.id}>
                    {deb.name} {deb.department ? `(${deb.department})` : ''} — Sisa: {formatRupiah(b.netDebt)}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Math Expression or Amount Input */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Nominal / Notasi Rumus:
              </label>
              <span className="text-[10px] text-slate-400">Bisa: 20rb, 15rb+12rb+10rb</span>
            </div>
            <input
              type="text"
              required
              autoFocus
              value={inputExpression}
              onChange={(e) => setInputExpression(e.target.value)}
              placeholder="Contoh: 15rb+12rb atau Dunhill = 44rb"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base font-mono text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />

            {/* Quick Amount Chips */}
            <div className="mt-2 flex items-center gap-1.5 flex-wrap">
              {(txType === 'deposit' ? [20000, 50000, 100000, 200000, 500000] : [5000, 10000, 20000, 50000, 100000]).map((val) => (
                <button
                  type="button"
                  key={val}
                  onClick={() => handleQuickAmount(val)}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-mono text-slate-300 font-semibold transition"
                >
                  +{val / 1000}rb
                </button>
              ))}
              {txType === 'payment' && bal && bal.netDebt > 0 && (
                <button
                  type="button"
                  onClick={() => handleQuickAmount(-1)}
                  className="px-2 py-1 rounded-lg bg-green-500/20 hover:bg-green-500/30 text-[11px] font-mono text-green-300 font-bold border border-green-500/30 transition"
                >
                  Lunas ({formatRupiah(bal.netDebt)})
                </button>
              )}
            </div>

            {/* Live Calculation Preview */}
            {calculatedAmount > 0 && (
              <div className="mt-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-400">Total Dihitung:</span>
                <span
                  className={`text-base font-black font-mono ${
                    txType === 'deposit'
                      ? 'text-teal-400'
                      : txType === 'payment'
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                  }`}
                >
                  {formatRupiah(calculatedAmount)}
                </span>
              </div>
            )}
          </div>

          {/* Description & Day Label */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Keterangan Item
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Gorengan, Rokok, dll"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-400" />
                Label Hari (e.g. Senin)
              </label>
              <input
                type="text"
                value={dayLabel}
                onChange={(e) => setDayLabel(e.target.value)}
                placeholder="Senin, Selasa, dll"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Category Chips (Only for Charge) */}
          {txType === 'charge' && (
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5 flex items-center gap-1">
                <Tag className="w-3 h-3 text-slate-400" />
                Kategori:
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {(['food', 'drink', 'cigarette', 'snack', 'other'] as TransactionCategory[]).map(
                  (cat) => (
                    <button
                      type="button"
                      key={cat}
                      onClick={() => {
                        setCategory(cat);
                        setIsCategoryManuallySet(true);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition ${
                        category === cat
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {cat === 'food'
                        ? 'Makanan'
                        : cat === 'drink'
                        ? 'Minuman'
                        : cat === 'cigarette'
                        ? 'Rokok'
                        : cat === 'snack'
                        ? 'Camilan'
                        : 'Lainnya'}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
            >
              Batal
            </button>
            <button
              type="submit"
              className={`px-5 py-2.5 rounded-xl text-xs font-bold text-slate-950 shadow-md transition ${
                txType === 'deposit'
                  ? 'bg-teal-500 hover:bg-teal-400'
                  : txType === 'charge'
                  ? 'bg-amber-500 hover:bg-amber-400'
                  : 'bg-emerald-500 hover:bg-emerald-400'
              }`}
            >
              {transactionToEdit
                ? 'Simpan Perubahan'
                : txType === 'deposit'
                ? 'Simpan Saldo Deposit'
                : txType === 'charge'
                ? 'Simpan Kasbon'
                : 'Catat Pembayaran'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
