import type { ParsedItem, ParseResult, TransactionCategory } from './types';

/**
 * Detect category from text/item name
 */
export function detectCategory(text: string): TransactionCategory {
  const lower = text.toLowerCase();
  if (
    lower.includes('rokok') ||
    lower.includes('dunhill') ||
    lower.includes('marlboro') ||
    lower.includes('sampoerna') ||
    lower.includes('surya') ||
    lower.includes('mild') ||
    lower.includes('djarum') ||
    lower.includes('esse') ||
    lower.includes('garam') ||
    lower.includes('kretek') ||
    lower.includes('vape') ||
    lower.includes('pod')
  ) {
    return 'cigarette';
  }

  if (
    lower.includes('kopi') ||
    lower.includes('teh') ||
    lower.includes('tarik') ||
    lower.includes('manis') ||
    lower.includes('susu') ||
    lower.includes('jus') ||
    lower.includes('aqua') ||
    lower.includes('minerale') ||
    lower.includes('nutrisari') ||
    lower.includes('es ') ||
    lower.includes('sirup') ||
    lower.includes('minum')
  ) {
    return 'drink';
  }

  if (
    lower.includes('gorengan') ||
    lower.includes('bubur') ||
    lower.includes('nasi') ||
    lower.includes('mie') ||
    lower.includes('bakso') ||
    lower.includes('soto') ||
    lower.includes('ayam') ||
    lower.includes('geprek') ||
    lower.includes('indomie') ||
    lower.includes('lontong') ||
    lower.includes('pecel') ||
    lower.includes('makan') ||
    lower.includes('telur') ||
    lower.includes('tahu') ||
    lower.includes('tempe')
  ) {
    return 'food';
  }

  if (
    lower.includes('kerupuk') ||
    lower.includes('snack') ||
    lower.includes('roti') ||
    lower.includes('biskuit') ||
    lower.includes('ciki') ||
    lower.includes('kacang') ||
    lower.includes('chitato') ||
    lower.includes('cemilan')
  ) {
    return 'snack';
  }

  if (
    lower.includes('bayar') ||
    lower.includes('cicil') ||
    lower.includes('lunas') ||
    lower.includes('potong') ||
    lower.includes('transfer')
  ) {
    return 'payment';
  }

  if (
    lower.includes('deposit') ||
    lower.includes('setor') ||
    lower.includes('topup') ||
    lower.includes('saldo') ||
    lower.includes('tabungan')
  ) {
    return 'deposit';
  }

  return 'other';
}

/**
 * Normalizes number string with indonesian shortcuts (e.g. "15rb", "15k", "1.5jt", "170")
 */
export function parseNumberValue(str: string, hasImplicitThousands: boolean = false): number {
  if (!str) return 0;
  const clean = str.trim().toLowerCase().replace(/\s+/g, '');

  // check for million (jt / mio / m)
  if (clean.endsWith('jt') || clean.endsWith('juta')) {
    const num = parseFloat(clean.replace(/(jt|juta)/g, '').replace(/,/g, '.'));
    return isNaN(num) ? 0 : Math.round(num * 1_000_000);
  }

  // check for thousand (rb / k)
  if (clean.endsWith('rb') || clean.endsWith('ribu') || clean.endsWith('k')) {
    const num = parseFloat(clean.replace(/(rb|ribu|k)/g, '').replace(/,/g, '.'));
    return isNaN(num) ? 0 : Math.round(num * 1_000);
  }

  // Raw number, might have dots as thousand separators e.g. "15.000" or plain "170"
  if (clean.includes('.') && !clean.includes(',')) {
    // If it looks like 15.000 (3 digits after dot), it's indonesian thousand dot
    const parts = clean.split('.');
    if (parts.length > 1 && parts[parts.length - 1].length === 3) {
      const pureNum = parseInt(clean.replace(/\./g, ''), 10);
      if (!isNaN(pureNum)) return pureNum;
    }
  }

  const rawNum = parseFloat(clean.replace(/,/g, '.'));
  if (isNaN(rawNum)) return 0;

  // In casual ledger notation (e.g., "170-15rb-15rb" or "23+30+22+25rb"),
  // small integers like 23, 30, 170 are almost universally shorthand for thousands (ribu)
  if (hasImplicitThousands && rawNum < 1000) {
    return Math.round(rawNum * 1000);
  }

  return Math.round(rawNum);
}

/**
 * Parses freeform Indonesian kasbon notes / expressions.
 * Examples:
 * - "Gorengan = 20rb + Dunhill = 44rb + Teh Manis 5 = 25rb"
 * - "15rb+12rb+10rb+10rb"
 * - "15rb+162rb+22rb+17rb+8rb-100rb"
 * - "Kang Awan : 170-15rb-15rb-15rb-15rb-15rb-22rb-15rb"
 */
