'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Header } from '@/components/Header';
import { SummaryCards } from '@/components/SummaryCards';
import { AdvancedSearchFilter } from '@/components/AdvancedSearchFilter';
import { PeriodFilter } from '@/components/PeriodFilter';
import { DebtorCardView } from '@/components/DebtorCardView';
import { DebtorTableView } from '@/components/DebtorTableView';
import { DebtorKanbanView } from '@/components/DebtorKanbanView';
import { QuickPosView } from '@/components/QuickPosView';
import { DebtorInputModal } from '@/components/DebtorInputModal';
import { QuickAddTransactionModal } from '@/components/QuickAddTransactionModal';
import { DebtorDetailModal } from '@/components/DebtorDetailModal';
import { AnalyticsDashboard } from '@/components/AnalyticsDashboard';
import { CsvImportExportModal } from '@/components/CsvImportExportModal';
import { EncryptionModal } from '@/components/EncryptionModal';
import { CloudSyncModal } from '@/components/CloudSyncModal';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import { DebtorQrModal } from '@/components/DebtorQrModal';
import { FloatingBottomNav, NavTab } from '@/components/FloatingBottomNav';
import { QuickActionModal } from '@/components/QuickActionModal';
import { RankingModal } from '@/components/RankingModal';
import { SettingsModal } from '@/components/SettingsModal';

import { Debtor, Transaction, LayoutMode, FilterStatus, SortOption, SyncState, TransactionCategory, AppSettings, ThemeMode, ClosedWeekRecord, AppDataPayload } from '@/lib/types';
import {
  loadInitialData,
  saveAppData,
  syncWithCloud,
  restoreFromCloud,
  enableE2EE,
  disableE2EE,
  unlockVault,
  resetToSeedData,
  loadAppSettings,
  saveAppSettings,
  applyAppSettingsToDOM,
  initSystemThemeWatcher,
  clearAllData,
  verifyE2EEPassphrase,
  DEFAULT_APP_SETTINGS,
} from '@/lib/storage';
import { subscribeToAuthChanges } from '@/lib/firebase';
import { INITIAL_DEBTORS_DATA } from '@/lib/seedData';
import { calculateDebtorBalance, calculateGlobalAnalytics, calculatePeriodAnalytics } from '@/lib/calculations';
import { canCloseWeek, isDateInClosedWeek, weekLabel, getWeekRange, getCurrentWeekStart, getPreviousWeekStart, listExistingWeeks, localToday, PeriodSelection } from '@/lib/weeks';
import { parseWeeklySnapshot, mergeWeeklySnapshot } from '@/lib/snapshot';
import { parseExpression } from '@/lib/parser';
import { fireConfetti } from '@/lib/confetti';
import { Zap, Plus, Sparkles, BookOpen, ShieldCheck, ArrowRight } from 'lucide-react';

