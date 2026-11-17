import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePeriodAnalytics } from './calculations';
import { isDateInClosedWeek, listExistingWeeks } from './weeks';
import { ClosedWeekRecord, Debtor, Transaction } from './types';

function mkTx(partial: Partial<Transaction> & { id: string; date: string; amount: number; type: Transaction['type'] }): Transaction {
  return {
    description: partial.description ?? 'Item',
    category: partial.category ?? (partial.type === 'payment' ? 'payment' : 'food'),
    ...partial,
  } as Transaction;
}

function mkDebtor(id: string, name: string, department: string | undefined, transactions: Transaction[]): Debtor {
  return {
    id,
    name,
    department,
    transactions,
    status: 'unpaid',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

const WEEK_START = '2026-11-16';
const WEEK_END = '2026-11-22';

const debtors: Debtor[] = [
  mkDebtor('deb-a', 'Mas Erik', 'Meja 1', [
    mkTx({ id: 't1', date: '2026-11-16', amount: 20000, type: 'charge' }), // batas awal
    mkTx({ id: 't2', date: '2026-11-18', amount: 44000, type: 'charge' }),
    mkTx({ id: 't3', date: '2026-11-22', amount: 20000, type: 'payment' }), // batas akhir
    mkTx({ id: 't4', date: '2026-11-15', amount: 10000, type: 'charge' }), // luar rentang
    mkTx({ id: 't5', date: '2026-11-23', amount: 5000, type: 'payment' }), // luar rentang
  ]),
  mkDebtor('deb-b', 'Bu Sari', 'Dapur', [
    mkTx({ id: 't6', date: '2026-11-17', amount: 30000, type: 'charge' }),
  ]),
  mkDebtor('deb-c', 'Andi', undefined, [
    mkTx({ id: 't7', date: '2026-10-05', amount: 12000, type: 'charge' }), // luar rentang
  ]),
];

test('calculatePeriodAnalytics menjumlahkan hanya transaksi dalam rentang', () => {
  const result = calculatePeriodAnalytics(debtors, WEEK_START, WEEK_END);
  assert.equal(result.totalCharge, 94000);
  assert.equal(result.totalPayment, 20000);
  assert.equal(result.totalDeposit, 0);
  assert.equal(result.transactionCount, 4);
  assert.equal(result.activeDebtorCount, 2);
});

test('calculatePeriodAnalytics perDebtor urut kasbon menurun & membawa department', () => {
  const result = calculatePeriodAnalytics(debtors, WEEK_START, WEEK_END);
  assert.equal(result.perDebtor[0].debtorId, 'deb-a');
  assert.equal(result.perDebtor[0].name, 'Mas Erik');
  assert.equal(result.perDebtor[0].department, 'Meja 1');
  assert.equal(result.perDebtor[0].charge, 64000);
  assert.equal(result.perDebtor[0].payment, 20000);
  assert.equal(result.perDebtor[1].debtorId, 'deb-b');
  assert.equal(result.perDebtor[1].charge, 30000);
});

test('isDateInClosedWeek menemukan minggu tertutup termasuk batas', () => {
  const closed: ClosedWeekRecord[] = [
    {
      weekStart: '2026-11-09',
      weekEnd: '2026-11-15',
      closedAt: '2026-11-16T08:00:00.000Z',
      totals: { totalCharge: 0, totalPayment: 0, totalDeposit: 0, transactionCount: 0, activeDebtorCount: 0 },
      perDebtor: [],
    },
  ];
  assert.equal(isDateInClosedWeek('2026-11-09', closed)?.weekStart, '2026-11-09');
  assert.equal(isDateInClosedWeek('2026-11-15', closed)?.weekStart, '2026-11-09');
  assert.equal(isDateInClosedWeek('2026-11-16', closed), null);
  assert.equal(isDateInClosedWeek('2026-11-08', closed), null);
});

test('listExistingWeeks union unik urut menurun termasuk minggu berjalan', () => {
  const closed: ClosedWeekRecord[] = [
    {
      weekStart: '2026-11-02',
      weekEnd: '2026-11-08',
      closedAt: '2026-11-09T08:00:00.000Z',
      totals: { totalCharge: 0, totalPayment: 0, totalDeposit: 0, transactionCount: 0, activeDebtorCount: 0 },
      perDebtor: [],
    },
  ];
  const weeks = listExistingWeeks(debtors, closed, '2026-11-17');
  // 2026-11-23 ada karena fixture memiliki transaksi ber tanggal 2026-11-23 (t5)
  assert.deepEqual(weeks, ['2026-11-23', '2026-11-16', '2026-11-09', '2026-11-02', '2026-10-05']);
});
