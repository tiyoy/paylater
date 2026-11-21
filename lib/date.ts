/**
 * Local (device timezone) date as YYYY-MM-DD.
 * Never use `toISOString()` for ledger dates: in WIB (UTC+7) it moves
 * transactions made before 07:00 to the previous day.
 */
export function toLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
