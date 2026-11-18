'use client';

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Lock,
  LockOpen,
  Upload,
} from 'lucide-react';
import { ClosedWeekRecord, Debtor } from '@/lib/types';
import { calculatePeriodAnalytics } from '@/lib/calculations';
import {
  canCloseWeek,
  getWeekRange,
  listExistingWeeks,
  localToday,
  weekLabel,
} from '@/lib/weeks';
import {
  WeeklySnapshotFile,
  buildWeeklySnapshot,
  parseWeeklySnapshot,
} from '@/lib/snapshot';
import { exportWeeklyLedgerCSV, downloadCSV } from '@/lib/csv';
import { downloadFile } from '@/lib/export';
import { formatRupiah } from '@/lib/parser';
import { ConfirmActionModal } from '@/components/ConfirmActionModal';

interface WeeklyLedgerTabProps {
  debtors: Debtor[];
  closedWeeks: ClosedWeekRecord[];
  onCloseWeek: (weekStart: string) => void;
  onReopenWeek: (weekStart: string) => void;
  onImportSnapshot: (rawText: string) => { ok: boolean; message: string };
}

function formatClosedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Sub-tab Buku Mingguan: tutup/buka buku, arsip read-only, ekspor CSV,
 * unduh snapshot JSON, dan impor snapshot.
 */
