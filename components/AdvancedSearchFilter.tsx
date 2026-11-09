'use client';

import React, { useState } from 'react';
import { Search, Filter, ArrowUpDown, X, SlidersHorizontal } from 'lucide-react';
import { FilterStatus, SortOption } from '@/lib/types';

interface AdvancedSearchFilterProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  statusFilter: FilterStatus;
  onStatusChange: (status: FilterStatus) => void;
  sortOption: SortOption;
  onSortChange: (sort: SortOption) => void;
  counts: { all: number; unpaid: number; partial: number; paid: number; deposit?: number };
  minAmount: number | null;
  onMinAmountChange: (amount: number | null) => void;
}

export const AdvancedSearchFilter: React.FC<AdvancedSearchFilterProps> = ({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  sortOption,
  onSortChange,
  counts,
  minAmount,
  onMinAmountChange,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const hasActiveFilters = searchQuery !== '' || statusFilter !== 'all' || minAmount !== null;

  return (
    <div className="mb-6 space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-3 sm:p-4 backdrop-blur-md">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Main Search Bar */}
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama debitur, barang (e.g. Dunhill, Gorengan, Teh), atau notasi..."
            className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 pl-10 pr-9 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Sort Dropdown & Advanced Toggle */}
        <div className="flex items-center gap-2">
          <div className="relative flex items-center">
            <ArrowUpDown className="absolute left-3 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <select
              value={sortOption}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              className="rounded-xl border border-slate-700/80 bg-slate-950/80 pl-8 pr-8 py-2.5 text-xs font-semibold text-slate-200 focus:border-emerald-500 focus:outline-none appearance-none cursor-pointer"
            >
              <option value="debt-desc">Kasbon Terbesar</option>
              <option value="debt-asc">Kasbon Terkecil</option>
              <option value="name-asc">Nama (A - Z)</option>
              <option value="name-desc">Nama (Z - A)</option>
              <option value="updated-desc">Terbaru Diperbarui</option>
            </select>
          </div>

          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
              showAdvanced || minAmount !== null
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400'
                : 'border-slate-700/80 bg-slate-950/80 text-slate-300 hover:bg-slate-800'
            }`}
            title="Filter Lanjutan"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Filter</span>
          </button>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-2 pt-1 border-t border-slate-800/80">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            onClick={() => onStatusChange('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Semua ({counts.all})
          </button>
          <button
            onClick={() => onStatusChange('unpaid')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              statusFilter === 'unpaid'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Belum Lunas ({counts.unpaid})
          </button>
          <button
            onClick={() => onStatusChange('partial')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              statusFilter === 'partial'
                ? 'bg-blue-500 text-slate-950 shadow-sm'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Cicil / Sebagian ({counts.partial})
          </button>
          <button
            onClick={() => onStatusChange('paid')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              statusFilter === 'paid'
                ? 'bg-emerald-600 text-slate-950 shadow-sm'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Lunas ({counts.paid})
          </button>
          {counts.deposit !== undefined && counts.deposit > 0 && (
            <button
              onClick={() => onStatusChange('deposit')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                statusFilter === 'deposit'
                  ? 'bg-teal-500 text-slate-950 shadow-sm'
                  : 'bg-slate-800/60 text-teal-300 hover:bg-slate-800'
              }`}
            >
              Deposit Saldo ({counts.deposit})
            </button>
          )}
        </div>

        {hasActiveFilters && (
          <button
            onClick={() => {
              onSearchChange('');
              onStatusChange('all');
              onMinAmountChange(null);
            }}
            className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 font-medium cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Reset Filter</span>
          </button>
        )}
      </div>

      {/* Collapsible Advanced Filters (e.g. Min Amount) */}
      {showAdvanced && (
        <div className="pt-3 border-t border-slate-800/80 flex items-center flex-wrap gap-4 text-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-medium">Batas Kasbon Minimal:</span>
            <div className="flex items-center gap-1.5">
              {[0, 50000, 100000, 200000].map((amt) => (
                <button
                  key={amt}
                  onClick={() => onMinAmountChange(minAmount === amt ? null : amt === 0 ? null : amt)}
                  className={`px-2.5 py-1 rounded-lg border font-mono font-medium transition cursor-pointer ${
                    (amt === 0 && minAmount === null) || minAmount === amt
                      ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400 font-bold'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  {amt === 0 ? 'Semua' : `> ${amt / 1000}rb`}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
