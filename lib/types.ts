export type TransactionCategory =
  | 'food'
  | 'drink'
  | 'cigarette'
  | 'snack'
  | 'payment'
  | 'deposit'
  | 'other';

export interface Transaction {
  id: string;
  date: string; // ISO date string YYYY-MM-DD
  time?: string; // HH:mm
  dayLabel?: string; // e.g. "Senin", "Selasa" as in photo
  description: string;
  expression?: string; // e.g. "Gorengan = 20rb + Dunhill = 44rb"
  amount: number; // positive rupiah (e.g. 20000)
  type: 'charge' | 'payment' | 'deposit'; // 'charge' = kasbon, 'payment' = bayar, 'deposit' = setor saldo awal
  category: TransactionCategory;
  notes?: string;
}

export type DebtorStatus = 'unpaid' | 'partial' | 'paid' | 'deposit';

export interface Debtor {
  id: string;
  name: string;
  phone?: string;
  department?: string; // Divisi / Bagian / Meja
  notes?: string;
  transactions: Transaction[];
  status: DebtorStatus;
  createdAt: string;
  updatedAt: string;
  dueDate?: string; // Jatuh tempo
  creditLimit?: number; // Batas limit kasbon
}

export type LayoutMode = 'cards' | 'table' | 'kanban' | 'quick-pos';
export type FilterStatus = 'all' | 'unpaid' | 'partial' | 'paid' | 'deposit';
export type SortOption =
  | 'debt-desc'
  | 'debt-asc'
  | 'name-asc'
  | 'name-desc'
  | 'updated-desc';

export type SyncState = 'synced' | 'syncing' | 'offline' | 'pending' | 'error';

export interface CloudSyncMeta {
  lastSyncTime: string | null;
  syncState: SyncState;
  deviceId: string;
  version: number;
}

export interface SecurityState {
  isE2EEEnabled: boolean;
  isLocked: boolean;
  hasPassphrase: boolean;
}

export interface ParsedItem {
  name: string;
  quantity?: number;
  unitPrice?: number;
  subtotal: number;
  type: 'charge' | 'payment' | 'deposit';
  category: TransactionCategory;
}

export interface ParseResult {
  raw: string;
  items: ParsedItem[];
  totalCharge: number;
  totalPayment: number;
  netAmount: number;
}

import type { FontChoice } from './fonts';
export type { FontChoice } from './fonts';
export type ColorPalette = 'emerald' | 'amber' | 'indigo' | 'rose' | 'cyan' | 'monochrome';
export type ThemeMode = 'light' | 'dark' | 'system';

export interface ActionResult {
  success: boolean;
  message: string;
}

export interface GoogleAccount {
  uid?: string;
  email: string;
  name: string;
  avatarUrl?: string;
  isConnected: boolean;
  lastSyncTime?: string;
}

export interface AppSettings {
  storeName: string;
  ownerName: string;
  fontChoice: FontChoice;
  colorPalette: ColorPalette;
  themeMode: ThemeMode;
  googleUser: GoogleAccount | null;
  autoSyncEnabled: boolean;
}

/* ===== Buku Mingguan ===== */

export interface ClosedWeekTotals {
  totalCharge: number;
  totalPayment: number;
  totalDeposit: number;
  transactionCount: number;
  activeDebtorCount: number;
}

export interface ClosedWeekDebtorRow {
  debtorId: string;
  name: string;
  department?: string;
  charge: number;
  payment: number;
  deposit: number;
}

/** Rekam arsip satu minggu yang sudah ditutup bukunya */
export interface ClosedWeekRecord {
  weekStart: string; // ID minggu = tanggal Senin YYYY-MM-DD (unik)
  weekEnd: string; // tanggal Minggu YYYY-MM-DD
  closedAt: string; // ISO datetime saat tutup buku
  totals: ClosedWeekTotals; // snapshot angka saat penutupan
  perDebtor: ClosedWeekDebtorRow[];
}

/** Payload penyimpanan aplikasi v2: data debitur + registri buku mingguan */
export interface AppDataPayload {
  version: 2;
  debtors: Debtor[];
  closedWeeks: ClosedWeekRecord[];
}
