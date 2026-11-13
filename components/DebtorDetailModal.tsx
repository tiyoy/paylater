'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Share2,
  Printer,
  Trash2,
  Pencil,
  Plus,
  Banknote,
  Building,
  Phone,
  CheckCircle2,
  Receipt,
  Calendar,
  QrCode,
  Download,
  Copy,
  Check,
  Wallet,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import { Debtor, Transaction } from '@/lib/types';
import { calculateDebtorBalance, CATEGORY_META } from '@/lib/calculations';
import { formatRupiah } from '@/lib/parser';
import { shareToWhatsApp, generateWhatsAppMessage, getWhatsAppDirectLink } from '@/lib/export';
import { generateQRCodeDataURL, getDebtorShareURL } from '@/lib/qrcode';

interface DebtorDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  debtor: Debtor | null;
  onAddTransaction: (debtor: Debtor, type?: 'charge' | 'payment' | 'deposit') => void;
  onPayTransaction: (debtor: Debtor) => void;
  onEditTransaction?: (debtor: Debtor, transaction: Transaction) => void;
  onDeleteTransaction: (debtorId: string, transactionId: string) => void;
  onEditDebtor?: (debtor: Debtor) => void;
  onDeleteDebtor?: (debtorId: string) => void;
  onSettleFull: (debtor: Debtor) => void;
}

