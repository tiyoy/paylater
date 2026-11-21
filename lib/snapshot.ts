import {
  ClosedWeekDebtorRow,
  ClosedWeekRecord,
  ClosedWeekTotals,
  Debtor,
  Transaction,
} from './types';
import { calculateDebtorBalance, calculatePeriodAnalytics } from './calculations';
import { isDateInClosedWeek, weekLabel } from './weeks';

export const WEEKLY_SNAPSHOT_FORMAT = 'paylater-weekly-snapshot' as const;

export interface WeeklySnapshotFile {
  format: typeof WEEKLY_SNAPSHOT_FORMAT;
  snapshotVersion: 1;
  weekStart: string;
  weekEnd: string;
  closedAt: string | null; // null = minggu masih berjalan
  totals: ClosedWeekTotals;
  perDebtor: Array<ClosedWeekDebtorRow & { transactions: Transaction[] }>;
}

/**
 * Membangun snapshot penuh satu minggu dari data asli (on-demand).
 * Hanya debitur yang punya transaksi pada rentang yang disertakan.
 */
export function buildWeeklySnapshot(
  weekStart: string,
  weekEnd: string,
  closedAt: string | null,
  debtors: Debtor[]
): WeeklySnapshotFile {
  const analytics = calculatePeriodAnalytics(debtors, weekStart, weekEnd);

  const perDebtor = analytics.perDebtor.map((row) => {
    const debtor = debtors.find((d) => d.id === row.debtorId);
    const transactions = (debtor?.transactions ?? [])
      .filter((tx) => tx.date >= weekStart && tx.date <= weekEnd)
      .slice()
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    return { ...row, transactions };
  });

  return {
    format: WEEKLY_SNAPSHOT_FORMAT,
    snapshotVersion: 1,
    weekStart,
    weekEnd,
    closedAt,
    totals: {
      totalCharge: analytics.totalCharge,
      totalPayment: analytics.totalPayment,
      totalDeposit: analytics.totalDeposit,
      transactionCount: analytics.transactionCount,
      activeDebtorCount: analytics.activeDebtorCount,
    },
    perDebtor,
  };
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TX_TYPES = new Set<Transaction['type']>(['charge', 'payment', 'deposit']);

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isSnapshotTransaction(value: unknown): value is Transaction {
  if (!value || typeof value !== 'object') return false;
  const tx = value as Partial<Transaction>;
  return (
    typeof tx.id === 'string' &&
    tx.id.length > 0 &&
    typeof tx.date === 'string' &&
    ISO_DATE_RE.test(tx.date) &&
    isFiniteNumber(tx.amount) &&
    typeof tx.type === 'string' &&
    TX_TYPES.has(tx.type as Transaction['type'])
  );
}

/**
 * Memvalidasi & mem-parse file snapshot JSON mingguan.
 */
export function parseWeeklySnapshot(
  text: string
): { ok: true; snapshot: WeeklySnapshotFile } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'File tidak valid: bukan JSON.' };
  }

  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'File tidak valid: struktur snapshot tidak dikenal.' };
  }

  const obj = raw as Partial<WeeklySnapshotFile>;
  if (obj.format !== WEEKLY_SNAPSHOT_FORMAT) {
    return { ok: false, error: 'File bukan snapshot buku mingguan PayLater.' };
  }
  if (obj.snapshotVersion !== 1) {
    return { ok: false, error: 'Versi snapshot tidak didukung.' };
  }
  if (
    typeof obj.weekStart !== 'string' ||
    typeof obj.weekEnd !== 'string' ||
    !ISO_DATE_RE.test(obj.weekStart) ||
    !ISO_DATE_RE.test(obj.weekEnd) ||
    obj.weekEnd < obj.weekStart ||
    (obj.closedAt !== null && typeof obj.closedAt !== 'string') ||
    !Array.isArray(obj.perDebtor)
  ) {
    return { ok: false, error: 'File tidak valid: data minggu tidak lengkap.' };
  }

  const totals = obj.totals as Partial<ClosedWeekTotals> | undefined;
  if (
    !totals ||
    !isFiniteNumber(totals.totalCharge) ||
    !isFiniteNumber(totals.totalPayment) ||
    !isFiniteNumber(totals.totalDeposit) ||
    !isFiniteNumber(totals.transactionCount) ||
    !isFiniteNumber(totals.activeDebtorCount)
  ) {
    return { ok: false, error: 'File tidak valid: ringkasan angka tidak lengkap.' };
  }

  for (const row of obj.perDebtor as unknown[]) {
    if (!row || typeof row !== 'object') {
      return { ok: false, error: 'File tidak valid: baris debitur tidak dikenal.' };
    }
    const debtorRow = row as Partial<WeeklySnapshotFile['perDebtor'][number]>;
    if (typeof debtorRow.name !== 'string' || !Array.isArray(debtorRow.transactions)) {
      return { ok: false, error: 'File tidak valid: data debitur tidak lengkap.' };
    }
    for (const tx of debtorRow.transactions as unknown[]) {
      if (!isSnapshotTransaction(tx)) {
        return { ok: false, error: 'File tidak valid: ada transaksi dengan format salah.' };
      }
    }
  }

  return { ok: true, snapshot: obj as WeeklySnapshotFile };
}