export default function HomePage() {
  const [debtors, setDebtors] = useState<Debtor[]>(INITIAL_DEBTORS_DATA);
  const [closedWeeks, setClosedWeeks] = useState<ClosedWeekRecord[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('cards');
  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);

  // Bottom Navigation state
  const [activeNavTab, setActiveNavTab] = useState<NavTab>('home');
  const [isQuickActionCenterOpen, setIsQuickActionCenterOpen] = useState(false);
  const [isRankingModalOpen, setIsRankingModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [sortOption, setSortOption] = useState<SortOption>('debt-desc');
  const [minAmount, setMinAmount] = useState<number | null>(null);
  const [period, setPeriod] = useState<PeriodSelection>('all');

  // Sync & E2EE State
  const [syncState, setSyncState] = useState<SyncState>('synced');
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [isE2EE, setIsE2EE] = useState(false);
  const [isLocked, setIsLocked] = useState(false);

  // Modals
  const [isAddDebtorOpen, setIsAddDebtorOpen] = useState(false);
  const [debtorToEdit, setDebtorToEdit] = useState<Debtor | null>(null);
  const [isQuickTxOpen, setIsQuickTxOpen] = useState(false);
  const [quickTxDebtorId, setQuickTxDebtorId] = useState<string | undefined>();
  const [quickTxDefaultType, setQuickTxDefaultType] = useState<'charge' | 'payment' | 'deposit'>('charge');
  const [transactionToEdit, setTransactionToEdit] = useState<Transaction | null>(null);
  const [selectedDebtorForDetail, setSelectedDebtorForDetail] = useState<Debtor | null>(null);
  const [selectedDebtorForQr, setSelectedDebtorForQr] = useState<Debtor | null>(null);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [isE2EEModalOpen, setIsE2EEModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);

  // Debounced auto-save & cloud sync timer
  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize data on client mount
  useEffect(() => {
    async function init() {
      try {
        const data = await loadInitialData();
        setDebtors(data.debtors);
        setClosedWeeks(data.closedWeeks);
        setIsE2EE(data.isE2EE);
        setIsLocked(data.isLocked);

        // Load preferred layout from localStorage
        const savedLayout = localStorage.getItem('PAYLATER_LAYOUT');
        if (savedLayout && ['cards', 'table', 'kanban', 'quick-pos'].includes(savedLayout)) {
          setLayoutMode(savedLayout as LayoutMode);
        }

        // Load app settings
        const settings = loadAppSettings();
        setAppSettings(settings);
        applyAppSettingsToDOM(settings);

        // If URL contains debtorId (e.g. from scanning a QR code), auto-open that debtor's details
        if (typeof window !== 'undefined') {
          const urlParams = new URLSearchParams(window.location.search);
          const debtorIdParam = urlParams.get('debtorId');
          if (debtorIdParam) {
            const matched = data.debtors.find((d) => d.id === debtorIdParam);
            if (matched) {
              setSelectedDebtorForDetail(matched);
            }
          }
        }

        // Trigger initial cloud sync check if online and autoSync is enabled
        if (typeof navigator !== 'undefined' && navigator.onLine && settings.autoSyncEnabled) {
          syncWithCloud(data.debtors, data.closedWeeks, (status, time) => {
            setSyncState(status);
            if (time) setLastSyncTime(time);
          });
        }
      } catch (err) {
        console.warn('Initialization notice:', err);
      } finally {
        setIsLoaded(true);
      }
    }
    init();
  }, []);

  // System Theme Watcher, Online/Offline Event Listener & Firebase Auth Listener
  useEffect(() => {
    // 1. Theme watcher: dynamically updates when OS toggles dark/light mode
    const cleanupWatcher = initSystemThemeWatcher(() => {
      setAppSettings((prev) => ({ ...prev }));
    });

    // 2. Auto sync when device reconnects to internet
    const handleOnline = () => {
      if (appSettings.autoSyncEnabled) {
        syncWithCloud(debtors, closedWeeks, (status, time) => {
          setSyncState(status);
          if (time) setLastSyncTime(time);
        });
      }
    };

    const handleOffline = () => {
      setSyncState('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // 3. Firebase Auth state listener
    const unsubAuth = subscribeToAuthChanges((user) => {
      setAppSettings((prev) => {
        const updated = { ...prev, googleUser: user };
        saveAppSettings(updated);
        return updated;
      });
    });

    return () => {
      cleanupWatcher();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubAuth();
    };
  }, [debtors, closedWeeks, appSettings.autoSyncEnabled]);

  // Quick theme cycling (System -> Light -> Dark -> System)
  const handleCycleThemeMode = () => {
    const current = appSettings.themeMode || 'system';
    const next: ThemeMode =
      current === 'system' ? 'light' : current === 'light' ? 'dark' : 'system';
    const updated: AppSettings = { ...appSettings, themeMode: next };
    setAppSettings(updated);
    saveAppSettings(updated);
  };

  // Restore full payload (debtors + closed weeks) from Firebase Firestore
  const handleRestoreFromCloud = async () => {
    const payload = await restoreFromCloud();
    if (payload && payload.debtors.length > 0) {
      persistChanges(payload.debtors, payload.closedWeeks);
    }
  };

  // Update localStorage and trigger cloud sync on changes
  const persistChanges = (
    newDebtors: Debtor[],
    nextClosedWeeks: ClosedWeekRecord[] = closedWeeks
  ) => {
    setDebtors(newDebtors);
    setClosedWeeks(nextClosedWeeks);
    saveAppData(newDebtors, nextClosedWeeks);

    // Debounce cloud sync
    if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    setSyncState('syncing');

    syncTimeoutRef.current = setTimeout(() => {
      syncWithCloud(newDebtors, nextClosedWeeks, (status, time) => {
        setSyncState(status);
        if (time) setLastSyncTime(time);
      });
    }, 1500);

    // Keep selected debtor in sync if detail modal is open
    if (selectedDebtorForDetail) {
      const updated = newDebtors.find((d) => d.id === selectedDebtorForDetail.id);
      if (updated) setSelectedDebtorForDetail(updated);
    }
  };

  /**
   * Guard defensif: tanggal transaksi berada di minggu yang sudah ditutup?
   * Minggu tertutup bersifat beku — koreksi harus lewat "Buka Kembali".
   */
  const assertDateOpen = (date: string): boolean => {
    const record = isDateInClosedWeek(date, closedWeeks);
    if (record) {
      window.alert(
        `Minggu ${weekLabel(record.weekStart)} sudah ditutup. Buka Kembali buku mingguan bila perlu mengoreksi.`
      );
      return false;
    }
    return true;
  };

  const handleLayoutChange = (mode: LayoutMode) => {
    setLayoutMode(mode);
    localStorage.setItem('PAYLATER_LAYOUT', mode);
  };

  // Debtor Operations
  const handleSaveDebtor = (debtorData: Partial<Debtor>, initialExpression?: string) => {
    if (debtorToEdit) {
      // Edit existing
      const updated = debtors.map((d) =>
        d.id === debtorToEdit.id
          ? {
              ...d,
              ...debtorData,
              updatedAt: new Date().toISOString(),
            }
          : d
      );
      persistChanges(updated);
      setDebtorToEdit(null);
    } else {
      // Create new debtor
      const newId = `deb-${Date.now()}`;
      const now = new Date().toISOString();
      const initialDate = localToday();
      const initialTransactions = [];

      if (initialExpression && initialExpression.trim()) {
        const parsed = parseExpression(initialExpression);
        for (const item of parsed.items) {
          initialTransactions.push({
            id: `tx-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            date: initialDate,
            description: item.name,
            expression: initialExpression,
            amount: item.subtotal,
            type: item.type,
            category: item.category,
          });
        }
      }

      // Transaksi kasbon awal juga tidak boleh masuk minggu yang sudah ditutup.
      if (initialTransactions.length > 0 && !assertDateOpen(initialDate)) return;

      const newDebtor: Debtor = {
        id: newId,
        name: debtorData.name || 'Tanpa Nama',
        department: debtorData.department,
        phone: debtorData.phone,
        notes: debtorData.notes,
        transactions: initialTransactions,
        status: initialTransactions.length > 0 ? 'unpaid' : 'paid',
        createdAt: now,
        updatedAt: now,
      };

      const updated = [newDebtor, ...debtors];
      persistChanges(updated);
    }
  };

  const handleDeleteDebtor = (debtorId: string) => {
    const target = debtors.find((d) => d.id === debtorId);
    const closedTx = target?.transactions.find((tx) => isDateInClosedWeek(tx.date, closedWeeks));
    if (closedTx && !assertDateOpen(closedTx.date)) return;

    const updated = debtors.filter((d) => d.id !== debtorId);
    persistChanges(updated);
    if (selectedDebtorForDetail?.id === debtorId) {
      setSelectedDebtorForDetail(null);
    }
  };

  // Transaction Operations
  const handleSaveTransaction = (
    debtorId: string,
    txData: {
      description: string;
      expression?: string;
      amount: number;
      type: 'charge' | 'payment' | 'deposit';
      category: TransactionCategory;
      dayLabel?: string;
      date?: string;
    }
  ) => {
    const txDate = txData.date || localToday();
    if (!assertDateOpen(txDate)) return;

    const updated = debtors.map((deb) => {
      if (deb.id !== debtorId) return deb;

      const newTx = {
        id: `tx-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        date: txDate,
        dayLabel: txData.dayLabel,
        description: txData.description,
        expression: txData.expression,
        amount: txData.amount,
        type: txData.type,
        category: txData.category,
      };

      const newTransactions = [...deb.transactions, newTx];
      const tempDebtor = { ...deb, transactions: newTransactions };
      const bal = calculateDebtorBalance(tempDebtor);

      return {
        ...deb,
        transactions: newTransactions,
        status: bal.status,
        updatedAt: new Date().toISOString(),
      };
    });

    persistChanges(updated);

    if (txData.type === 'payment' || txData.type === 'deposit') {
      const targetDebtor = updated.find((d) => d.id === debtorId);
      if (targetDebtor && calculateDebtorBalance(targetDebtor).netDebt === 0) {
        fireConfetti();
      }
    }
  };

  const handleEditTransaction = (
    debtorId: string,
    transactionId: string,
    txData: {
      description: string;
      expression?: string;
      amount: number;
      type: 'charge' | 'payment' | 'deposit';
      category: TransactionCategory;
      dayLabel?: string;
      date?: string;
    }
  ) => {
    let existingDate: string | null = null;
    for (const deb of debtors) {
      const tx = deb.transactions.find((t) => t.id === transactionId);
      if (tx) {
        existingDate = tx.date;
        break;
      }
    }
    const nextDate = txData.date || existingDate || localToday();
    if (existingDate && !assertDateOpen(existingDate)) return;
    if (!assertDateOpen(nextDate)) return;

    const updated = debtors.map((deb) => {
      const hasTx = deb.transactions.some((t) => t.id === transactionId);

      if (deb.id === debtorId && hasTx) {
        const newTransactions = deb.transactions.map((t) =>
          t.id === transactionId
            ? {
                ...t,
                date: txData.date || t.date,
                dayLabel: txData.dayLabel,
                description: txData.description,
                expression: txData.expression,
                amount: txData.amount,
                type: txData.type,
                category: txData.category,
              }
            : t
        );
        const tempDebtor = { ...deb, transactions: newTransactions };
        const bal = calculateDebtorBalance(tempDebtor);
        return {
          ...deb,
          transactions: newTransactions,
          status: bal.status,
          updatedAt: new Date().toISOString(),
        };
      }

      if (deb.id !== debtorId && hasTx) {
        const newTransactions = deb.transactions.filter((t) => t.id !== transactionId);
        const tempDebtor = { ...deb, transactions: newTransactions };
        const bal = calculateDebtorBalance(tempDebtor);
        return {
          ...deb,
          transactions: newTransactions,
          status: bal.status,
          updatedAt: new Date().toISOString(),
        };
      }

      if (deb.id === debtorId && !hasTx) {
        const movedTx: Transaction = {
          id: transactionId,
          date: txData.date || localToday(),
          dayLabel: txData.dayLabel,
          description: txData.description,
          expression: txData.expression,
          amount: txData.amount,
          type: txData.type,
          category: txData.category,
        };
        const newTransactions = [...deb.transactions, movedTx];
        const tempDebtor = { ...deb, transactions: newTransactions };
        const bal = calculateDebtorBalance(tempDebtor);
        return {
          ...deb,
          transactions: newTransactions,
          status: bal.status,
          updatedAt: new Date().toISOString(),
        };
      }

      return deb;
    });

    persistChanges(updated);
    setTransactionToEdit(null);
  };

  const handleDeleteTransaction = (debtorId: string, transactionId: string) => {
    const target = debtors.find((d) => d.id === debtorId);
    const targetTx = target?.transactions.find((t) => t.id === transactionId);
    if (targetTx && !assertDateOpen(targetTx.date)) return;

    const updated = debtors.map((deb) => {
      if (deb.id !== debtorId) return deb;
      const newTransactions = deb.transactions.filter((t) => t.id !== transactionId);
      const temp = { ...deb, transactions: newTransactions };
      const bal = calculateDebtorBalance(temp);
      return {
        ...deb,
        transactions: newTransactions,
        status: bal.status,
        updatedAt: new Date().toISOString(),
      };
    });
    persistChanges(updated);
  };

  const handleSettleFull = (debtor: Debtor) => {
    const bal = calculateDebtorBalance(debtor);
    if (bal.netDebt <= 0) return;

    handleSaveTransaction(debtor.id, {
      description: 'Pelunasan Kasbon (Lunas Penuh)',
      expression: `Lunas = ${bal.netDebt / 1000}rb`,
      amount: bal.netDebt,
      type: 'payment',
      category: 'payment',
      date: localToday(),
    });

    fireConfetti();
  };

  // ===== Buku Mingguan =====

  const handleCloseWeek = (weekStart: string) => {
    const check = canCloseWeek(weekStart, localToday());
    if (!check.ok) {
      window.alert(check.reason);
      return;
    }
    if (closedWeeks.some((record) => record.weekStart === weekStart)) return;

    const { weekEnd } = getWeekRange(weekStart);
    const analytics = calculatePeriodAnalytics(debtors, weekStart, weekEnd);
    const record: ClosedWeekRecord = {
      weekStart,
      weekEnd,
      closedAt: new Date().toISOString(),
      totals: {
        totalCharge: analytics.totalCharge,
        totalPayment: analytics.totalPayment,
        totalDeposit: analytics.totalDeposit,
        transactionCount: analytics.transactionCount,
        activeDebtorCount: analytics.activeDebtorCount,
      },
      perDebtor: analytics.perDebtor,
    };
    persistChanges(debtors, [...closedWeeks, record]);
  };

  const handleReopenWeek = (weekStart: string) => {
    persistChanges(
      debtors,
      closedWeeks.filter((record) => record.weekStart !== weekStart)
    );
  };

  const handleImportWeeklySnapshot = (rawText: string): { ok: boolean; message: string } => {
    const parsed = parseWeeklySnapshot(rawText);
    if (!parsed.ok) {
      return { ok: false, message: parsed.error };
    }
    const merged = mergeWeeklySnapshot(parsed.snapshot, debtors, closedWeeks);
    if (!merged.ok) {
      return { ok: false, message: merged.error };
    }
    persistChanges(merged.result.debtors);
    const { addedTransactions, skippedTransactions, refusedTransactions } = merged.result;
    return {
      ok: true,
      message: `${addedTransactions} transaksi ditambahkan, ${skippedTransactions} dilewati, ${refusedTransactions} ditolak.`,
    };
  };

  // Reset to original note data
  const handleResetSeedData = () => {
    const payload = resetToSeedData();
    persistChanges(payload.debtors, payload.closedWeeks);
    setIsE2EE(false);
    setIsLocked(false);
  };

  const handleSaveSettings = (newSettings: AppSettings) => {
    setAppSettings(newSettings);
    saveAppSettings(newSettings);
  };

  const handleClearAllData = () => {
    const payload = clearAllData();
    persistChanges(payload.debtors, payload.closedWeeks);
    setIsE2EE(false);
    setIsLocked(false);
  };


  // CSV Import
  const handleImportComplete = (
    importedDebtors: Debtor[],
    mode: 'merge' | 'overwrite'
  ): boolean => {
    // Overwrite menghapus seluruh riwayat transaksi, termasuk milik minggu tertutup.
    if (mode === 'overwrite' && closedWeeks.length > 0) {
      window.alert(
        'Ada minggu yang sudah ditutup. Buka Kembali buku mingguan terlebih dahulu sebelum mengganti seluruh data.'
      );
      return false;
    }

    // Impor CSV membuat transaksi bertanggal hari ini; tolak bila hari ini termasuk minggu tertutup.
    const closedTx = importedDebtors
      .flatMap((debtor) => debtor.transactions)
      .find((tx) => isDateInClosedWeek(tx.date, closedWeeks));
    if (closedTx && !assertDateOpen(closedTx.date)) return false;

    if (mode === 'overwrite') {
      persistChanges(importedDebtors);
    } else {
      // Merge: match by name
      const map = new Map<string, Debtor>();
      for (const d of debtors) map.set(d.name.toLowerCase(), d);
      for (const imp of importedDebtors) {
        const key = imp.name.toLowerCase();
        if (map.has(key)) {
          const existing = map.get(key)!;
          map.set(key, {
            ...existing,
            phone: imp.phone || existing.phone,
            department: imp.department || existing.department,
            notes: imp.notes || existing.notes,
            transactions: [...existing.transactions, ...imp.transactions],
            updatedAt: new Date().toISOString(),
          });
        } else {
          map.set(key, imp);
        }
      }
      persistChanges(Array.from(map.values()));
    }
    return true;
  };

  // ===== Filter periode mingguan =====

  const existingWeeks = useMemo(
    () => listExistingWeeks(debtors, closedWeeks),
    [debtors, closedWeeks]
  );

  const periodRange = useMemo(() => {
    if (period === 'all') return null;
    if (period === 'current') return getWeekRange(getCurrentWeekStart());
    if (period === 'previous') return getWeekRange(getPreviousWeekStart());
    return getWeekRange(period.custom);
  }, [period]);

  const periodAnalytics = useMemo(() => {
    if (!periodRange) return null;
    return calculatePeriodAnalytics(debtors, periodRange.weekStart, periodRange.weekEnd);
  }, [debtors, periodRange]);

  const periodStatsByDebtor = useMemo(() => {
    const map = new Map<string, { charge: number; payment: number; label: string }>();
    if (periodRange && periodAnalytics) {
      for (const row of periodAnalytics.perDebtor) {
        map.set(row.debtorId, {
          charge: row.charge,
          payment: row.payment,
          label: periodRange.label,
        });
      }
    }
    return map;
  }, [periodAnalytics, periodRange]);

  // Filter & Search Logic
  const filteredDebtors = useMemo(() => {
    return debtors
      .filter((deb) => {
        const bal = calculateDebtorBalance(deb);

        // Periode Filter
        if (periodRange) {
          const hasTxInRange = deb.transactions.some(
            (tx) => tx.date >= periodRange.weekStart && tx.date <= periodRange.weekEnd
          );
          if (period === 'current') {
            if (!hasTxInRange && bal.netDebt <= 0) return false;
          } else if (!hasTxInRange) {
            return false;
          }
        }

        // Status Filter
        if (statusFilter !== 'all' && bal.status !== statusFilter) {
          return false;
        }

        // Min Amount Filter
        if (minAmount !== null && bal.netDebt < minAmount) {
          return false;
        }

        // Search Query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = deb.name.toLowerCase().includes(q);
          const matchDept = deb.department?.toLowerCase().includes(q);
          const matchNotes = deb.notes?.toLowerCase().includes(q);
          const matchTransactions = deb.transactions.some(
            (t) =>
              t.description.toLowerCase().includes(q) ||
              t.expression?.toLowerCase().includes(q) ||
              t.dayLabel?.toLowerCase().includes(q)
          );
          if (!matchName && !matchDept && !matchNotes && !matchTransactions) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        const balA = calculateDebtorBalance(a);
        const balB = calculateDebtorBalance(b);

        if (sortOption === 'debt-desc') return balB.netDebt - balA.netDebt;
        if (sortOption === 'debt-asc') return balA.netDebt - balB.netDebt;
        if (sortOption === 'name-asc') return a.name.localeCompare(b.name, 'id');
        if (sortOption === 'name-desc') return b.name.localeCompare(a.name, 'id');
        if (sortOption === 'updated-desc') {
          return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
        }
        return 0;
      });
  }, [debtors, searchQuery, statusFilter, sortOption, minAmount, period, periodRange]);

  // Counts for tabs
  const counts = useMemo(() => {
    let unpaid = 0;
    let partial = 0;
    let paid = 0;
    let deposit = 0;
    for (const d of debtors) {
      const b = calculateDebtorBalance(d);
      if (b.status === 'unpaid') unpaid++;
      else if (b.status === 'partial') partial++;
      else if (b.status === 'deposit') deposit++;
      else paid++;
    }
    return { all: debtors.length, unpaid, partial, paid, deposit };
  }, [debtors]);

  const globalAnalytics = useMemo(() => calculateGlobalAnalytics(debtors), [debtors]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Header */}
      <Header
        storeName={appSettings.storeName}
        ownerName={appSettings.ownerName}
        layoutMode={layoutMode}
        onLayoutChange={handleLayoutChange}
        syncState={syncState}
        onOpenSyncModal={() => setIsSyncModalOpen(true)}
        themeMode={appSettings.themeMode || 'system'}
        onToggleThemeMode={handleCycleThemeMode}
        googleUser={appSettings.googleUser}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
      />

      {/* Main Content Area */}
      <main className="mx-auto max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-28 sm:pb-32 w-full">
        {/* Hero Section */}
        <div className="relative mb-8 overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900/90 to-emerald-950/40 p-6 sm:p-8 shadow-2xl">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-400 mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Offline-First PWA • Enkripsi E2EE • Kalkulator Notasi Cepat</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white">
              Buku Kasbon & PayLater Kantin/Kantor
            </h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Solusi cerdas pengganti catatan buku fisik & notepad HP. Catat kasbon instan dengan
              kalkulator notasi (misal: <code className="font-mono text-emerald-400 bg-slate-950/80 px-1 py-0.5 rounded">Gorengan=20rb + Dunhill=44rb</code>),
              ekspor CSV otomatis, dan bagikan tagihan rapi ke WhatsApp rekan Anda.
            </p>

            <div className="mt-5 flex items-center gap-3 flex-wrap">
              <button
                onClick={() => {
                  setQuickTxDebtorId(debtors[0]?.id);
                  setQuickTxDefaultType('charge');
                  setIsQuickTxOpen(true);
                }}
                className="theme-accent-fill flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition cursor-pointer active:scale-95"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>+ Catat Kasbon / Hutang Baru</span>
              </button>

              <button
                onClick={() => handleLayoutChange('quick-pos')}
                className="flex items-center gap-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 px-4 py-2.5 text-xs font-bold transition cursor-pointer"
              >
                <Zap className="w-4 h-4 text-amber-400" />
                <span>Buka Mode Kasir Seluler (POS)</span>
              </button>

              <button
                onClick={() => setIsAnalyticsOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 px-3.5 py-2.5 text-xs font-semibold transition cursor-pointer"
              >
                <span>Lihat Analisis Piutang</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Week Period Filter */}
        <PeriodFilter value={period} onChange={setPeriod} weeks={existingWeeks} />

        {/* Top Summary Metrics */}
        <SummaryCards
          analytics={globalAnalytics}
          periodAnalytics={periodAnalytics}
          periodLabel={periodRange?.label ?? null}
        />

        {/* Search, Filter, and Sorting Controls */}
        <AdvancedSearchFilter
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          sortOption={sortOption}
          onSortChange={setSortOption}
          counts={counts}
          minAmount={minAmount}
          onMinAmountChange={setMinAmount}
        />

        {/* Dynamic Layout Views */}
        {layoutMode === 'cards' && (
          <DebtorCardView
            debtors={filteredDebtors}
            onSelectDebtor={(d) => setSelectedDebtorForDetail(d)}
            onAddTransaction={(d, type) => {
              setQuickTxDebtorId(d.id);
              setQuickTxDefaultType(type || 'charge');
              setIsQuickTxOpen(true);
            }}
            onPayTransaction={(d) => {
              setQuickTxDebtorId(d.id);
              setQuickTxDefaultType('payment');
              setIsQuickTxOpen(true);
            }}
            onSettleFull={handleSettleFull}
            onDeleteDebtor={handleDeleteDebtor}
            onShowQr={(d) => setSelectedDebtorForQr(d)}
            periodStatsByDebtor={periodStatsByDebtor}
          />
        )}

        {layoutMode === 'table' && (
          <DebtorTableView
            debtors={filteredDebtors}
            onSelectDebtor={(d) => setSelectedDebtorForDetail(d)}
            onAddTransaction={(d, type) => {
              setQuickTxDebtorId(d.id);
              setQuickTxDefaultType(type || 'charge');
              setIsQuickTxOpen(true);
            }}
            onPayTransaction={(d) => {
              setQuickTxDebtorId(d.id);
              setQuickTxDefaultType('payment');
              setIsQuickTxOpen(true);
            }}
            onDeleteDebtor={handleDeleteDebtor}
            onShowQr={(d) => setSelectedDebtorForQr(d)}
            requirePassword={isE2EE}
            onVerifyE2EE={verifyE2EEPassphrase}
          />
        )}

        {layoutMode === 'kanban' && (
          <DebtorKanbanView
            debtors={filteredDebtors}
            onSelectDebtor={(d) => setSelectedDebtorForDetail(d)}
            onAddTransaction={(d, type) => {
              setQuickTxDebtorId(d.id);
              setQuickTxDefaultType(type || 'charge');
              setIsQuickTxOpen(true);
            }}
            onPayTransaction={(d) => {
              setQuickTxDebtorId(d.id);
              setQuickTxDefaultType('payment');
              setIsQuickTxOpen(true);
            }}
            onShowQr={(d) => setSelectedDebtorForQr(d)}
          />
        )}

        {layoutMode === 'quick-pos' && (
          <QuickPosView
            debtors={debtors}
            onAddQuickTransaction={(debtorId, desc, amount, cat, exp) => {
              handleSaveTransaction(debtorId, {
                description: desc,
                amount,
                category: cat,
                expression: exp,
                type: 'charge',
                date: localToday(),
              });
            }}
          />
        )}
      </main>

      {/* Footer info */}
      <footer className="mt-auto border-t border-slate-900 bg-slate-950/80 py-6 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-300">PayLater Buku Kasbon</span>
            <span>•</span>
            <span>Offline-First Progressive Web App</span>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span>Local Storage Aktif</span>
            <span>•</span>
            <span>Web Crypto AES-256 E2EE</span>
            <span>•</span>
            <span>Ekspor CSV & JSON</span>
          </div>
        </div>
      </footer>

      {/* Offline Status Indicator */}
      <OfflineIndicator />

      {/* Modals */}
      <DebtorInputModal
        key={`${debtorToEdit?.id || 'new'}-${isAddDebtorOpen}`}
        isOpen={isAddDebtorOpen}
        onClose={() => {
          setIsAddDebtorOpen(false);
          setDebtorToEdit(null);
        }}
        onSave={handleSaveDebtor}
        debtorToEdit={debtorToEdit}
      />

      <QuickAddTransactionModal
        key={`${quickTxDebtorId || 'none'}-${quickTxDefaultType}-${transactionToEdit?.id || 'new'}-${isQuickTxOpen}`}
        isOpen={isQuickTxOpen}
        onClose={() => {
          setIsQuickTxOpen(false);
          setTransactionToEdit(null);
        }}
        debtors={debtors}
        defaultDebtorId={quickTxDebtorId}
        defaultType={quickTxDefaultType}
        transactionToEdit={transactionToEdit}
        onSaveTransaction={handleSaveTransaction}
        onEditTransaction={handleEditTransaction}
      />

      <DebtorDetailModal
        isOpen={!!selectedDebtorForDetail}
        onClose={() => setSelectedDebtorForDetail(null)}
        debtor={selectedDebtorForDetail}
        onAddTransaction={(d, type) => {
          setTransactionToEdit(null);
          setQuickTxDebtorId(d.id);
          setQuickTxDefaultType(type || 'charge');
          setIsQuickTxOpen(true);
        }}
        onPayTransaction={(d) => {
          setTransactionToEdit(null);
          setQuickTxDebtorId(d.id);
          setQuickTxDefaultType('payment');
          setIsQuickTxOpen(true);
        }}
        onEditTransaction={(d, tx) => {
          setTransactionToEdit(tx);
          setQuickTxDebtorId(d.id);
          setQuickTxDefaultType(tx.type);
          setIsQuickTxOpen(true);
        }}
        onDeleteTransaction={handleDeleteTransaction}
        onEditDebtor={(d) => {
          setDebtorToEdit(d);
          setIsAddDebtorOpen(true);
        }}
        onDeleteDebtor={handleDeleteDebtor}
        onSettleFull={handleSettleFull}
        requirePassword={isE2EE}
        onVerifyE2EE={verifyE2EEPassphrase}
      />

      <AnalyticsDashboard
        isOpen={isAnalyticsOpen}
        onClose={() => {
          setIsAnalyticsOpen(false);
          setActiveNavTab('home');
        }}
        debtors={debtors}
        closedWeeks={closedWeeks}
        onCloseWeek={handleCloseWeek}
        onReopenWeek={handleReopenWeek}
        onImportSnapshot={handleImportWeeklySnapshot}
      />

      <CsvImportExportModal
        isOpen={isCsvModalOpen}
        onClose={() => setIsCsvModalOpen(false)}
        debtors={debtors}
        closedWeeks={closedWeeks}
        onImportComplete={handleImportComplete}
      />

      <EncryptionModal
        isOpen={isE2EEModalOpen}
        onClose={() => setIsE2EEModalOpen(false)}
        isE2EE={isE2EE}
        isLocked={isLocked}
        onEnableE2EE={async (pass) => {
          const ok = await enableE2EE(pass, debtors, closedWeeks);
          if (ok) {
            setIsE2EE(true);
            setIsLocked(false);
          }
          return ok;
        }}
        onDisableE2EE={async () => {
          const ok = await disableE2EE(debtors, closedWeeks);
          if (ok) {
            setIsE2EE(false);
            setIsLocked(false);
          }
          return ok;
        }}
        onUnlockVault={async (pass) => {
          const res = await unlockVault(pass);
          if (res.success && res.debtors) {
            setDebtors(res.debtors);
            setClosedWeeks(res.closedWeeks ?? []);
            setIsLocked(false);
          }
          return res;
        }}
      />

      <CloudSyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        syncState={syncState}
        lastSyncTime={lastSyncTime}
        onTriggerSync={async () => {
          await syncWithCloud(debtors, closedWeeks, (status, time) => {
            setSyncState(status);
            if (time) setLastSyncTime(time);
          });
        }}
        onRestoreFromCloud={handleRestoreFromCloud}
        googleUser={appSettings.googleUser}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
      />

      <DebtorQrModal
        isOpen={!!selectedDebtorForQr}
        onClose={() => setSelectedDebtorForQr(null)}
        debtor={selectedDebtorForQr}
      />

      {/* Floating Bottom Navigation Bar */}
      <FloatingBottomNav
        activeTab={activeNavTab}
        onNavigateHome={() => {
          setActiveNavTab('home');
          setIsAnalyticsOpen(false);
          setIsRankingModalOpen(false);
          setIsSettingsModalOpen(false);
          if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        onOpenAnalytics={() => {
          setActiveNavTab('analytics');
          setIsAnalyticsOpen(true);
        }}
        onOpenQuickActions={() => {
          setIsQuickActionCenterOpen(true);
        }}
        onOpenRanking={() => {
          setActiveNavTab('ranking');
          setIsRankingModalOpen(true);
        }}
        onOpenSettings={() => {
          setActiveNavTab('settings');
          setIsSettingsModalOpen(true);
        }}
      />

      {/* Quick Action Center Modal */}
      <QuickActionModal
        isOpen={isQuickActionCenterOpen}
        onClose={() => setIsQuickActionCenterOpen(false)}
        onOpenAddDebtor={() => {
          setDebtorToEdit(null);
          setIsAddDebtorOpen(true);
        }}
        onQuickAddCharge={() => {
          setQuickTxDebtorId(debtors[0]?.id);
          setQuickTxDefaultType('charge');
          setIsQuickTxOpen(true);
        }}
        onQuickAddPayment={() => {
          setQuickTxDebtorId(debtors[0]?.id);
          setQuickTxDefaultType('payment');
          setIsQuickTxOpen(true);
        }}
        onQuickAddDeposit={() => {
          setQuickTxDebtorId(debtors[0]?.id);
          setQuickTxDefaultType('deposit');
          setIsQuickTxOpen(true);
        }}
        onOpenPos={() => {
          setLayoutMode('quick-pos');
          if (typeof window !== 'undefined') {
            window.scrollTo({ top: 380, behavior: 'smooth' });
          }
        }}
        onOpenCsv={() => setIsCsvModalOpen(true)}
        onOpenE2EE={() => setIsE2EEModalOpen(true)}
        onOpenSync={() => setIsSyncModalOpen(true)}
      />

      {/* Ranking Modal */}
      <RankingModal
        isOpen={isRankingModalOpen}
        onClose={() => {
          setIsRankingModalOpen(false);
          setActiveNavTab('home');
        }}
        debtors={debtors}
        onSelectDebtor={(d) => {
          setSelectedDebtorForDetail(d);
        }}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => {
          setIsSettingsModalOpen(false);
          setActiveNavTab('home');
        }}
        settings={appSettings}
        onSaveSettings={handleSaveSettings}
        debtors={debtors}
        closedWeeks={closedWeeks}
        onImportComplete={(imported) => {
          if (closedWeeks.length > 0) {
            window.alert(
              'Ada minggu yang sudah ditutup. Buka Kembali buku mingguan terlebih dahulu sebelum memulihkan backup lama.'
            );
            return;
          }
          persistChanges(imported);
        }}
        onRestorePayload={(payload) => {
          persistChanges(payload.debtors, payload.closedWeeks);
        }}
        onResetSeedData={handleResetSeedData}
        onClearAllData={handleClearAllData}
        onTriggerCloudSync={() => {
          syncWithCloud(debtors, closedWeeks, (status, time) => {
            setSyncState(status);
            if (time) setLastSyncTime(time);
          });
        }}
        syncState={syncState}
        requirePassword={isE2EE}
        onVerifyE2EE={verifyE2EEPassphrase}
      />
    </div>
  );
}
