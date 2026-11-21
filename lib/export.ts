import type { Debtor, ClosedWeekRecord } from './types';
import { calculateDebtorBalance } from './calculations';
import { formatRupiah } from './parser';

/**
 * Sanitizes Indonesian phone numbers for wa.me URL
 * Converts '0812...' to '62812...' and strips non-numeric characters
 */
export function cleanWhatsAppPhone(phone?: string): string {
  if (!phone) return '';
  let clean = phone.replace(/[^0-9+]/g, '');
  if (clean.startsWith('+')) {
    clean = clean.substring(1);
  }
  if (clean.startsWith('0')) {
    clean = '62' + clean.substring(1);
  }
  return clean.replace(/[^0-9]/g, '');
}

/**
 * Generates friendly WhatsApp billing text for a debtor, including deposits and transactions
 */
export function generateWhatsAppMessage(debtor: Debtor, senderName: string = 'Kantin / Kasir'): string {
  const bal = calculateDebtorBalance(debtor);
  const now = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const lines = [
    `🧾 *TAGIHAN & SALDO PAYLATER / KASBON*`,
    `Halo *${debtor.name}*, berikut rincian catatan buku kasbon Anda per ${now}:`,
    `----------------------------------------`,
  ];

  if (debtor.transactions.length === 0) {
    lines.push(`_Tidak ada riwayat transaksi aktif._`);
  } else {
    debtor.transactions.forEach((tx, idx) => {
      const typeSign =
        tx.type === 'payment'
          ? '✅ [BAYAR]'
          : tx.type === 'deposit'
          ? '💰 [DEPOSIT]'
          : '🛒 [BELANJA]';
      const day = tx.dayLabel ? ` (${tx.dayLabel})` : '';
      lines.push(`${idx + 1}. ${typeSign} *${tx.description}*${day}`);
      if (tx.expression && tx.expression !== tx.description) {
        lines.push(`   _Notasi: ${tx.expression}_`);
      }
      lines.push(`   *${formatRupiah(tx.amount)}* (${tx.date})`);
    });
  }

  lines.push(`----------------------------------------`);
  lines.push(`Total Belanja (Kasbon): *${formatRupiah(bal.totalCharge)}*`);
  if (bal.totalPayment > 0) {
    lines.push(`Total Cicilan / Terbayar: *${formatRupiah(bal.totalPayment)}*`);
  }
  if (bal.totalDeposit > 0) {
    lines.push(`Total Deposit Masuk: *${formatRupiah(bal.totalDeposit)}*`);
  }

  if (bal.remainingDeposit > 0) {
    lines.push(`✨ *Sisa Saldo Deposit Aktif: ${formatRupiah(bal.remainingDeposit)}*`);
    lines.push(`🎉 *Status: SALDO DEPOSIT (Bebas Kasbon)*`);
  } else if (bal.netDebt === 0) {
    lines.push(`*Sisa Hutang: ${formatRupiah(0)}*`);
    lines.push(`🎉 *Status: LUNAS. Terima kasih banyak!*`);
  } else {
    lines.push(`⚠️ *SISA HUTANG AKTIF: ${formatRupiah(bal.netDebt)}*`);
    lines.push(`📌 *Status: ${bal.status === 'partial' ? 'TERBAYAR SEBAGIAN' : 'BELUM LUNAS'}*`);
  }

  lines.push(`\nMohon konfirmasi jika ada yang perlu disesuaikan. Terima kasih! 🙏`);
  lines.push(`_${senderName}_`);

  return lines.join('\n');
}

/**
 * Builds direct wa.me link with encoded message and optional phone override
 */
export function getWhatsAppDirectLink(debtor: Debtor, phoneOverride?: string, customMessage?: string): string {
  const text = customMessage ?? generateWhatsAppMessage(debtor);
  const encoded = encodeURIComponent(text);
  const targetPhone = phoneOverride !== undefined ? cleanWhatsAppPhone(phoneOverride) : cleanWhatsAppPhone(debtor.phone);
  return targetPhone ? `https://wa.me/${targetPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Opens WhatsApp web or mobile app with pre-filled billing text
 */
export function shareToWhatsApp(debtor: Debtor, senderName?: string, phoneOverride?: string): void {
  const url = getWhatsAppDirectLink(debtor, phoneOverride, generateWhatsAppMessage(debtor, senderName));
  window.open(url, '_blank');
}

/**
 * Exports data to JSON string for backup & migration
 */
export function exportToJSON(debtors: Debtor[], closedWeeks: ClosedWeekRecord[] = []): string {
  const payload = {
    app: 'PayLater Buku Kasbon',
    version: '1.1.0',
    exportedAt: new Date().toISOString(),
    totalDebtors: debtors.length,
    closedWeeks,
    debtors,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Downloads arbitrary file
 */
export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