export function parseExpression(input: string): ParseResult {
  if (!input || !input.trim()) {
    return { raw: '', items: [], totalCharge: 0, totalPayment: 0, netAmount: 0 };
  }

  const raw = input.trim();
  // Strip a leading day/title label if present, e.g. "Senin :" or "Mas Erik :".
  // Only the FIRST colon is considered, and only when the prefix is not itself a
  // payment/deposit keyword ("Bayar: 100rb" must stay a payment).
  let expressionText = raw;
  const colonIndex = expressionText.indexOf(':');
  if (colonIndex > 0 && colonIndex < 60) {
    const prefix = expressionText.substring(0, colonIndex).trim();
    if (prefix && detectCategory(prefix) === 'other') {
      expressionText = expressionText.substring(colonIndex + 1).trim();
    }
  }

  // Detect whether expression has "rb" or "k" anywhere to inform implicit thousands for bare numbers
  const hasThousandShortcut = /\d\s*(?:rb|ribu|k)\b/i.test(expressionText);

  // Split tokens by '+' or '-' while preserving the delimiter
  // e.g. "15rb+162rb-100rb" => ["+15rb", "+162rb", "-100rb"]
  const tokens: { sign: '+' | '-'; content: string }[] = [];
  let currentToken = '';
  let currentSign: '+' | '-' = '+';

  for (let i = 0; i < expressionText.length; i++) {
    const char = expressionText[i];
    if (char === '+' || char === '-') {
      if (currentToken.trim()) {
        tokens.push({ sign: currentSign, content: currentToken.trim() });
      }
      currentSign = char;
      currentToken = '';
    } else {
      currentToken += char;
    }
  }
  if (currentToken.trim()) {
    tokens.push({ sign: currentSign, content: currentToken.trim() });
  }

  const items: ParsedItem[] = [];
  let totalCharge = 0;
  let totalPayment = 0;

  for (const token of tokens) {
    const tokenStr = token.content;
    const isMinus = token.sign === '-';

    // Check if token has an item name with equals sign: e.g. "Gorengan = 20rb" or "Dunhill 2 = 88rb"
    let itemName = '';
    let amountStr = '';
    let quantity: number | undefined;

    if (tokenStr.includes('=')) {
      const parts = tokenStr.split('=');
      itemName = parts[0].trim();
      amountStr = parts.slice(1).join('=').trim();
    } else {
      // Check if ends with number, e.g. "Teh Manis 25rb" or pure number "20rb"
      const match = tokenStr.match(/^(.*?)(?:(?:\s+)|(?=[0-9]))([0-9.,]+(?:\s*(?:rb|ribu|k|jt|juta))?)$/i);
      if (match && match[1].trim() && match[2].trim()) {
        itemName = match[1].trim();
        amountStr = match[2].trim();
      } else {
        // Pure number or fallback
        amountStr = tokenStr;
        itemName = isMinus ? 'Pembayaran / Potong' : 'Kasbon';
      }
    }

    // Try extracting quantity from itemName, e.g. "Dunhill 2" or "Teh Manis 5"
    if (itemName) {
      const qtyMatch = itemName.match(/\b(\d+)\b$/);
      if (qtyMatch) {
        quantity = parseInt(qtyMatch[1], 10);
      }
    }

    const value = parseNumberValue(amountStr, hasThousandShortcut);

    if (value > 0) {
      const detectedCat = detectCategory(itemName);
      const isDeposit = detectedCat === 'deposit';
      const isPayment = !isDeposit && (isMinus || detectedCat === 'payment');
      const itemType = isDeposit ? 'deposit' : isPayment ? 'payment' : 'charge';
      const category = isDeposit ? 'deposit' : isPayment ? 'payment' : detectedCat;

      items.push({
        name: itemName || (isDeposit ? 'Deposit Saldo' : isPayment ? 'Pembayaran' : 'Kasbon'),
        quantity,
        subtotal: value,
        type: itemType,
        category,
      });

      if (isPayment || isDeposit) {
        totalPayment += value;
      } else {
        totalCharge += value;
      }
    }
  }

  return {
    raw,
    items,
    totalCharge,
    totalPayment,
    netAmount: Math.max(0, totalCharge - totalPayment),
  };
}

/**
 * Formats a number to Rupiah string, e.g. 15000 -> "Rp 15.000"
 */
export function formatRupiah(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) return 'Rp 0';
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

/**
 * Compact Rupiah format: 15000 -> "15rb", 1250000 -> "1.25jt"
 */
export function formatCompactRupiah(amount: number): string {
  if (!amount || amount === 0) return 'Rp 0';
  if (amount >= 1_000_000) {
    const jt = (amount / 1_000_000).toFixed(amount % 1_000_000 === 0 ? 0 : 1);
    return `${jt}jt`;
  }
  if (amount >= 1_000) {
    const rb = (amount / 1_000).toFixed(amount % 1_000 === 0 ? 0 : 0);
    return `${rb}rb`;
  }
  return `Rp ${amount}`;
}
