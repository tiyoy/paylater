'use client';

import React, { useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { PeriodSelection, getCurrentWeekStart, weekLabel } from '@/lib/weeks';

interface PeriodFilterProps {
  value: PeriodSelection;
  onChange: (period: PeriodSelection) => void;
  weeks: string[];
}

const chipBase =
  'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer';
const chipIdle =
  'border-slate-700 bg-slate-800/60 text-slate-300 hover:bg-slate-700 hover:text-white';
const chipActive = 'theme-accent-soft theme-accent-text theme-accent-outline';

/**
 * Pemilih periode mingguan (Senin–Minggu):
 * Minggu Ini / Minggu Lalu / Semua / Minggu Tertentu.
 */
export const PeriodFilter: React.FC<PeriodFilterProps> = ({ value, onChange, weeks }) => {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const customWeek = typeof value === 'object' && 'custom' in value ? value.custom : null;
  const isAll = value === 'all';
  const isCurrent = value === 'current';
  const isPrevious = value === 'previous';
  const currentWeekStart = getCurrentWeekStart();

  const selectCustom = (weekStart: string) => {
    onChange({ custom: weekStart });
    setIsPanelOpen(false);
  };

  const baseIndex = (() => {
    if (customWeek) {
      const exact = weeks.indexOf(customWeek);
      if (exact !== -1) return exact;
    }
    const fallbackIndex = weeks.indexOf(currentWeekStart);
    if (fallbackIndex !== -1) return fallbackIndex;
    return weeks.length > 0 ? 0 : -1;
  })();
  const canGoEarlier = baseIndex === -1 || baseIndex < weeks.length - 1;
  const canGoLater = baseIndex === -1 || baseIndex > 0;

  const move = (direction: 'earlier' | 'later') => {
    if (weeks.length === 0) return;
    const index = baseIndex === -1 ? 0 : baseIndex;
    const nextIndex =
      direction === 'earlier'
        ? Math.min(weeks.length - 1, index + 1)
        : Math.max(0, index - 1);
    selectCustom(weeks[nextIndex]);
  };

  return (
    <div className="mb-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
          <CalendarDays className="w-3.5 h-3.5 text-emerald-400" />
          Periode
        </span>

        <button
          type="button"
          onClick={() => onChange('current')}
          className={`${chipBase} ${isCurrent ? chipActive : chipIdle}`}
        >
          Minggu Ini
        </button>

        <button
          type="button"
          onClick={() => onChange('previous')}
          className={`${chipBase} ${isPrevious ? chipActive : chipIdle}`}
        >
          Minggu Lalu
        </button>

        <button
          type="button"
          onClick={() => onChange('all')}
          className={`${chipBase} ${isAll ? chipActive : chipIdle}`}
        >
          Semua
        </button>

        <button
          type="button"
          onClick={() => setIsPanelOpen((open) => !open)}
          className={`${chipBase} ${customWeek ? chipActive : chipIdle}`}
          aria-expanded={isPanelOpen}
        >
          {customWeek ? weekLabel(customWeek) : 'Minggu Tertentu'}
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${isPanelOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {isPanelOpen && (
        <div className="mt-3 border-t border-slate-800 pt-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Pilih minggu
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => move('earlier')}
                disabled={!canGoEarlier}
                className="rounded-lg border border-slate-700 bg-slate-800/60 p-1.5 text-slate-300 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                title="Minggu sebelumnya"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => move('later')}
                disabled={!canGoLater}
                className="rounded-lg border border-slate-700 bg-slate-800/60 p-1.5 text-slate-300 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                title="Minggu berikutnya"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {weeks.length === 0 ? (
            <p className="text-xs text-slate-500 italic">Belum ada data minggu.</p>
          ) : (
            <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto scrollbar-thin sm:grid-cols-2">
              {weeks.map((weekStart) => {
                const isSelected = customWeek === weekStart;
                const isRunning = weekStart === currentWeekStart;
                return (
                  <button
                    key={weekStart}
                    type="button"
                    onClick={() => selectCustom(weekStart)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                      isSelected
                        ? 'theme-accent-soft theme-accent-text theme-accent-outline'
                        : 'border-slate-800 bg-slate-950/40 text-slate-300 hover:bg-slate-800/70'
                    }`}
                  >
                    <CalendarDays className="w-3.5 h-3.5 flex-shrink-0 opacity-70" />
                    <span className="truncate">{weekLabel(weekStart)}</span>
                    {isRunning && (
                      <span className="ml-auto flex-shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                        Berjalan
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
