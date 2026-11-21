import type { Debtor, TransactionCategory, ClosedWeekDebtorRow } from './types';

export interface DebtorBalance {
  totalCharge: number;
  totalPayment: number;
  totalDeposit: number;
  netDebt: number;
  remainingDeposit: number;
  status: 'unpaid' | 'partial' | 'paid' | 'deposit';
}

export function calculateDebtorBalance(debtor: Debtor): DebtorBalance {
  let totalCharge = 0;
  let totalPayment = 0;
  let totalDeposit = 0;

  for (const tx of debtor.transactions) {
    if (tx.type === 'payment') {
      totalPayment += tx.amount;
    } else if (tx.type === 'deposit') {
      totalDeposit += tx.amount;
    } else {
      totalCharge += tx.amount;
    }
  }

  const totalCredits = totalPayment + totalDeposit;
  const netDebt = Math.max(0, totalCharge - totalCredits);
  const remainingDeposit = Math.max(0, totalCredits - totalCharge);

  let status: 'unpaid' | 'partial' | 'paid' | 'deposit' = 'unpaid';

  if (remainingDeposit > 0) {
    status = 'deposit';
  } else if (netDebt === 0) {
    status = 'paid';
  } else if (totalCredits > 0 && netDebt > 0) {
    status = 'partial';
  } else {
    status = 'unpaid';
  }

  return {
    totalCharge,
    totalPayment,
    totalDeposit,
    netDebt,
    remainingDeposit,
    status,
  };
}

export interface GlobalAnalytics {
  totalActiveDebt: number;
  totalCollected: number;
  totalDeposit: number;
  totalRemainingDeposit: number;
  totalGrossDebt: number;
  totalDebtors: number;
  debtorWithDebtCount: number;
  debtorWithDepositCount: number;
  settledDebtorCount: number;
  topDebtors: { debtor: Debtor; netDebt: number }[];
  categoryBreakdown: { category: TransactionCategory; label: string; amount: number; percentage: number; color: string }[];
  recentTransactionsCount: number;
}

export const CATEGORY_META: Record<TransactionCategory, { label: string; color: string; icon: string }> = {
  food: { label: 'Makanan', color: '#f59e0b', icon: 'Utensils' },
  drink: { label: 'Minuman', color: '#06b6d4', icon: 'Coffee' },
  cigarette: { label: 'Rokok', color: '#ef4444', icon: 'Flame' },
  snack: { label: 'Camilan', color: '#8b5cf6', icon: 'Cookie' },
  payment: { label: 'Pembayaran', color: '#10b981', icon: 'CheckCircle' },
  deposit: { label: 'Deposit Saldo', color: '#14b8a6', icon: 'Wallet' },
  other: { label: 'Lain-lain', color: '#64748b', icon: 'Tag' },
};