export const WeeklyLedgerTab: React.FC<WeeklyLedgerTabProps> = ({
  debtors,
  closedWeeks,
  onCloseWeek,
  onReopenWeek,
  onImportSnapshot,
}) => {
  const [expandedWeeks, setExpandedWeeks] = useState<Set<string>>(new Set());
  const [pendingClose, setPendingClose] = useState<string | null>(null);
  const [pendingReopen, setPendingReopen] = useState<string | null>(null);

  const [importText, setImportText] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<WeeklySnapshotFile | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isImportConfirmOpen, setIsImportConfirmOpen] = useState(false);
  const [importResult, setImportResult] = useState<{ ok: boolean; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const today = localToday();
  const weeks = listExistingWeeks(debtors, closedWeeks);

  const recordByWeek = new Map(closedWeeks.map((record) => [record.weekStart, record]));

  const toggleExpanded = (weekStart: string) => {
    setExpandedWeeks((prev) => {
      const next = new Set(prev);
      if (next.has(weekStart)) next.delete(weekStart);
      else next.add(weekStart);
      return next;
    });
  };

  const downloadSnapshot = (weekStart: string, record?: ClosedWeekRecord) => {
    const { weekEnd } = getWeekRange(weekStart);
    const snapshot = buildWeeklySnapshot(weekStart, weekEnd, record?.closedAt ?? null, debtors);
    downloadFile(
      JSON.stringify(snapshot, null, 2),
      `paylater_snapshot_${weekStart}.json`,
      'application/json'
    );
  };

  const downloadWeekCSV = (weekStart: string) => {
    const { weekEnd } = getWeekRange(weekStart);
    const csv = exportWeeklyLedgerCSV(weekStart, weekEnd, debtors);
    downloadCSV(csv, `buku_mingguan_${weekStart}_${weekEnd}.csv`);
  };

  const handleSnapshotFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = String(event.target?.result ?? '');
      const parsed = parseWeeklySnapshot(text);
      setImportResult(null);
      if (!parsed.ok) {
        setImportError(parsed.error);
        setImportPreview(null);
        setImportText(null);
        return;
      }
      setImportError(null);
      setImportPreview(parsed.snapshot);
      setImportText(text);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (!importText) return;
    const result = onImportSnapshot(importText);
    setImportResult(result);
    setIsImportConfirmOpen(false);
    setImportPreview(null);
    setImportText(null);
  };

  const closeTarget = pendingClose ? getWeekRange(pendingClose) : null;
  const closeAnalytics = pendingClose
    ? calculatePeriodAnalytics(debtors, closeTarget!.weekStart, closeTarget!.weekEnd)
    : null;

  return (
    <div className="space-y-4">
      {/* Header aksi */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white">Buku Mingguan</h3>
          <p className="text-xs text-slate-400">
            Tutup buku per minggu (Senin–Minggu). Minggu tertutup bersifat read-only dan dapat
            diekspor atau diimpor kembali.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleSnapshotFile}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-teal-400" />
            Impor Snapshot
          </button>
        </div>
      </div>

      {importError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          <AlertTriangle className="mt-0.5 w-3.5 h-3.5 flex-shrink-0" />
          <span>{importError}</span>
        </div>
      )}

      {importPreview && (
        <div className="rounded-xl border border-teal-500/30 bg-teal-500/10 px-3 py-2.5 text-xs text-teal-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-bold">Preview impor:</span>{' '}
              {weekLabel(importPreview.weekStart)} • {importPreview.totals.transactionCount}{' '}
              transaksi • kasbon {formatRupiah(importPreview.totals.totalCharge)}
            </div>
            <button
              type="button"
              onClick={() => setIsImportConfirmOpen(true)}
              className="rounded-lg bg-teal-500/20 px-3 py-1.5 font-bold text-teal-200 transition hover:bg-teal-500/30 cursor-pointer"
            >
              Impor Sekarang
            </button>
          </div>
          {closedWeeks.some((record) => record.weekStart === importPreview.weekStart) && (
            <p className="mt-1 text-[11px] text-amber-300">
              Minggu tujuan masih tertutup. Buka Kembali dulu bila ingin mengembalikan data.
            </p>
          )}
        </div>
      )}

      {importResult && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
            importResult.ok
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          }`}
        >
          {importResult.ok ? (
            <CheckCircle2 className="mt-0.5 w-3.5 h-3.5 flex-shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 w-3.5 h-3.5 flex-shrink-0" />
          )}
          <span>{importResult.message}</span>
        </div>
      )}

      {/* Daftar minggu */}
      <div className="space-y-2">
        {weeks.map((weekStart) => {
          const record = recordByWeek.get(weekStart);
          const { weekEnd, label } = getWeekRange(weekStart);
          const totals = record
            ? record.totals
            : calculatePeriodAnalytics(debtors, weekStart, weekEnd);
          const closeCheck = canCloseWeek(weekStart, today);
          const isExpanded = expandedWeeks.has(weekStart);

          return (
            <div
              key={weekStart}
              className={`rounded-2xl border p-3.5 transition ${
                record
                  ? 'border-slate-700/80 bg-slate-950/60'
                  : 'border-emerald-500/30 bg-slate-950/40'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span className="text-sm font-bold text-white">{label}</span>
                    {record ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-600 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                        <Lock className="w-2.5 h-2.5" />
                        Ditutup {formatClosedAt(record.closedAt)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                        <LockOpen className="w-2.5 h-2.5" />
                        Berjalan
                      </span>
                    )}
                  </div>

                  <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] sm:grid-cols-5">
                    <div>
                      <span className="block text-slate-500">Kasbon</span>
                      <span className="font-mono font-bold text-amber-300">
                        {formatRupiah(totals.totalCharge)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Kas Masuk</span>
                      <span className="font-mono font-bold text-emerald-300">
                        {formatRupiah(totals.totalPayment)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Deposit</span>
                      <span className="font-mono font-bold text-teal-300">
                        {formatRupiah(totals.totalDeposit)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Transaksi</span>
                      <span className="font-bold text-slate-200">{totals.transactionCount}</span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Debitur Aktif</span>
                      <span className="font-bold text-slate-200">{totals.activeDebtorCount}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {record ? (
                    <>
                      <button
                        type="button"
                        onClick={() => downloadWeekCSV(weekStart)}
                        className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-700 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                        Ekspor CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadSnapshot(weekStart, record)}
                        className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-700 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-teal-400" />
                        Snapshot JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingReopen(weekStart)}
                        className="flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/20 cursor-pointer"
                      >
                        <LockOpen className="w-3.5 h-3.5" />
                        Buka Kembali
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setPendingClose(weekStart)}
                        disabled={!closeCheck.ok}
                        title={closeCheck.ok ? 'Tutup buku minggu ini' : closeCheck.reason}
                        className="flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        Tutup Buku
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadSnapshot(weekStart)}
                        className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-700 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-teal-400" />
                        Snapshot JSON
                      </button>
                    </>
                  )}

                  {record && (
                    <button
                      type="button"
                      onClick={() => toggleExpanded(weekStart)}
                      className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-700 cursor-pointer"
                      title="Lihat rincian arsip"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                      Rincian
                    </button>
                  )}
                </div>
              </div>

              {record && isExpanded && (
                <div className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70 scrollbar-thin">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-900/80 text-slate-400">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Debitur</th>
                        <th className="px-3 py-2 font-semibold">Departemen</th>
                        <th className="px-3 py-2 text-right font-semibold">Kasbon</th>
                        <th className="px-3 py-2 text-right font-semibold">Bayar</th>
                        <th className="px-3 py-2 text-right font-semibold">Deposit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {record.perDebtor.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3 py-3 text-center italic text-slate-500">
                            Tidak ada aktivitas pada minggu ini.
                          </td>
                        </tr>
                      ) : (
                        record.perDebtor.map((row) => (
                          <tr key={row.debtorId} className="text-slate-300">
                            <td className="px-3 py-2 font-semibold text-slate-200">{row.name}</td>
                            <td className="px-3 py-2 text-slate-400">{row.department || 'Umum'}</td>
                            <td className="px-3 py-2 text-right font-mono text-amber-300">
                              {formatRupiah(row.charge)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-emerald-300">
                              {formatRupiah(row.payment)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-teal-300">
                              {formatRupiah(row.deposit)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Konfirmasi Tutup Buku */}
      <ConfirmActionModal
        isOpen={pendingClose !== null}
        title="Tutup Buku Mingguan"
        description={
          <>
            Minggu <strong>{closeTarget?.label}</strong> akan dibekukan. Transaksi pada minggu ini
            tidak dapat ditambah, diubah, dipindah, atau dihapus sampai buku dibuka kembali. Sisa
            hutang tetap terbawa sebagai saldo awal minggu berikutnya.
          </>
        }
        details={
          closeAnalytics && (
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
              <span className="text-slate-400">Kasbon</span>
              <span className="text-right font-mono text-amber-300">
                {formatRupiah(closeAnalytics.totalCharge)}
              </span>
              <span className="text-slate-400">Kas Masuk</span>
              <span className="text-right font-mono text-emerald-300">
                {formatRupiah(closeAnalytics.totalPayment)}
              </span>
              <span className="text-slate-400">Deposit</span>
              <span className="text-right font-mono text-teal-300">
                {formatRupiah(closeAnalytics.totalDeposit)}
              </span>
              <span className="text-slate-400">Transaksi</span>
              <span className="text-right text-slate-200">{closeAnalytics.transactionCount}</span>
              <span className="text-slate-400">Debitur Aktif</span>
              <span className="text-right text-slate-200">{closeAnalytics.activeDebtorCount}</span>
            </div>
          )
        }
        confirmLabel="Ya, Tutup Buku"
        onCancel={() => setPendingClose(null)}
        onConfirm={() => {
          if (pendingClose) onCloseWeek(pendingClose);
          setPendingClose(null);
        }}
      />

      {/* Konfirmasi Buka Kembali */}
      <ConfirmActionModal
        isOpen={pendingReopen !== null}
        title="Buka Kembali Buku Mingguan"
        description={
          <>
            Buku minggu <strong>{pendingReopen ? weekLabel(pendingReopen) : ''}</strong> akan
            dibuka kembali agar transaksi dapat dikoreksi. Snapshot arsip minggu tersebut akan
            hilang dari registri (unduh snapshot lebih dulu bila masih diperlukan).
          </>
        }
        confirmLabel="Ya, Buka Kembali"
        onCancel={() => setPendingReopen(null)}
        onConfirm={() => {
          if (pendingReopen) onReopenWeek(pendingReopen);
          setPendingReopen(null);
        }}
      />

      {/* Konfirmasi Impor Snapshot */}
      <ConfirmActionModal
        isOpen={isImportConfirmOpen}
        title="Impor Snapshot Buku Mingguan"
        description={
          <>
            Transaksi dari snapshot minggu{' '}
            <strong>{importPreview ? weekLabel(importPreview.weekStart) : ''}</strong> akan
            digabungkan ke data saat ini. Transaksi dengan ID yang sama dilewati, dan transaksi
            pada minggu yang tertutup ditolak.
          </>
        }
        details={
          importPreview && (
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
              <span className="text-slate-400">Transaksi</span>
              <span className="text-right text-slate-200">
                {importPreview.totals.transactionCount}
              </span>
              <span className="text-slate-400">Kasbon</span>
              <span className="text-right font-mono text-amber-300">
                {formatRupiah(importPreview.totals.totalCharge)}
              </span>
              <span className="text-slate-400">Kas Masuk</span>
              <span className="text-right font-mono text-emerald-300">
                {formatRupiah(importPreview.totals.totalPayment)}
              </span>
              <span className="text-slate-400">Debitur Aktif</span>
              <span className="text-right text-slate-200">
                {importPreview.totals.activeDebtorCount}
              </span>
            </div>
          )
        }
        confirmLabel="Ya, Impor"
        onCancel={() => setIsImportConfirmOpen(false)}
        onConfirm={handleConfirmImport}
      />
    </div>
  );
};
