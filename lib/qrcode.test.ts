import test from 'node:test';
import assert from 'node:assert/strict';
import { getDebtorQRContent, generateQRCodeDataURL } from './qrcode';
import { Debtor } from './types';

const mockDebtor: Debtor = {
  id: 'deb-test-1',
  name: 'Mas Erik',
  department: 'Lantai 3',
  phone: '628123456701',
  status: 'unpaid',
  createdAt: '2026-11-01',
  updatedAt: '2026-11-01',
  transactions: [
    {
      id: 'tx-1',
      date: '2026-11-01',
      description: 'Gorengan',
      amount: 20000,
      type: 'charge',
      category: 'food',
    },
    {
      id: 'tx-2',
      date: '2026-11-01',
      description: 'Dunhill',
      amount: 44000,
      type: 'charge',
      category: 'cigarette',
    },
  ],
};

test('getDebtorQRContent formats link mode correctly', () => {
  const content = getDebtorQRContent(mockDebtor, 'link');
  assert.ok(content.includes('debtorId=deb-test-1'));
});

test('getDebtorQRContent formats whatsapp mode with phone and message', () => {
  const content = getDebtorQRContent(mockDebtor, 'whatsapp');
  assert.ok(content.startsWith('https://wa.me/628123456701?text='));
  assert.ok(content.includes(encodeURIComponent('Mas Erik')));
});

test('getDebtorQRContent formats text mode with debt amount', () => {
  const content = getDebtorQRContent(mockDebtor, 'text');
  assert.ok(content.includes('Mas Erik'));
  assert.ok(content.includes('Rp 64.000'));
});

test('generateQRCodeDataURL produces a valid base64 image data URL', async () => {
  const dataUrl = await generateQRCodeDataURL('https://example.com');
  assert.ok(dataUrl.startsWith('data:image/png;base64,'));
});