export function calculateGlobalAnalytics(debtors: Debtor[]): GlobalAnalytics {
  let totalActiveDebt = 0;
  let totalCollected = 0;
  let totalDeposit = 0;
  let totalRemainingDeposit = 0;
  let totalGrossDebt = 0;
  let debtorWithDebtCount = 0;
  let debtorWithDepositCount = 0;
  let settledDebtorCount = 0;
  let recentTransactionsCount = 0;

  const categoryTotals: Record<TransactionCategory, number> = {
    food: 0,
    drink: 0,
    cigarette: 0,
    snack: 0,
    payment: 0,
    deposit: 0,
    other: 0,
  };

  const debtorBalances: { debtor: Debtor; netDebt: number }[] = [];

  for (const debtor of debtors) {
    const bal = calculateDebtorBalance(debtor);
    totalActiveDebt += bal.netDebt;
    totalCollected += bal.totalPayment;
    totalDeposit += bal.totalDeposit;
    totalRemainingDeposit += bal.remainingDeposit;
    totalGrossDebt += bal.totalCharge;

    if (bal.netDebt > 0) {
      debtorWithDebtCount++;
      debtorBalances.push({ debtor, netDebt: bal.netDebt });
    } else if (bal.remainingDeposit > 0) {
      debtorWithDepositCount++;
      settledDebtorCount++;
    } else {
      settledDebtorCount++;
    }

    for (const tx of debtor.transactions) {
      recentTransactionsCount++;
      if (tx.type === 'charge') {
        const cat = tx.category || 'other';
        categoryTotals[cat] = (categoryTotals[cat] || 0) + tx.amount;
      }
    }
  }

  // Sort top debtors descending
  debtorBalances.sort((a, b) => b.netDebt - a.netDebt);

  // Category breakdown calculation
  const totalItemSpend = Object.entries(categoryTotals)
    .filter(([k]) => k !== 'payment' && k !== 'deposit')
    .reduce((acc, [, val]) => acc + val, 0);

  const categoryBreakdown = (
    Object.keys(categoryTotals).filter((c) => c !== 'payment' && c !== 'deposit') as TransactionCategory[]
  ).map((cat) => {
    const amount = categoryTotals[cat];
    const percentage = totalItemSpend > 0 ? Math.round((amount / totalItemSpend) * 100) : 0;
    return {
      category: cat,
      label: CATEGORY_META[cat].label,
      amount,
      percentage,
      color: CATEGORY_META[cat].color,
    };
  }).sort((a, b) => b.amount - a.amount);

  return {
    totalActiveDebt,
    totalCollected,
    totalDeposit,
    totalRemainingDeposit,
    totalGrossDebt,
    totalDebtors: debtors.length,
    debtorWithDebtCount,
    debtorWithDepositCount,
    settledDebtorCount,
    topDebtors: debtorBalances.slice(0, 5),
    categoryBreakdown,
    recentTransactionsCount,
  };
}

/* ===== Agregasi periode mingguan ===== */

export interface PeriodAnalytics {
  totalCharge: number;
  totalPayment: number;
  totalDeposit: number;
  transactionCount: number;
  activeDebtorCount: number;
  perDebtor: ClosedWeekDebtorRow[];
}

/**
 * Menjumlahkan aktivitas transaksi pada rentang tanggal [weekStart..weekEnd]
 * (inklusif, pembanding string YYYY-MM-DD). perDebtor hanya debitur yang
 * punya >= 1 transaksi pada rentang, diurutkan berdasarkan kasbon menurun.
 */
export function calculatePeriodAnalytics(
  debtors: Debtor[],
  weekStart: string,
  weekEnd: string
): PeriodAnalytics {
  let totalCharge = 0;
  let totalPayment = 0;
  let totalDeposit = 0;
  let transactionCount = 0;

  const rows = new Map<string, ClosedWeekDebtorRow>();

  for (const debtor of debtors) {
    let charge = 0;
    let payment = 0;
    let deposit = 0;
    let debtorTxCount = 0;

    for (const tx of debtor.transactions) {
      if (!tx.date || tx.date < weekStart || tx.date > weekEnd) continue;
      transactionCount++;
      debtorTxCount++;
      if (tx.type === 'payment') {
        totalPayment += tx.amount;
        payment += tx.amount;
      } else if (tx.type === 'deposit') {
        totalDeposit += tx.amount;
        deposit += tx.amount;
      } else {
        totalCharge += tx.amount;
        charge += tx.amount;
      }
    }

    if (debtorTxCount > 0) {
      rows.set(debtor.id, {
        debtorId: debtor.id,
        name: debtor.name,
        department: debtor.department,
        charge,
        payment,
        deposit,
      });
    }
  }

  const perDebtor = Array.from(rows.values()).sort((a, b) => b.charge - a.charge);

  return {
    totalCharge,
    totalPayment,
    totalDeposit,
    transactionCount,
    activeDebtorCount: perDebtor.length,
    perDebtor,
  };
}
