import type { Debtor, Transaction } from './types';
import { calculateDebtorBalance, CATEGORY_META } from './calculations';
import { toLocalDateString } from './date';

/**
 * Escapes a cell value for standard CSV (RFC4180)
 */
function escapeCSV(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

const TX_TYPE_LABEL: Record<Transaction['type'], string> = {
  charge: 'Kasbon',
  payment: 'Pembayaran',
  deposit: 'Deposit',
};

/**
 * Exports all transactions of a single week (Senin–Minggu) as itemized CSV.
 */
export function exportWeeklyLedgerCSV(weekStart: string, weekEnd: string, debtors: Debtor[]): string {
  const headers = ['Tanggal', 'Hari', 'Deskripsi', 'Notasi', 'Kategori', 'Jenis', 'Nominal (Rp)', 'Debitur'];

  const rows: { date: string; debtorName: string; tx: Transaction }[] = [];
  for (const debtor of debtors) {
    for (const tx of debtor.transactions) {
      if (tx.date < weekStart || tx.date > weekEnd) continue;
      rows.push({ date: tx.date, debtorName: debtor.name, tx });
    }
  }

  rows.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.debtorName.localeCompare(b.debtorName, 'id');
  });

  const lines = rows.map(({ debtorName, tx }) =>
    [
      escapeCSV(tx.date),
      escapeCSV(tx.dayLabel || ''),
      escapeCSV(tx.description),
      escapeCSV(tx.expression || ''),
      escapeCSV(CATEGORY_META[tx.category]?.label || tx.category),
      escapeCSV(TX_TYPE_LABEL[tx.type] || tx.type),
      escapeCSV(tx.amount),
      escapeCSV(debtorName),
    ].join(',')
  );

  return [headers.join(','), ...lines].join('\r\n');
}

/**
 * Exports debtors and their active balances to CSV string
 */
