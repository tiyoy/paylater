import test from 'node:test';
import assert from 'node:assert/strict';
import {
  exportDebtorsToCSV,
  exportTransactionsToCSV,
  parseCSVAmount,
  parseCSVText,
  importDebtorsFromCSVRows,
} from './csv';
import type { Debtor } from './types';

test('parseCSVAmount understands Indonesian thousand/decimal separators', () => {
  assert.equal(parseCSVAmount('15.000'), 15000);
  assert.equal(parseCSVAmount('Rp 20.000'), 20000);
  assert.equal(parseCSVAmount('1.500,50'), 1500.5);
  assert.equal(parseCSVAmount('1,500.50'), 1500.5);
  assert.equal(parseCSVAmount('15000'), 15000);
  assert.equal(parseCSVAmount(''), 0);
});

function buildDebtor(overrides: Partial<Debtor> = {}): Debtor {
  return {
    id: 'deb-1',
    name: 'Budi',
    phone: '08123456789',
    transactions: [],
    status: 'deposit',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...overrides,
  };
}

test('summary CSV exports the deposit status instead of "BELUM BAYAR"', () => {
  const debtor = buildDebtor({
    transactions: [
      {
        id: 'tx-1',
        date: '2026-11-01',
        description: 'Setor Saldo',
        amount: 100000,
        type: 'deposit',
        category: 'deposit',
      },
    ],
  });

  const csv = exportDebtorsToCSV([debtor]);
  assert.ok(csv.includes('DEPOSIT'));
  assert.ok(!csv.includes('BELUM BAYAR'));
});

test('transaction CSV labels deposits as DEPOSIT', () => {
  const debtor = buildDebtor({
    transactions: [
      {
        id: 'tx-1',
        date: '2026-11-01',
        description: 'Setor Saldo',
        amount: 100000,
        type: 'deposit',
        category: 'deposit',
      },
    ],
  });

  const csv = exportTransactionsToCSV([debtor]);
  assert.ok(csv.includes('DEPOSIT'));
  assert.ok(!csv.includes('KASBON'));
});

test('CSV import parses thousand-dot amounts correctly', () => {
  const rows = parseCSVText('Nama Debitur,Sisa Hutang\nBudi,15.000\n');
  const result = importDebtorsFromCSVRows(rows);

  assert.equal(result.debtors.length, 1);
  assert.equal(result.debtors[0].transactions[0].amount, 15000);
});
