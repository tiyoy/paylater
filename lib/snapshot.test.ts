import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWeeklySnapshot,
  parseWeeklySnapshot,
  mergeWeeklySnapshot,
} from './snapshot';
import { exportWeeklyLedgerCSV } from './csv';
import { exportToJSON } from './export';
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
const CLOSED_AT = '2026-11-22T20:00:00.000Z';

function baseDebtors(): Debtor[] {
  return [
    mkDebtor('deb-a', 'Mas Erik', 'Meja 1', [
      mkTx({ id: 't0', date: '2026-11-10', amount: 9999, type: 'charge' }), // luar minggu
      mkTx({ id: 't1', date: '2026-11-16', amount: 20000, type: 'charge' }),
      mkTx({ id: 't2', date: '2026-11-20', amount: 5000, type: 'payment' }),
    ]),
    mkDebtor('deb-b', 'Bu Sari', 'Dapur', [
      mkTx({ id: 't3', date: '2026-11-17', amount: 30000, type: 'charge' }),
    ]),
    mkDebtor('deb-c', 'Andi', undefined, [
      mkTx({ id: 't9', date: '2026-10-01', amount: 1000, type: 'charge' }), // tidak aktif minggu ini
    ]),
  ];
}

function closedOtherWeek(): ClosedWeekRecord[] {
  return [
    {
      weekStart: '2026-11-09',
      weekEnd: '2026-11-15',
      closedAt: '2026-11-16T08:00:00.000Z',
      totals: { totalCharge: 0, totalPayment: 0, totalDeposit: 0, transactionCount: 0, activeDebtorCount: 0 },
      perDebtor: [],
    },
  ];
}

test('buildWeeklySnapshot hanya memuat transaksi dalam rentang', () => {
  const snap = buildWeeklySnapshot(WEEK_START, WEEK_END, CLOSED_AT, baseDebtors());
  assert.equal(snap.format, 'paylater-weekly-snapshot');
  assert.equal(snap.snapshotVersion, 1);
  assert.equal(snap.closedAt, CLOSED_AT);
  assert.equal(snap.totals.totalCharge, 50000);
  assert.equal(snap.totals.totalPayment, 5000);
  assert.equal(snap.totals.transactionCount, 3);
  assert.equal(snap.totals.activeDebtorCount, 2);
  assert.equal(snap.perDebtor.length, 2);
  assert.equal(snap.perDebtor[0].debtorId, 'deb-b');
  assert.equal(snap.perDebtor[1].debtorId, 'deb-a');
  assert.deepEqual(
    snap.perDebtor[1].transactions.map((t) => t.id),
    ['t1', 't2']
  );
});

test('parseWeeklySnapshot menerima hasil build & menolak file tidak valid', () => {
  const snap = buildWeeklySnapshot(WEEK_START, WEEK_END, null, baseDebtors());
  const parsed = parseWeeklySnapshot(JSON.stringify(snap));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.snapshot.weekStart, WEEK_START);
    assert.equal(parsed.snapshot.closedAt, null);
  }

  assert.equal(parseWeeklySnapshot('bukan json').ok, false);
  assert.equal(parseWeeklySnapshot(JSON.stringify({ format: 'lain' })).ok, false);
  assert.equal(parseWeeklySnapshot(JSON.stringify({ format: 'paylater-weekly-snapshot' })).ok, false);

  // Data dalam (totals / perDebtor / transaksi) juga harus valid agar tidak crash saat preview.
  assert.equal(
    parseWeeklySnapshot(JSON.stringify({ ...snap, totals: undefined })).ok,
    false
  );
  assert.equal(
    parseWeeklySnapshot(JSON.stringify({ ...snap, perDebtor: [null] })).ok,
    false
  );
  assert.equal(
    parseWeeklySnapshot(
      JSON.stringify({
        ...snap,
        perDebtor: [
          {
            ...snap.perDebtor[0],
            transactions: [{ ...snap.perDebtor[0].transactions[0], amount: '20000' }],
          },
        ],
      })
    ).ok,
    false
  );
});

