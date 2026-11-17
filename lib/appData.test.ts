import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAppData } from './appData';
import { AppDataPayload, Debtor } from './types';

function mkDebtor(id: string, name: string): Debtor {
  return {
    id,
    name,
    transactions: [],
    status: 'unpaid',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

test('normalizeAppData membungkus array legacy menjadi payload v2', () => {
  const legacy = [mkDebtor('deb-1', 'Mas Erik'), mkDebtor('deb-2', 'Bu Sari')];
  const result = normalizeAppData(legacy);
  assert.equal(result.version, 2);
  assert.equal(result.debtors.length, 2);
  assert.equal(result.debtors[0].name, 'Mas Erik');
  assert.deepEqual(result.closedWeeks, []);
});

test('normalizeAppData meneruskan payload baru apa adanya', () => {
  const payload: AppDataPayload = {
    version: 2,
    debtors: [mkDebtor('deb-1', 'Andi')],
    closedWeeks: [
      {
        weekStart: '2026-11-09',
        weekEnd: '2026-11-15',
        closedAt: '2026-11-16T08:00:00.000Z',
        totals: { totalCharge: 0, totalPayment: 0, totalDeposit: 0, transactionCount: 0, activeDebtorCount: 0 },
        perDebtor: [],
      },
    ],
  };
  const result = normalizeAppData(payload);
  assert.deepEqual(result, payload);
});

test('normalizeAppData melengkapi payload tanpa closedWeeks', () => {
  const raw = { version: 2, debtors: [mkDebtor('deb-1', 'Andi')] };
  const result = normalizeAppData(raw);
  assert.equal(result.debtors.length, 1);
  assert.deepEqual(result.closedWeeks, []);
});

test('normalizeAppData menoleran input tidak dikenal', () => {
  for (const raw of [null, undefined, 'teks', 42, { foo: 'bar' }]) {
    const result = normalizeAppData(raw);
    assert.equal(result.version, 2);
    assert.deepEqual(result.debtors, []);
    assert.deepEqual(result.closedWeeks, []);
  }
});