export function exportDebtorsToCSV(debtors: Debtor[]): string {
  const headers = [
    'ID',
    'Nama Debitur',
    'No Telepon',
    'Departemen / Meja',
    'Total Kasbon (Rp)',
    'Total Terbayar (Rp)',
    'Sisa Hutang (Rp)',
    'Status',
    'Catatan',
    'Jumlah Transaksi',
    'Terakhir Diperbarui',
  ];

  const rows = debtors.map((deb) => {
    const bal = calculateDebtorBalance(deb);
    const statusLabel =
      bal.status === 'paid'
        ? 'LUNAS'
        : bal.status === 'partial'
        ? 'SEBAGIAN'
        : bal.status === 'deposit'
        ? 'DEPOSIT'
        : 'BELUM BAYAR';
    return [
      escapeCSV(deb.id),
      escapeCSV(deb.name),
      escapeCSV(deb.phone || ''),
      escapeCSV(deb.department || ''),
      escapeCSV(bal.totalCharge),
      escapeCSV(bal.totalPayment),
      escapeCSV(bal.netDebt),
      escapeCSV(statusLabel),
      escapeCSV(deb.notes || ''),
      escapeCSV(deb.transactions.length),
      escapeCSV(deb.updatedAt ? new Date(deb.updatedAt).toLocaleDateString('id-ID') : ''),
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\r\n');
}

/**
 * Exports all individual transactions into a detailed itemized CSV
 */
export function exportTransactionsToCSV(debtors: Debtor[]): string {
  const headers = [
    'ID Transaksi',
    'Nama Debitur',
    'Departemen',
    'Tanggal',
    'Hari',
    'Deskripsi Barang/Catatan',
    'Rumus / Notasi',
    'Kategori',
    'Tipe',
    'Jumlah (Rp)',
  ];

  const rows: string[] = [];

  for (const deb of debtors) {
    for (const tx of deb.transactions) {
      rows.push(
        [
          escapeCSV(tx.id),
          escapeCSV(deb.name),
          escapeCSV(deb.department || ''),
          escapeCSV(tx.date),
          escapeCSV(tx.dayLabel || ''),
          escapeCSV(tx.description),
          escapeCSV(tx.expression || ''),
          escapeCSV(tx.category),
          escapeCSV(
            tx.type === 'payment'
              ? 'PEMBAYARAN'
              : tx.type === 'deposit'
              ? 'DEPOSIT'
              : 'KASBON'
          ),
          escapeCSV(tx.amount),
        ].join(',')
      );
    }
  }

  return [headers.join(','), ...rows].join('\r\n');
}

/**
 * Downloads a string as a CSV file in the browser with UTF-8 BOM
 */
export function downloadCSV(csvContent: string, filename: string): void {
  // \uFEFF UTF-8 BOM for Excel compatibility
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Robust CSV parser that handles quotes, line breaks inside quotes, comma or semicolon
 */
export function parseCSVText(text: string): string[][] {
  const clean = text.trim();
  if (!clean) return [];

  // Detect delimiter: look at first line
  const firstLine = clean.split(/\r\n|\n/)[0];
  const semicolonCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const delimiter = semicolonCount > commaCount ? ';' : ',';

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuote = false;

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    const nextChar = clean[i + 1];

    if (char === '"') {
      if (insideQuote && nextChar === '"') {
        // Escaped double quote
        currentField += '"';
        i++;
      } else {
        // Toggle quote state
        insideQuote = !insideQuote;
      }
    } else if (char === delimiter && !insideQuote) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if ((char === '\r' || char === '\n') && !insideQuote) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentRow.push(currentField.trim());
      currentField = '';
      if (currentRow.some((f) => f.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((f) => f.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

/**
 * Parses spreadsheet amounts that may use Indonesian formatting:
 * "15.000" -> 15000, "1.500,50" -> 1500.5, "Rp 20.000" -> 20000.
 */
export function parseCSVAmount(val: string): number {
  if (!val) return 0;

  let cleaned = val.replace(/[^0-9.,-]/g, '').trim();
  if (!cleaned) return 0;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    // The right-most separator is the decimal separator.
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    cleaned = cleaned.replace(',', '.');
  } else if (hasDot) {
    const parts = cleaned.split('.');
    const looksLikeThousands =
      parts.length > 1 && parts.slice(1).every((part) => part.length === 3);
    if (looksLikeThousands) {
      cleaned = parts.join('');
    }
  }

  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? Math.abs(num) : 0;
}

export interface CSVImportResult {
  debtors: Debtor[];
  errors: string[];
  totalRowsProcessed: number;
}

/**
 * Converts parsed CSV rows into Debtor data
 */
export function importDebtorsFromCSVRows(rows: string[][]): CSVImportResult {
  const errors: string[] = [];
  if (rows.length < 2) {
    return { debtors: [], errors: ['File CSV kosong atau tidak memiliki baris data.'], totalRowsProcessed: 0 };
  }

  const rawHeaders = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  // Find column indices
  const nameIdx = rawHeaders.findIndex((h) => h.includes('nama') || h.includes('name') || h.includes('debitur'));
  const phoneIdx = rawHeaders.findIndex((h) => h.includes('telepon') || h.includes('phone') || h.includes('hp') || h.includes('wa'));
  const deptIdx = rawHeaders.findIndex((h) => h.includes('departemen') || h.includes('dept') || h.includes('meja') || h.includes('divisi'));
  const notesIdx = rawHeaders.findIndex((h) => h.includes('catatan') || h.includes('note') || h.includes('keterangan'));
  const debtIdx = rawHeaders.findIndex((h) => h.includes('sisa') || h.includes('hutang') || h.includes('kasbon') || h.includes('amount') || h.includes('total'));
  const paidIdx = rawHeaders.findIndex((h) => h.includes('terbayar') || h.includes('bayar') || h.includes('cicil'));
  const descIdx = rawHeaders.findIndex((h) => h.includes('deskripsi') || h.includes('barang') || h.includes('item'));

  if (nameIdx === -1) {
    return {
      debtors: [],
      errors: ['Kolom "Nama Debitur" tidak ditemukan di file CSV. Harap pastikan ada header nama.'],
      totalRowsProcessed: 0,
    };
  }

  const debtorMap = new Map<string, Debtor>();
  let rowCount = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const name = row[nameIdx]?.trim();
    if (!name) continue;

    rowCount++;
    const key = name.toLowerCase();

    let debtor = debtorMap.get(key);
    if (!debtor) {
      debtor = {
        id: `deb-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        name,
        phone: phoneIdx !== -1 ? row[phoneIdx]?.trim() : undefined,
        department: deptIdx !== -1 ? row[deptIdx]?.trim() : undefined,
        notes: notesIdx !== -1 ? row[notesIdx]?.trim() : undefined,
        transactions: [],
        status: 'unpaid',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      debtorMap.set(key, debtor);
    }

    // Check if row has an amount/charge or payment
    const debtAmountStr = debtIdx !== -1 ? row[debtIdx] : '';
    const paidAmountStr = paidIdx !== -1 ? row[paidIdx] : '';
    const itemDesc = descIdx !== -1 && row[descIdx] ? row[descIdx].trim() : 'Saldo Impor CSV';

    const parseNum = (val: string) => {
      return parseCSVAmount(val);
    };

    const debtVal = parseNum(debtAmountStr);
    const paidVal = parseNum(paidAmountStr);

    if (debtVal > 0) {
      debtor.transactions.push({
        id: `tx-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        date: toLocalDateString(),
        description: itemDesc,
        amount: debtVal,
        type: 'charge',
        category: 'other',
      });
    }

    if (paidVal > 0) {
      debtor.transactions.push({
        id: `tx-p-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        date: toLocalDateString(),
        description: 'Pembayaran Impor',
        amount: paidVal,
        type: 'payment',
        category: 'payment',
      });
    }

    // Refresh balance and status
    const bal = calculateDebtorBalance(debtor);
    debtor.status = bal.status;
  }

  return {
    debtors: Array.from(debtorMap.values()),
    errors,
    totalRowsProcessed: rowCount,
  };
}
