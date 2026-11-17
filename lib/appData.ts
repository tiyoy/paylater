import { AppDataPayload, ClosedWeekRecord, Debtor } from './types';

/**
 * Menormalkan hasil baca storage ke payload v2.
 * - Array (bentuk lama v1)  → dibungkus menjadi { version: 2, debtors, closedWeeks: [] }
 * - Objek payload v2        → diteruskan, closedWeeks dilengkapi bila tidak ada
 * - Selain itu              → payload kosong (fallback seed jadi urusan pemanggil)
 */
export function normalizeAppData(raw: unknown): AppDataPayload {
  if (Array.isArray(raw)) {
    return {
      version: 2,
      debtors: raw as Debtor[],
      closedWeeks: [],
    };
  }

  if (raw && typeof raw === 'object' && Array.isArray((raw as { debtors?: unknown }).debtors)) {
    const obj = raw as { debtors: Debtor[]; closedWeeks?: unknown };
    const closedWeeks = Array.isArray(obj.closedWeeks)
      ? (obj.closedWeeks as ClosedWeekRecord[])
      : [];
    return {
      version: 2,
      debtors: obj.debtors,
      closedWeeks,
    };
  }

  return {
    version: 2,
    debtors: [],
    closedWeeks: [],
  };
}
