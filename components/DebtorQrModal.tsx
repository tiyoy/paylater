'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  QrCode,
  Download,
  Copy,
  Check,
  Printer,
  ExternalLink,
  MessageCircle,
  FileText,
  CreditCard,
  Building,
} from 'lucide-react';
import { Debtor } from '@/lib/types';
import { calculateDebtorBalance } from '@/lib/calculations';
import { formatRupiah } from '@/lib/parser';
import { copyTextToClipboard } from '@/lib/clipboard';
import {
  QRContentType,
  getDebtorQRContent,
  generateQRCodeDataURL,
} from '@/lib/qrcode';

interface DebtorQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  debtor: Debtor | null;
  storeName?: string;
}

export const DebtorQrModal: React.FC<DebtorQrModalProps> = ({
  isOpen,
  onClose,
  debtor,
  storeName = 'PayLater Kantin',
}) => {
  const [mode, setMode] = useState<QRContentType>('link');
  const [qrState, setQrState] = useState<{ url: string; key: string } | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  const bal = debtor ? calculateDebtorBalance(debtor) : null;
  const qrContent = debtor ? getDebtorQRContent(debtor, mode, storeName) : '';
  // Only show a QR that was generated for the exact current debtor/mode.
  const qrKey = debtor ? `${debtor.id}:${mode}:${storeName}` : '';
  const qrDataUrl = qrState?.key === qrKey ? qrState.url : '';

  useEffect(() => {
    let isCancelled = false;
    if (debtor) {
      const key = `${debtor.id}:${mode}:${storeName}`;
      const content = getDebtorQRContent(debtor, mode, storeName);
      generateQRCodeDataURL(content, { width: 360, margin: 2 })
        .then((url) => {
          if (!isCancelled) {
            setQrState({ url, key });
          }
        })
        .catch((err) => {
          console.error('Failed to generate QR code:', err);
        });
    }
    return () => {
      isCancelled = true;
    };
  }, [debtor, mode, storeName]);

  if (!isOpen || !debtor || !bal) return null;

  const handleCopy = async () => {
    const copied = await copyTextToClipboard(qrContent);
    if (copied) {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `qr_tagihan_${debtor.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">QR Code Tagihan Pribadi</h3>
              <p className="text-xs text-slate-400">Pindai untuk melihat rincian & bayar kasbon</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Debtor Profile Bar */}
        <div className="mt-4 p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-white truncate">{debtor.name}</h4>
              {debtor.department && (
                <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                  <Building className="w-2.5 h-2.5" />
                  {debtor.department}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">
              {debtor.transactions.length} transaksi tercatat
            </p>
          </div>

          <div className="text-right flex-shrink-0">
            <span className="text-[10px] text-slate-400 font-bold uppercase block">Sisa Hutang:</span>
            <span
              className={`text-base font-black font-mono ${
                bal.netDebt > 0 ? 'text-amber-400' : 'text-green-400'
              }`}
            >
              {formatRupiah(bal.netDebt)}
            </span>
          </div>
        </div>

        {/* QR Content Mode Selector */}
        <div className="mt-4">
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
            Format Isi QR Code:
          </label>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setMode('link')}
              className={`py-1.5 px-2 rounded-lg font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === 'link'
                  ? 'bg-emerald-600 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Tautan Online</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('whatsapp')}
              className={`py-1.5 px-2 rounded-lg font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === 'whatsapp'
                  ? 'bg-emerald-600 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp Chat</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`py-1.5 px-2 rounded-lg font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === 'text'
                  ? 'bg-emerald-600 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Rincian Struk</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('qris')}
              className={`py-1.5 px-2 rounded-lg font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === 'qris'
                  ? 'bg-emerald-600 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Bayar / Transfer</span>
            </button>
          </div>
        </div>

        {/* QR Code Frame */}
        <div className="print-area mt-4 flex flex-col items-center justify-center p-6 rounded-2xl bg-white shadow-inner">
          {!qrDataUrl ? (
            <div className="w-56 h-56 flex flex-col items-center justify-center text-slate-950 gap-2">
              <div className="w-8 h-8 animate-spin rounded-full border-3 border-emerald-600 border-t-transparent" />
              <span className="text-xs font-mono font-medium">Membuat QR Code...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt={`QR Code Tagihan ${debtor.name}`}
                className="w-56 h-56 rounded-lg object-contain shadow-sm"
              />
              <span className="mt-2 text-center text-xs font-bold text-slate-900 tracking-wide">
                {debtor.name} • {formatRupiah(bal.netDebt)}
              </span>
              <span className="text-[10px] text-slate-500 font-mono">
                {mode === 'link'
                  ? 'Pindai kamera untuk membuka halaman tagihan'
                  : mode === 'whatsapp'
                  ? 'Pindai untuk kirim rincian ke WhatsApp'
                  : mode === 'text'
                  ? 'Pindai untuk melihat nota teks kasbon'
                  : 'Pindai dengan aplikasi pembayaran'}
              </span>
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            onClick={handleDownload}
            disabled={!qrDataUrl}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Unduh PNG</span>
          </button>

          <button
            onClick={handleCopy}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition cursor-pointer"
          >
            {isCopied ? (
              <>
                <Check className="w-4 h-4 text-green-400" />
                <span className="text-green-400">Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-teal-400" />
                <span>Salin {mode === 'link' ? 'Tautan' : 'Isi QR'}</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-2">
          <button
            onClick={handlePrint}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-800 hover:bg-slate-800/80 text-xs font-medium text-slate-300 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-slate-400" />
            <span>Cetak Kartu QR Debitur</span>
          </button>
        </div>

        {/* Footer */}
        <div className="mt-5 pt-3 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