export interface SnapshotMergeResult {
  debtors: Debtor[];
  newDebtors: number;
  addedTransactions: number;
  skippedTransactions: number;
  refusedTransactions: number;
}

function newDebtorId(): string {
  return `deb-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
}

/**
 * Menggabungkan snapshot mingguan ke data debitur tanpa duplikasi.
 * - Ditolak bila minggu sasaran sedang tertutup (harus Buka Kembali dulu).
 * - Transaksi dengan id yang sudah ada dilewati (idempoten).
 * - Transaksi ber tanggal di minggu tertutup lain ditolak.
 * - Input tidak dimutasi.
 */
export function mergeWeeklySnapshot(
  snapshot: WeeklySnapshotFile,
  debtors: Debtor[],
  closedWeeks: ClosedWeekRecord[]
): { ok: true; result: SnapshotMergeResult } | { ok: false; error: string } {
  const targetClosed = isDateInClosedWeek(snapshot.weekStart, closedWeeks);
  if (targetClosed) {
    return {
      ok: false,
      error: `Minggu ${weekLabel(snapshot.weekStart)} masih tertutup. Buka Kembali dulu bila ingin mengembalikan data.`,
    };
  }

  const cloned: Debtor[] = debtors.map((d) => ({ ...d, transactions: [...d.transactions] }));
  const touched = new Set<string>();
  let newDebtors = 0;
  let addedTransactions = 0;
  let skippedTransactions = 0;
  let refusedTransactions = 0;

  for (const row of snapshot.perDebtor) {
    if (!row || typeof row !== 'object') continue;

    let target =
      cloned.find((d) => d.id === row.debtorId) ??
      cloned.find((d) => d.name.toLowerCase() === String(row.name || '').toLowerCase());

    if (!target) {
      const now = new Date().toISOString();
      target = {
        id: newDebtorId(),
        name: row.name || 'Tanpa Nama',
        department: row.department,
        transactions: [],
        status: 'unpaid',
        createdAt: now,
        updatedAt: now,
      };
      cloned.push(target);
      newDebtors++;
    }

    const rowTransactions = Array.isArray(row.transactions) ? row.transactions : [];
    for (const tx of rowTransactions) {
      if (!isSnapshotTransaction(tx)) {
        refusedTransactions++;
        continue;
      }
      if (target.transactions.some((existing) => existing.id === tx.id)) {
        skippedTransactions++;
        continue;
      }
      if (isDateInClosedWeek(tx.date, closedWeeks)) {
        refusedTransactions++;
        continue;
      }
      target.transactions.push({ ...tx });
      addedTransactions++;
    }

    touched.add(target.id);
  }

  for (const debtor of cloned) {
    if (touched.has(debtor.id)) {
      debtor.status = calculateDebtorBalance(debtor).status;
      debtor.updatedAt = new Date().toISOString();
    }
  }

  return {
    ok: true,
    result: { debtors: cloned, newDebtors, addedTransactions, skippedTransactions, refusedTransactions },
  };
}