export const DebtorDetailModal: React.FC<DebtorDetailModalProps> = ({
  isOpen,
  onClose,
  debtor,
  onAddTransaction,
  onPayTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onEditDebtor,
  onDeleteDebtor,
  onSettleFull,
}) => {
  const [activeTab, setActiveTab] = useState<'transactions' | 'whatsapp' | 'receipt' | 'qrcode'>('transactions');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isCopied, setIsCopied] = useState(false);
  const [phoneOverride, setPhoneOverride] = useState<string | null>(null);
  const [isWaLinkCopied, setIsWaLinkCopied] = useState(false);
  const [isMsgCopied, setIsMsgCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<
    | { type: 'debtor' }
    | { type: 'transaction'; transaction: Transaction }
    | null
  >(null);

  const targetPhone = phoneOverride !== null ? phoneOverride : (debtor?.phone || '');

  // Group transactions by date/day
  const dayGroups: Record<string, Transaction[]> = {};
  if (debtor) {
    for (const tx of debtor.transactions) {
      const key = tx.dayLabel || tx.date || 'Lainnya';
      if (!dayGroups[key]) dayGroups[key] = [];
      dayGroups[key].push(tx);
    }
  }

  // Generate QR when tab is opened
  React.useEffect(() => {
    let isCancelled = false;
    if (debtor && activeTab === 'qrcode') {
      const shareUrl = getDebtorShareURL(debtor.id);
      generateQRCodeDataURL(shareUrl, { width: 320, margin: 2 })
        .then((url) => {
          if (!isCancelled) setQrDataUrl(url);
        })
        .catch((err) => console.error(err));
    }
    return () => {
      isCancelled = true;
    };
  }, [debtor, activeTab]);

  if (!isOpen || !debtor) return null;

  const bal = calculateDebtorBalance(debtor);
  const waMessage = generateWhatsAppMessage(debtor);

  const handlePrint = () => {
    window.print();
  };

  const handleCopyLink = () => {
    const url = getDebtorShareURL(debtor.id);
    navigator.clipboard.writeText(url);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `qr_tagihan_${debtor.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-800 flex-shrink-0">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-black text-white">{debtor.name}</h2>
              {debtor.department && (
                <span className="flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300 font-medium">
                  <Building className="w-3 h-3 text-slate-400" />
                  {debtor.department}
                </span>
              )}
            </div>
            {debtor.phone && (
              <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                <Phone className="w-3 h-3" />
                {debtor.phone}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1">
            {onEditDebtor && (
              <button
                onClick={() => onEditDebtor(debtor)}
                className="text-slate-400 hover:text-amber-400 hover:bg-slate-800 p-1.5 rounded-lg transition cursor-pointer"
                title="Edit data debitur"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
            {onDeleteDebtor && (
              <button
                onClick={() => setConfirmDelete({ type: 'debtor' })}
                className="text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 p-1.5 rounded-lg transition cursor-pointer"
                title="Hapus debitur"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white hover:bg-slate-800 p-1.5 rounded-lg transition cursor-pointer"
              title="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Balance Overview Box */}
        <div className="mt-4 p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between flex-wrap gap-3 flex-shrink-0">
          <div>
            {bal.remainingDeposit > 0 ? (
              <>
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-400 block flex items-center gap-1">
                  <Wallet className="w-3 h-3" />
                  Saldo Deposit Aktif:
                </span>
                <div className="text-2xl font-black font-mono text-teal-300">
                  {formatRupiah(bal.remainingDeposit)}
                </div>
              </>
            ) : (
              <>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Sisa Kasbon Aktif:
                </span>
                <div
                  className={`text-2xl font-black font-mono ${
                    bal.netDebt > 0
                      ? bal.status === 'partial'
                        ? 'text-blue-400'
                        : 'text-amber-400'
                      : 'text-green-400'
                  }`}
                >
                  {formatRupiah(bal.netDebt)}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-4 text-xs font-mono flex-wrap">
            <div>
              <span className="text-slate-500 block text-[10px]">Total Belanja:</span>
              <span className="font-bold text-slate-300">{formatRupiah(bal.totalCharge)}</span>
            </div>
            {bal.totalPayment > 0 && (
              <div>
                <span className="text-slate-500 block text-[10px]">Total Cicilan:</span>
                <span className="font-bold text-emerald-400">{formatRupiah(bal.totalPayment)}</span>
              </div>
            )}
            {bal.totalDeposit > 0 && (
              <div>
                <span className="text-slate-500 block text-[10px]">Total Deposit:</span>
                <span className="font-bold text-teal-400">{formatRupiah(bal.totalDeposit)}</span>
              </div>
            )}
          </div>

          {/* Action buttons inside banner */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => onAddTransaction(debtor, 'charge')}
              className="flex w-20 items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Kasbon</span>
            </button>
            <button
              onClick={() => onAddTransaction(debtor, 'deposit')}
              className="flex w-20 items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold transition cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Deposit</span>
            </button>
            {bal.netDebt > 0 && (
              <button
                onClick={() => onPayTransaction(debtor)}
                className="flex w-20 items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition cursor-pointer"
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>Bayar</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab navigation: Rincian | Pratinjau WA | Struk */}
        <div className="mt-4 flex items-center gap-2 border-b border-slate-800 pb-2 text-xs font-bold flex-shrink-0">
          <button
            onClick={() => setActiveTab('transactions')}
            className={`px-3 py-1.5 rounded-lg transition ${
              activeTab === 'transactions'
                ? 'bg-slate-800 text-emerald-400'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Daftar Transaksi ({debtor.transactions.length})
          </button>
          <button
            onClick={() => setActiveTab('whatsapp')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition ${
              activeTab === 'whatsapp'
                ? 'bg-slate-800 text-emerald-400'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Format Tagihan WA</span>
          </button>
          <button
            onClick={() => setActiveTab('receipt')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition ${
              activeTab === 'receipt'
                ? 'bg-slate-800 text-emerald-400'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Struk Cetak</span>
          </button>
          <button
            onClick={() => setActiveTab('qrcode')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition ${
              activeTab === 'qrcode'
                ? 'bg-slate-800 text-emerald-400'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>QR Tagihan</span>
          </button>
        </div>

        {/* Tab Content Area */}
        <div className="mt-4 flex-1 overflow-y-auto pr-1 scrollbar-thin">
          {activeTab === 'transactions' && (
            <div className="space-y-4">
              {debtor.transactions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 italic rounded-xl border border-dashed border-slate-800">
                  Belum ada catatan transaksi kasbon.
                </div>
              ) : (
                Object.entries(dayGroups).map(([groupKey, txList]) => (
                  <div key={groupKey} className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-xs font-bold text-slate-300">
                      <span className="flex items-center gap-1.5 text-emerald-400">
                        <Calendar className="w-3.5 h-3.5" />
                        {groupKey}
                      </span>
                      <span className="font-mono text-slate-400">
                        {txList.length} Transaksi
                      </span>
                    </div>

                    <div className="space-y-2">
                      {txList.map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 hover:bg-slate-900 transition text-xs"
                        >
                          <div className="flex-1 min-w-0 pr-3">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  tx.type === 'deposit'
                                    ? 'bg-teal-400'
                                    : tx.type === 'payment'
                                    ? 'bg-emerald-400'
                                    : 'bg-amber-400'
                                }`}
                              />
                              <span className="font-semibold text-white truncate">
                                {tx.description}
                              </span>
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded capitalize ${
                                  tx.type === 'deposit'
                                    ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                                    : 'text-slate-400 bg-slate-800'
                                }`}
                              >
                                {tx.category === 'deposit' ? 'Deposit Saldo' : tx.category}
                              </span>
                            </div>
                            {tx.expression && tx.expression !== tx.description && (
                              <p className="text-[11px] text-slate-400 font-mono mt-0.5 ml-4 truncate">
                                Notasi: {tx.expression}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-3 flex-shrink-0">
                            <span
                              className={`font-mono font-bold ${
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
                            <div className="flex items-center gap-1">
                              {onEditTransaction && (
                                <button
                                  onClick={() => onEditTransaction(debtor, tx)}
                                  className="text-slate-500 hover:text-amber-400 p-1 rounded transition cursor-pointer"
                                  title="Edit transaksi ini"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                onClick={() => setConfirmDelete({ type: 'transaction', transaction: tx })}
                                className="text-slate-600 hover:text-rose-400 p-1 rounded transition cursor-pointer"
                                title="Hapus transaksi ini"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'whatsapp' && (
            <div className="space-y-4">
              {/* Dedicated Direct wa.me Sharing Box */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Share2 className="w-4 h-4 text-emerald-400" />
                    Kirim Ringkasan Kasbon & Saldo via wa.me Langsung
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">WhatsApp Direct</span>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                    Nomor WhatsApp Tujuan:
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Phone className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={targetPhone}
                        onChange={(e) => setPhoneOverride(e.target.value)}
                        placeholder="Contoh: 08123456789 atau 628123456789"
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 pl-8 pr-3 py-2 text-xs font-mono text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const directUrl = getWhatsAppDirectLink(debtor, targetPhone);
                        navigator.clipboard.writeText(directUrl);
                        setIsWaLinkCopied(true);
                        setTimeout(() => setIsWaLinkCopied(false), 2000);
                      }}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-teal-400 transition cursor-pointer flex-shrink-0"
                    >
                      {isWaLinkCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-green-400" />
                          <span className="text-green-400">Tersalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Link wa.me</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Direct wa.me Button */}
                <div className="pt-1">
                  <a
                    href={getWhatsAppDirectLink(debtor, targetPhone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shadow-md transition cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Buka wa.me Langsung ({targetPhone ? `wa.me/${targetPhone}` : 'Pilih Kontak WhatsApp'})</span>
                  </a>
                </div>
              </div>

              {/* Message preview */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-slate-300">Format Isi Pesan WhatsApp:</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(waMessage);
                      setIsMsgCopied(true);
                      setTimeout(() => setIsMsgCopied(false), 2000);
                    }}
                    className="text-xs font-semibold text-slate-400 hover:text-white flex items-center gap-1 transition cursor-pointer"
                  >
                    {isMsgCopied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                    <span>{isMsgCopied ? 'Teks Tersalin!' : 'Salin Seluruh Teks'}</span>
                  </button>
                </div>
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-slate-300 whitespace-pre-wrap leading-relaxed select-all max-h-56 overflow-y-auto scrollbar-thin">
                  {waMessage}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'receipt' && (
            <div className="space-y-3">
              <div className="max-w-md mx-auto p-6 rounded-2xl bg-white text-slate-950 shadow-lg font-mono text-xs">
                <div className="text-center pb-3 border-b border-dashed border-slate-300">
                  <h4 className="font-black text-sm tracking-widest uppercase">PAYLATER KANTIN</h4>
                  <p className="text-[10px] text-slate-600">Bukti Catatan Kasbon & Piutang</p>
                  <p className="text-[10px] text-slate-600 mt-1">{new Date().toLocaleString('id-ID')}</p>
                </div>

                <div className="py-3 border-b border-dashed border-slate-300 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Nama Debitur:</span>
                    <span className="font-bold">{debtor.name}</span>
                  </div>
                  {debtor.department && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Departemen:</span>
                      <span>{debtor.department}</span>
                    </div>
                  )}
                </div>

                <div className="py-3 border-b border-dashed border-slate-300 space-y-1.5">
                  {debtor.transactions.map((tx, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span>
                        {tx.type === 'deposit' ? '💰 [DEPOSIT] ' : ''}
                        {tx.description}
                      </span>
                      <span className="font-bold">
                        {tx.type === 'payment' ? '-' : tx.type === 'deposit' ? '+' : ''}
                        {formatRupiah(tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 space-y-1">
                  {bal.remainingDeposit > 0 ? (
                    <div className="flex justify-between font-bold text-sm text-teal-700">
                      <span>SALDO DEPOSIT AKTIF:</span>
                      <span>{formatRupiah(bal.remainingDeposit)}</span>
                    </div>
                  ) : (
                    <div className="flex justify-between font-bold text-sm">
                      <span>SISA HUTANG:</span>
                      <span>{formatRupiah(bal.netDebt)}</span>
                    </div>
                  )}
                  <div className="text-[10px] text-center text-slate-500 pt-3">
                    Terima kasih atas kepercayaannya.
                  </div>
                </div>
              </div>

              <div className="flex justify-center pt-2">
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Struk / Simpan PDF</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'qrcode' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-400">
                Pindai QR Code di bawah untuk membuka halaman tagihan personal atas nama <strong>{debtor.name}</strong>:
              </p>

              <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-white shadow-inner max-w-sm mx-auto">
                {qrDataUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrDataUrl}
                      alt={`QR Code Tagihan ${debtor.name}`}
                      className="w-52 h-52 rounded-lg object-contain shadow-sm"
                    />
                    <div className="mt-3 text-center">
                      <span className="text-sm font-black text-slate-900 block">{debtor.name}</span>
                      <span className="text-xs font-mono font-bold text-amber-600 block">
                        Sisa Kasbon: {formatRupiah(bal.netDebt)}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono mt-1 block">
                        Scan kamera ponsel untuk verifikasi tagihan
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="w-52 h-52 flex items-center justify-center text-slate-900 text-xs">
                    Membuat QR Code...
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  onClick={handleDownloadQr}
                  disabled={!qrDataUrl}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition cursor-pointer"
                >
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>Unduh QR (PNG)</span>
                </button>

                <button
                  onClick={handleCopyLink}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition cursor-pointer"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-4 h-4 text-green-400" />
                      <span className="text-green-400">Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-teal-400" />
                      <span>Salin Tautan Tagihan</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs flex-shrink-0">
          {bal.netDebt > 0 ? (
            <button
              onClick={() => onSettleFull(debtor)}
              className="text-emerald-400 hover:text-emerald-300 font-bold transition"
            >
              Lunaskan Seluruh Kasbon ({formatRupiah(bal.netDebt)})
            </button>
          ) : (
            <span className="text-green-400 font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Kasbon Lunas
            </span>
          )}

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold transition"
          >
            Tutup
          </button>
        </div>
      </div>

      {/* Confirmation Popup Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-white">
                  {confirmDelete.type === 'debtor'
                    ? 'Hapus Data Debitur?'
                    : 'Hapus Transaksi Ini?'}
                </h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {confirmDelete.type === 'debtor' ? (
                    <>
                      Apakah Anda yakin ingin menghapus debitur{' '}
                      <strong className="text-white">{debtor.name}</strong> beserta seluruh{' '}
                      <strong className="text-white">{debtor.transactions.length} transaksi</strong>{' '}
                      di dalamnya? Tindakan ini tidak dapat dibatalkan.
                    </>
                  ) : (
                    <>
                      Apakah Anda yakin ingin menghapus catatan transaksi{' '}
                      <strong className="text-white">{confirmDelete.transaction.description}</strong>{' '}
                      senilai{' '}
                      <strong className="text-rose-300 font-mono">
                        {formatRupiah(confirmDelete.transaction.amount)}
                      </strong>
                      ?
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmDelete.type === 'debtor') {
                    onDeleteDebtor?.(debtor.id);
                    setConfirmDelete(null);
                  } else {
                    onDeleteTransaction(debtor.id, confirmDelete.transaction.id);
                    setConfirmDelete(null);
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white shadow-md transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {confirmDelete.type === 'debtor' ? 'Ya, Hapus Debitur' : 'Ya, Hapus Transaksi'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
