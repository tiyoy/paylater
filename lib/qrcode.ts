import type { Debtor } from './types';
import { calculateDebtorBalance } from './calculations';
import { formatRupiah } from './parser';
import { cleanWhatsAppPhone, generateWhatsAppMessage } from './export';

export type QRContentType = 'link' | 'whatsapp' | 'text' | 'qris';

/**
 * Builds the URL to view a specific debtor's profile/invoice directly
 */
export function getDebtorShareURL(debtorId: string): string {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/?debtorId=${encodeURIComponent(debtorId)}`;
  }
  return `/?debtorId=${encodeURIComponent(debtorId)}`;
}

/**
 * Returns formatted payload content for the QR code based on selected mode
 */
export function getDebtorQRContent(
  debtor: Debtor,
  mode: QRContentType,
  merchantName: string = 'PayLater Kantin'
): string {
  const bal = calculateDebtorBalance(debtor);

  switch (mode) {
    case 'link':
      return getDebtorShareURL(debtor.id);

    case 'whatsapp': {
      const waText = generateWhatsAppMessage(debtor, merchantName);
      const encoded = encodeURIComponent(waText);
      const phone = cleanWhatsAppPhone(debtor.phone);
      return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
    }

    case 'qris': {
      // Formatted payment request string compatible with mobile banking / QR scanners
      return `PAYMENT://${merchantName}?debtor=${encodeURIComponent(
        debtor.name
      )}&id=${encodeURIComponent(debtor.id)}&amount=${bal.netDebt}&currency=IDR`;
    }

    case 'text':
    default: {
      const itemsSummary = debtor.transactions
        .slice(-4)
        .map((t) => `${t.description}: ${formatRupiah(t.amount)}`)
        .join('\n');

      return [
        `[${merchantName}]`,
        `Debitur: ${debtor.name} (${debtor.department || 'Kantor'})`,
        `Sisa Hutang: ${formatRupiah(bal.netDebt)}`,
        `Status: ${
          bal.status === 'paid'
            ? 'LUNAS'
            : bal.status === 'partial'
            ? 'SEBAGIAN'
            : bal.status === 'deposit'
            ? 'DEPOSIT (LEBIH BAYAR)'
            : 'BELUM DIBAYAR'
        }`,
        `Tanggal: ${new Date().toLocaleDateString('id-ID')}`,
        itemsSummary ? `Item Terakhir:\n${itemsSummary}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    }
  }
}

/**
 * Generates high quality data URL (PNG) for a given text string
 */
export async function generateQRCodeDataURL(
  text: string,
  options?: {
    width?: number;
    margin?: number;
    darkColor?: string;
    lightColor?: string;
  }
): Promise<string> {
  const { default: QRCode } = await import('qrcode');
  return QRCode.toDataURL(text, {
    width: options?.width || 320,
    margin: options?.margin ?? 2,
    color: {
      dark: options?.darkColor || '#020617', // Slate-950
      light: options?.lightColor || '#ffffff',
    },
    errorCorrectionLevel: 'M',
  });
}

/**
 * Generates an SVG string of the QR code
 */
export async function generateQRCodeSVG(
  text: string,
  options?: {
    width?: number;
    margin?: number;
    darkColor?: string;
    lightColor?: string;
  }
): Promise<string> {
  const { default: QRCode } = await import('qrcode');
  return QRCode.toString(text, {
    type: 'svg',
    width: options?.width || 320,
    margin: options?.margin ?? 2,
    color: {
      dark: options?.darkColor || '#020617',
      light: options?.lightColor || '#ffffff',
    },
    errorCorrectionLevel: 'M',
  });
}