test('mergeWeeklySnapshot idempoten & tidak memutasi input', () => {
  const snapshot = buildWeeklySnapshot(WEEK_START, WEEK_END, CLOSED_AT, baseDebtors());
  const original = baseDebtors();
  const first = mergeWeeklySnapshot(snapshot, [], []);
  assert.equal(first.ok, true);
  if (!first.ok) return;
  assert.equal(first.result.newDebtors, 2);
  assert.equal(first.result.addedTransactions, 3);
  assert.equal(first.result.skippedTransactions, 0);
  const txCountAfterFirst = first.result.debtors.reduce((n, d) => n + d.transactions.length, 0);

  const second = mergeWeeklySnapshot(snapshot, first.result.debtors, []);
  assert.equal(second.ok, true);
  if (!second.ok) return;
  assert.equal(second.result.addedTransactions, 0);
  assert.equal(second.result.skippedTransactions, 3);
  assert.equal(second.result.debtors.reduce((n, d) => n + d.transactions.length, 0), txCountAfterFirst);

  // input asli tidak berubah
  assert.equal(original.reduce((n, d) => n + d.transactions.length, 0), 5);
});

test('mergeWeeklySnapshot match by nama dan hitung ulang status', () => {
  const snapshot = buildWeeklySnapshot(WEEK_START, WEEK_END, CLOSED_AT, baseDebtors());
  const existing = [mkDebtor('deb-x', 'Mas Erik', 'Meja 2', [])];
  const merged = mergeWeeklySnapshot(snapshot, existing, []);
  assert.equal(merged.ok, true);
  if (!merged.ok) return;
  const erik = merged.result.debtors.find((d) => d.name === 'Mas Erik');
  assert.ok(erik);
  assert.equal(erik!.id, 'deb-x'); // memakai debitur existing by nama
  assert.equal(erik!.status, 'partial'); // charge 20000, payment 5000
  assert.equal(merged.result.newDebtors, 1); // hanya Bu Sari
});

test('mergeWeeklySnapshot menolak minggu sasaran yang tertutup', () => {
  const snapshot = buildWeeklySnapshot(WEEK_START, WEEK_END, CLOSED_AT, baseDebtors());
  const targetClosed: ClosedWeekRecord[] = [
    {
      weekStart: WEEK_START,
      weekEnd: WEEK_END,
      closedAt: CLOSED_AT,
      totals: { totalCharge: 0, totalPayment: 0, totalDeposit: 0, transactionCount: 0, activeDebtorCount: 0 },
      perDebtor: [],
    },
  ];
  const merged = mergeWeeklySnapshot(snapshot, [], targetClosed);
  assert.equal(merged.ok, false);
});

test('mergeWeeklySnapshot menolak transaksi ber tanggal di minggu tertutup lain', () => {
  const snapshot = buildWeeklySnapshot(WEEK_START, WEEK_END, CLOSED_AT, baseDebtors());
  snapshot.perDebtor[0].transactions.push(
    mkTx({ id: 'tx-closed', date: '2026-11-12', amount: 7777, type: 'charge' })
  );
  const merged = mergeWeeklySnapshot(snapshot, [], closedOtherWeek());
  assert.equal(merged.ok, true);
  if (!merged.ok) return;
  assert.equal(merged.result.refusedTransactions, 1);
  assert.equal(merged.result.addedTransactions, 3);
});

test('exportWeeklyLedgerCSV memuat header dan baris terurut', () => {
  const csv = exportWeeklyLedgerCSV(WEEK_START, WEEK_END, baseDebtors());
  const lines = csv.split('\r\n');
  assert.equal(lines[0], 'Tanggal,Hari,Deskripsi,Notasi,Kategori,Jenis,Nominal (Rp),Debitur');
  assert.equal(lines.length, 4); // header + 3 transaksi
  assert.match(lines[1], /"2026-11-16"/);
  assert.match(lines[1], /"Mas Erik"/);
  assert.match(lines[2], /"2026-11-17"/);
  assert.match(lines[2], /"Bu Sari"/);
  assert.match(lines[3], /"2026-11-20"/);
  assert.match(lines[3], /"Pembayaran"/);
});

test('exportToJSON menyertakan closedWeeks', () => {
  const json = exportToJSON(baseDebtors(), closedOtherWeek());
  const parsed = JSON.parse(json);
  assert.equal(parsed.closedWeeks.length, 1);
  assert.equal(parsed.closedWeeks[0].weekStart, '2026-11-09');
  assert.equal(parsed.debtors.length, 3);
});
