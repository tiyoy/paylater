'use client';

import React, { useState } from 'react';
import { Debtor, TransactionCategory } from '@/lib/types';
import { calculateDebtorBalance } from '@/lib/calculations';
import { formatRupiah, parseExpression } from '@/lib/parser';
import { Zap, Check, User, Plus, Coffee, Utensils, Flame, Sparkles } from 'lucide-react';

interface QuickPosViewProps {
  debtors: Debtor[];
  onAddQuickTransaction: (
    debtorId: string,
    description: string,
    amount: number,
    category: TransactionCategory,
    type: 'charge' | 'payment' | 'deposit',
    expression?: string
  ) => void;
}

const COMMON_CANTEEN_ITEMS = [
  { name: 'Gorengan (5 btr)', amount: 10000, category: 'food' as TransactionCategory, icon: Utensils },
  { name: 'Gorengan Satuan', amount: 2000, category: 'food' as TransactionCategory, icon: Utensils },
  { name: 'Kopi Panas', amount: 5000, category: 'drink' as TransactionCategory, icon: Coffee },
  { name: 'Es Teh Manis', amount: 5000, category: 'drink' as TransactionCategory, icon: Coffee },
  { name: 'Teh Tarik', amount: 15000, category: 'drink' as TransactionCategory, icon: Coffee },
  { name: 'Rokok Dunhill', amount: 44000, category: 'cigarette' as TransactionCategory, icon: Flame },
  { name: 'Rokok Surya / Mild', amount: 35000, category: 'cigarette' as TransactionCategory, icon: Flame },
  { name: 'Nasi Rames / Padang', amount: 20000, category: 'food' as TransactionCategory, icon: Utensils },
  { name: 'Bubur Ayam', amount: 15000, category: 'food' as TransactionCategory, icon: Utensils },
  { name: 'Air Mineral', amount: 5000, category: 'drink' as TransactionCategory, icon: Coffee },
];

export const QuickPosView: React.FC<QuickPosViewProps> = ({ debtors, onAddQuickTransaction }) => {
  const [selectedDebtorId, setSelectedDebtorId] = useState<string>(debtors[0]?.id || '');
  const [customItem, setCustomItem] = useState('');
  const [customAmount, setCustomAmount] = useState('');
  const [expressionInput, setExpressionInput] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const selectedDebtor = debtors.find((d) => d.id === selectedDebtorId) ?? debtors[0];
  const activeDebtorId = selectedDebtor?.id || '';
  const bal = selectedDebtor ? calculateDebtorBalance(selectedDebtor) : null;

  const handleQuickAdd = (name: string, amount: number, category: TransactionCategory) => {
    if (!activeDebtorId) return;
    onAddQuickTransaction(
      activeDebtorId,
      name,
      amount,
      category,
      'charge',
      `${name} = ${amount / 1000}rb`
    );
    triggerFeedback(`Ditambahkan: ${name} (${formatRupiah(amount)})`);
  };

  const handleExpressionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDebtorId || !expressionInput.trim()) return;

    const parsed = parseExpression(expressionInput);
    if (parsed.items.length === 0) return;

    for (const item of parsed.items) {
      onAddQuickTransaction(
        activeDebtorId,
        item.name,
        item.subtotal,
        item.category,
        item.type,
        expressionInput
      );
    }

    const parts: string[] = [];
    if (parsed.totalCharge > 0) parts.push(`kasbon ${formatRupiah(parsed.totalCharge)}`);
    if (parsed.totalPayment > 0) parts.push(`bayar/deposit ${formatRupiah(parsed.totalPayment)}`);
    triggerFeedback(
      `Tercatat: ${parts.length > 0 ? parts.join(' + ') : formatRupiah(parsed.netAmount)} untuk ${
        selectedDebtor?.name || 'debitur'
      }`
    );
    setExpressionInput('');
  };

  const triggerFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 2500);
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 backdrop-blur-md">
      <div className="flex items-center justify-between pb-4 border-b border-slate-800">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-400" />
            Mode Kasir & Input Cepat Seluler
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Pilih debitur, lalu tekan item makanan/minuman untuk mencatat kasbon seketika.
          </p>
        </div>
        {feedbackMsg && (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-500/20 border border-green-500/30 text-green-400 text-xs font-bold animate-pulse">
            <Check className="w-3.5 h-3.5" />
            <span>{feedbackMsg}</span>
          </div>
        )}
      </div>

      {/* Step 1: Debtor Selector Chips */}
      <div className="mt-4">
        <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
          1. Pilih Debitur / Teman:
        </label>
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
          {debtors.map((deb) => {
            const debBal = calculateDebtorBalance(deb);
            const isSelected = deb.id === activeDebtorId;
            return (
              <button
                key={deb.id}
                onClick={() => setSelectedDebtorId(deb.id)}
                className={`flex-shrink-0 px-3.5 py-2 rounded-xl border text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-500 text-slate-950 shadow-md'
                    : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>{deb.name}</span>
                <span
                  className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded ${
                    isSelected ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-900 text-amber-400'
                  }`}
                >
                  {formatRupiah(debBal.netDebt)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Debtor Summary Banner */}
      {selectedDebtor && bal && (
        <div className="mt-4 p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-sm">
              {selectedDebtor.name.charAt(0)}
            </div>
            <div>
              <div className="text-sm font-bold text-white">{selectedDebtor.name}</div>
              <div className="text-xs text-slate-400">
                {selectedDebtor.department || 'Kantor'} • {selectedDebtor.transactions.length} item tersimpan
              </div>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Sisa Hutang:</span>
            <span className="text-base font-black font-mono text-amber-400">
              {formatRupiah(bal.netDebt)}
            </span>
          </div>
        </div>
      )}

      {/* Step 2: Quick Math / Note Expression Input */}
      <form onSubmit={handleExpressionSubmit} className="mt-4">
        <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
          2. Ketik Notasi Bebas (Contoh: Gorengan=20rb + Dunhill=44rb):
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={expressionInput}
            onChange={(e) => setExpressionInput(e.target.value)}
            placeholder="Ketik rumus e.g. 15rb+12rb+10rb atau Teh Tarik 15rb"
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-md transition cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            <span>Hitung & Simpan</span>
          </button>
        </div>
      </form>

      {/* Step 3: Fast Touch Items Grid */}
      <div className="mt-5">
        <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
          3. Atau Ketuk Menu Kantin Langsung (1-Klik Catat):
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {COMMON_CANTEEN_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <button
                key={idx}
                onClick={() => handleQuickAdd(item.name, item.amount, item.category)}
                className="flex flex-col items-start p-3 rounded-xl border border-slate-800 bg-slate-950/80 hover:bg-slate-800 hover:border-slate-700 active:scale-95 transition text-left cursor-pointer group"
              >
                <div className="flex items-center justify-between w-full mb-1">
                  <Icon className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition" />
                  <span className="text-xs font-black font-mono text-amber-400">
                    {formatRupiah(item.amount)}
                  </span>
                </div>
                <span className="text-xs font-bold text-white line-clamp-1">{item.name}</span>
                <span className="text-[10px] text-slate-500 capitalize">{item.category}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
