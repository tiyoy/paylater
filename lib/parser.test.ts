import test from 'node:test';
import assert from 'node:assert/strict';
import { parseExpression, parseNumberValue, detectCategory, formatRupiah } from './parser';

test('parseNumberValue parses indonesian suffixes correctly', () => {
  assert.equal(parseNumberValue('20rb'), 20000);
  assert.equal(parseNumberValue('44rb'), 44000);
  assert.equal(parseNumberValue('1.5jt'), 1500000);
  assert.equal(parseNumberValue('50k'), 50000);
  assert.equal(parseNumberValue('15.000'), 15000);
  assert.equal(parseNumberValue('170', true), 170000);
});

test('detectCategory classifies correctly', () => {
  assert.equal(detectCategory('Dunhill 2'), 'cigarette');
  assert.equal(detectCategory('Gorengan'), 'food');
  assert.equal(detectCategory('Teh Tarik'), 'drink');
  assert.equal(detectCategory('Chitato'), 'snack');
  assert.equal(detectCategory('Bayar kasbon'), 'payment');
});

test('parses photo expression: Mas Erik Senin items', () => {
  const result = parseExpression('Senin : Gorengan = 20rb + Dunhill = 44rb + Teh Manis 5 = 25rb');
  assert.equal(result.items.length, 3);
  assert.equal(result.totalCharge, 89000);
  assert.equal(result.items[0].name, 'Gorengan');
  assert.equal(result.items[0].subtotal, 20000);
  assert.equal(result.items[0].category, 'food');
  assert.equal(result.items[1].name, 'Dunhill');
  assert.equal(result.items[1].subtotal, 44000);
  assert.equal(result.items[1].category, 'cigarette');
  assert.equal(result.items[2].name, 'Teh Manis 5');
  assert.equal(result.items[2].subtotal, 25000);
  assert.equal(result.items[2].category, 'drink');
});

test('parses photo expression: Ega (15rb+12rb+10rb+10rb)', () => {
  const result = parseExpression('15rb+12rb+10rb+10rb');
  assert.equal(result.totalCharge, 47000);
  assert.equal(result.items.length, 4);
});

test('parses photo expression: Jeje (33rb+2rb+30rb)', () => {
  const result = parseExpression('33rb+2rb+30rb');
  assert.equal(result.totalCharge, 65000);
});

test('parses photo expression: Tania (15rb+15rb+20rb+22rb+30rb+25rb)', () => {
  const result = parseExpression('15rb+15rb+20rb+22rb+30rb+25rb');
  assert.equal(result.totalCharge, 127000);
});

test('parses photo expression: Kopet with partial payment -100rb', () => {
  const result = parseExpression('15rb+162rb+22rb+17rb+8rb-100rb');
  // charges = 15 + 162 + 22 + 17 + 8 = 224rb
  // payment = 100rb
  // net = 124rb
  assert.equal(result.totalCharge, 224000);
  assert.equal(result.totalPayment, 100000);
  assert.equal(result.netAmount, 124000);
});

test('parses photo expression: Om Dragon (23+30+22+25rb)', () => {
  const result = parseExpression('23+30+22+25rb');
  assert.equal(result.totalCharge, 100000);
});

test('formatRupiah formats proper indonesian currency', () => {
  assert.equal(formatRupiah(124000), 'Rp 124.000');
  assert.equal(formatRupiah(0), 'Rp 0');
});

test('detects deposit category and parses deposit items', () => {
  assert.equal(detectCategory('Deposit Awal'), 'deposit');
  assert.equal(detectCategory('Setor Saldo 100rb'), 'deposit');
  assert.equal(detectCategory('Topup saldo'), 'deposit');

  const res = parseExpression('Deposit = 50rb');
  assert.equal(res.items.length, 1);
  assert.equal(res.items[0].type, 'deposit');
  assert.equal(res.items[0].category, 'deposit');
  assert.equal(res.items[0].subtotal, 50000);
});

test('cleans indonesian phone numbers for wa.me', async () => {
  const { cleanWhatsAppPhone, getWhatsAppDirectLink } = await import('./export');
  assert.equal(cleanWhatsAppPhone('08123456789'), '628123456789');
  assert.equal(cleanWhatsAppPhone('+62812-3456-789'), '628123456789');
  assert.equal(cleanWhatsAppPhone('628123456789'), '628123456789');

  const dummyDebtor = {
    id: 'deb-1',
    name: 'Budi',
    phone: '08123456789',
    transactions: [],
    status: 'paid' as const,
    createdAt: '',
    updatedAt: '',
  };
  const link = getWhatsAppDirectLink(dummyDebtor);
  assert.ok(link.startsWith('https://wa.me/628123456789?text='));
});

test('calculateDebtorBalance handles remaining deposit correctly', async () => {
  const { calculateDebtorBalance } = await import('./calculations');
  const debtorWithDeposit = {
    id: 'deb-2',
    name: 'Andi',
    transactions: [
      {
        id: 'tx-1',
        date: '2026-11-08',
        description: 'Setor Saldo',
        amount: 100000,
        type: 'deposit' as const,
        category: 'deposit' as const,
      },
      {
        id: 'tx-2',
        date: '2026-11-08',
        description: 'Gorengan',
        amount: 20000,
        type: 'charge' as const,
        category: 'food' as const,
      },
    ],
    status: 'unpaid' as const,
    createdAt: '',
    updatedAt: '',
  };

  const bal = calculateDebtorBalance(debtorWithDeposit);
  assert.equal(bal.totalCharge, 20000);
  assert.equal(bal.totalDeposit, 100000);
  assert.equal(bal.netDebt, 0);
  assert.equal(bal.remainingDeposit, 80000);
  assert.equal(bal.status, 'deposit');
});
