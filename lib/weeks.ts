/**
 * Util minggu (Senin s/d Minggu, waktu lokal).
 * Semua tanggal berupa string YYYY-MM-DD. Perbandingan rentang memakai
 * pembanding string leksikografis yang aman untuk format tersebut.
 * Aritmetika hari memakai Date.UTC + getUTC* agar tidak tergeser zona waktu.
 */

import { ClosedWeekRecord, Debtor } from './types';

export type PeriodSelection = 'current' | 'previous' | 'all' | { custom: string };

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86400000;
const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

interface YMD {
  y: number;
  m: number;
  d: number;
}

function parseISODate(date: string): YMD {
  const match = DATE_RE.exec(date);
  if (!match) {
    throw new Error(`Tanggal tidak valid: ${date}`);
  }
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toISO(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function addDaysISO(date: string, days: number): string {
  const { y, m, d } = parseISODate(date);
  const shifted = new Date(Date.UTC(y, m - 1, d) + days * DAY_MS);
  return toISO(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

/** Tanggal lokal hari ini dalam format YYYY-MM-DD */
export function localToday(): string {
  const now = new Date();
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** Senin minggu dari tanggal yang diberikan */
export function getWeekStart(date: string): string {
  const { y, m, d } = parseISODate(date);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Minggu .. 6=Sabtu
  const offsetFromMonday = (weekday + 6) % 7; // 0=Senin .. 6=Minggu
  return addDaysISO(date, -offsetFromMonday);
}

/** ID stabil sebuah minggu = tanggal Senin-nya */
export function getWeekKey(date: string): string {
  return getWeekStart(date);
}

function buildWeekLabel(weekStart: string, weekEnd: string): string {
  const s = parseISODate(weekStart);
  const e = parseISODate(weekEnd);
  const endText = `${e.d} ${MONTHS_ID[e.m - 1]} ${e.y}`;
  if (s.y === e.y) {
    return `${s.d} – ${endText}`;
  }
  return `${s.d} ${MONTHS_ID[s.m - 1]} ${s.y} – ${endText}`;
}

export function getWeekRange(weekStart: string): { weekStart: string; weekEnd: string; label: string } {
  getWeekStart(weekStart); // validasi bentuk tanggal
  const weekEnd = addDaysISO(weekStart, 6);
  return { weekStart, weekEnd, label: buildWeekLabel(weekStart, weekEnd) };
}

export function weekLabel(weekStart: string): string {
  return getWeekRange(weekStart).label;
}

export function getCurrentWeekStart(today?: string): string {
  return getWeekStart(today ?? localToday());
}

export function getPreviousWeekStart(today?: string): string {
  return addDaysISO(getWeekStart(today ?? localToday()), -7);
}

/**
 * Tutup buku hanya boleh bila minggu tersebut sudah berakhir
 * (hari ini >= Minggu) atau hari ini adalah Minggu itu sendiri.
 */
export function canCloseWeek(weekStart: string, today: string): { ok: boolean; reason?: string } {
  const { weekEnd } = getWeekRange(weekStart);
  if (today >= weekEnd) {
    return { ok: true };
  }
  return {
    ok: false,
    reason: `Minggu ini masih berjalan hingga ${weekLabel(weekStart)}.`,
  };
}

/** Kembalikan record minggu tertutup yang memuat tanggal tsb (inklusif), atau null */
export function isDateInClosedWeek(date: string, closedWeeks: ClosedWeekRecord[]): ClosedWeekRecord | null {
  for (const record of closedWeeks) {
    if (date >= record.weekStart && date <= record.weekEnd) {
      return record;
    }
  }
  return null;
}

/**
 * Daftar ID minggu yang ada di data: union weekStart dari semua tanggal
 * transaksi + registri minggu tertutup + minggu berjalan. Unik, urut menurun.
 */
export function listExistingWeeks(
  debtors: Debtor[],
  closedWeeks: ClosedWeekRecord[],
  today?: string
): string[] {
  const set = new Set<string>();
  for (const debtor of debtors) {
    for (const tx of debtor.transactions) {
      if (tx.date) {
        set.add(getWeekStart(tx.date));
      }
    }
  }
  for (const record of closedWeeks) {
    set.add(record.weekStart);
  }
  set.add(getCurrentWeekStart(today));
  return Array.from(set).sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
}
