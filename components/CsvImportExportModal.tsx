'use client';

import React, { useState } from 'react';
import {
  X,
  FileSpreadsheet,
  Download,
  Upload,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Database,
  ArrowRight,
} from 'lucide-react';
import { Debtor, ClosedWeekRecord } from '@/lib/types';
import {
  exportDebtorsToCSV,
  exportTransactionsToCSV,
  downloadCSV,
  parseCSVText,
  importDebtorsFromCSVRows,
} from '@/lib/csv';
import { exportToJSON, downloadFile } from '@/lib/export';

interface CsvImportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  debtors: Debtor[];
  closedWeeks: ClosedWeekRecord[];
  onImportComplete: (importedDebtors: Debtor[], mode: 'merge' | 'overwrite') => boolean;
}

export const CsvImportExportModal: React.FC<CsvImportExportModalProps> = ({
  isOpen,
  onClose,
  debtors,
  closedWeeks,
  onImportComplete,
}) => {
  const [activeTab, setActiveTab] = useState<'export' | 'import'>('export');
  const [csvContent, setCsvContent] = useState('');
  const [parsedPreview, setParsedPreview] = useState<string[][]>([]);
  const [importMode, setImportMode] = useState<'merge' | 'overwrite'>('merge');
  const [importStatus, setImportStatus] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  if (!isOpen) return null;

  const handleExportSummaryCSV = () => {
    const csv = exportDebtorsToCSV(debtors);
    const dateStr = new Date().toISOString().split('T')[0];
    downloadCSV(csv, `paylater_ringkasan_kasbon_${dateStr}.csv`);
  };

  const handleExportDetailCSV = () => {
    const csv = exportTransactionsToCSV(debtors);
    const dateStr = new Date().toISOString().split('T')[0];
    downloadCSV(csv, `paylater_rincian_transaksi_${dateStr}.csv`);
  };

  const handleExportJSON = () => {
    const jsonStr = exportToJSON(debtors, closedWeeks);
    const dateStr = new Date().toISOString().split('T')[0];
    downloadFile(jsonStr, `paylater_backup_${dateStr}.json`, 'application/json');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvContent(text);
      const rows = parseCSVText(text);
      setParsedPreview(rows.slice(0, 6)); // Preview first 5 data rows
      setImportStatus(null);
    };
    reader.readAsText(file);
  };

  const handleRunImport = () => {
    if (!csvContent.trim()) {
      setImportStatus({ message: 'Pilih file CSV terlebih dahulu.', type: 'error' });
      return;
    }

    const rows = parseCSVText(csvContent);
    const result = importDebtorsFromCSVRows(rows);

    if (result.errors.length > 0) {
      setImportStatus({ message: result.errors.join('; '), type: 'error' });
      return;
    }

    if (result.debtors.length === 0) {
      setImportStatus({ message: 'Tidak ada baris data debitur yang valid untuk diimpor.', type: 'error' });
      return;
    }

    const applied = onImportComplete(result.debtors, importMode);
    if (!applied) {
      setImportStatus({
        message:
          'Impor dibatalkan karena ada minggu yang sudah ditutup. Buka Kembali buku mingguan terlebih dahulu.',
        type: 'error',
      });
      return;
    }

    setImportStatus({
      message: `Berhasil mengimpor ${result.debtors.length} debitur (${result.totalRowsProcessed} baris diproses).`,
      type: 'success',
    });

    setTimeout(() => {
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Ekspor & Impor Data (CSV / JSON)</h3>
              <p className="text-xs text-slate-400">
                Pembaruan basis data cepat, analisis spreadsheet, dan cadangan offline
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

        {/* Tab switch: Ekspor vs Impor */}
        <div className="mt-4 grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold">
          <button
            onClick={() => setActiveTab('export')}
            className={`py-2 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'export'
                ? 'bg-teal-600 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>Ekspor File (CSV / JSON)</span>
          </button>
          <button
            onClick={() => setActiveTab('import')}
            className={`py-2 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'import'
                ? 'bg-emerald-600 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Impor Kembali File CSV</span>
          </button>
        </div>

        {/* Tab 1: Ekspor */}
        {activeTab === 'export' && (
          <div className="mt-5 space-y-4">
            <p className="text-xs text-slate-400">
              Pilih format ekspor data untuk analisis lebih mendalam di Microsoft Excel, Google Sheets, atau integrasi sistem lain:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Option 1: CSV Ringkasan */}
              <button
                onClick={handleExportSummaryCSV}
                className="flex flex-col items-start p-4 rounded-xl border border-slate-800 bg-slate-950/80 hover:bg-slate-800/80 hover:border-teal-500/50 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-teal-500/10 text-teal-400 group-hover:scale-110 transition mb-3">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div className="text-sm font-bold text-white">CSV Ringkasan Debitur</div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Kolom nama, telepon, total kasbon, terbayar, sisa hutang, dan status.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-teal-400">
                  Unduh .CSV <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>

              {/* Option 2: CSV Rincian Transaksi */}
              <button
                onClick={handleExportDetailCSV}
                className="flex flex-col items-start p-4 rounded-xl border border-slate-800 bg-slate-950/80 hover:bg-slate-800/80 hover:border-emerald-500/50 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 group-hover:scale-110 transition mb-3">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="text-sm font-bold text-white">CSV Rincian Transaksi</div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Itemized: Setiap item belanja, notasi rumus, hari/tanggal terperinci.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                  Unduh .CSV <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>

              {/* Option 3: Cadangan JSON */}
              <button
                onClick={handleExportJSON}
                className="flex flex-col items-start p-4 rounded-xl border border-slate-800 bg-slate-950/80 hover:bg-slate-800/80 hover:border-blue-500/50 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 group-hover:scale-110 transition mb-3">
                  <Database className="w-5 h-5" />
                </div>
                <div className="text-sm font-bold text-white">Cadangan Lengkap JSON</div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Format cadangan komplit struktur data internal aplikasi.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-blue-400">
                  Unduh .JSON <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Impor */}
        {activeTab === 'import' && (
          <div className="mt-5 space-y-4">
            <p className="text-xs text-slate-400">
              Impor file CSV (hasil ekspor dari aplikasi ini atau format spreadsheet Anda dengan kolom Nama Debitur, Sisa Hutang, dll).
            </p>

            {/* File picker */}
            <div className="border-2 border-dashed border-slate-700 hover:border-emerald-500/50 rounded-2xl p-6 text-center bg-slate-950/50 transition">
              <Upload className="mx-auto w-8 h-8 text-slate-500 mb-2" />
              <label className="inline-block px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-slate-950 cursor-pointer shadow-md transition">
                Pilih File CSV dari Perangkat
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-slate-500 mt-2">
                Mendukung separator koma (,) atau titik-koma (;) serta quote otomatis.
              </p>
            </div>

            {/* Mode selection: Merge vs Overwrite */}
            <div className="flex items-center gap-4 text-xs">
              <span className="font-semibold text-slate-300">Metode Impor:</span>
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                <input
                  type="radio"
                  name="importMode"
                  value="merge"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  className="accent-emerald-500"
                />
                <span>Gabungkan (Merge dengan data ada)</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                <input
                  type="radio"
                  name="importMode"
                  value="overwrite"
                  checked={importMode === 'overwrite'}
                  onChange={() => setImportMode('overwrite')}
                  className="accent-emerald-500"
                />
                <span>Ganti Seluruh Data (Overwrite)</span>
              </label>
            </div>

            {/* Preview table */}
            {parsedPreview.length > 0 && (
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 overflow-x-auto text-xs max-h-40">
                <div className="font-bold text-slate-300 mb-1.5">Pratinjau Baris CSV:</div>
                <table className="w-full text-left text-[11px] text-slate-400">
                  <tbody>
                    {parsedPreview.map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx === 0 ? 'font-bold text-emerald-400' : ''}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-2 py-1 border-b border-slate-900 truncate max-w-[150px]">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Status message */}
            {importStatus && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                  importStatus.type === 'success'
                    ? 'bg-green-500/20 text-green-300 border border-green-500/30'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                }`}
              >
                {importStatus.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                )}
                <span>{importStatus.message}</span>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={handleRunImport}
                disabled={!csvContent}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-slate-950 shadow-md transition"
              >
                Mulai Impor Data Sekarang
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-5 pt-3 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
