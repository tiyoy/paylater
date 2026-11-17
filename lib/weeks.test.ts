import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getWeekStart,
  getWeekRange,
  weekLabel,
  getCurrentWeekStart,
  getPreviousWeekStart,
  canCloseWeek,
} from './weeks';

test('getWeekStart kembali ke Senin minggu yang sama', () => {
  assert.equal(getWeekStart('2026-11-17'), '2026-11-16'); // Selasa
  assert.equal(getWeekStart('2026-11-16'), '2026-11-16'); // Senin tetap
  assert.equal(getWeekStart('2026-11-22'), '2026-11-16'); // Minggu
});

test('getWeekStart melewati akhir tahun dengan benar', () => {
  assert.equal(getWeekStart('2026-12-31'), '2026-12-28'); // Kamis
  const range = getWeekRange('2026-12-28');
  assert.equal(range.weekStart, '2026-12-28');
  assert.equal(range.weekEnd, '2027-01-03'); // Minggu
  assert.equal(range.label, '28 Des 2026 – 3 Jan 2027');
});

test('weekLabel memformat rentang Senin-Minggu', () => {
  assert.equal(weekLabel('2026-11-16'), '16 – 22 Nov 2026');
});

test('getCurrentWeekStart & getPreviousWeekStart', () => {
  assert.equal(getCurrentWeekStart('2026-11-17'), '2026-11-16');
  assert.equal(getPreviousWeekStart('2026-11-17'), '2026-11-09');
});

test('canCloseWeek hanya boleh setelah minggu berakhir', () => {
  assert.equal(canCloseWeek('2026-11-16', '2026-11-18').ok, false); // masih berjalan
  assert.equal(canCloseWeek('2026-11-16', '2026-11-22').ok, true); // hari Minggu
  assert.equal(canCloseWeek('2026-11-16', '2026-11-23').ok, true); // sudah lewat
  assert.ok(canCloseWeek('2026-11-16', '2026-11-18').reason);
});

test('getWeekStart menolak tanggal tidak valid', () => {
  assert.throws(() => getWeekStart('bukan-tanggal'));
});
