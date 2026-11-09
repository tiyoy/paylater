'use client';

import React from 'react';
import { Home, BarChart3, Plus, Trophy, Settings } from 'lucide-react';

export type NavTab = 'home' | 'analytics' | 'ranking' | 'settings';

interface FloatingBottomNavProps {
  activeTab: NavTab;
  onNavigateHome: () => void;
  onOpenAnalytics: () => void;
  onOpenQuickActions: () => void;
  onOpenRanking: () => void;
  onOpenSettings: () => void;
}

export const FloatingBottomNav: React.FC<FloatingBottomNavProps> = ({
  activeTab,
  onNavigateHome,
  onOpenAnalytics,
  onOpenQuickActions,
  onOpenRanking,
  onOpenSettings,
}) => {
  return (
    <nav
      aria-label="Navigasi Utama Melayang"
      className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-md"
    >
      <div className="relative flex items-center justify-between rounded-2xl sm:rounded-full bg-slate-900/90 backdrop-blur-xl border border-slate-700/80 px-2 sm:px-4 py-2 shadow-2xl shadow-black/80 ring-1 ring-white/10">
        {/* 1. Beranda */}
        <button
          onClick={onNavigateHome}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition cursor-pointer ${
            activeTab === 'home'
              ? 'text-emerald-400 font-bold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Beranda & Buku Kasbon"
        >
          <div
            className={`p-1 rounded-lg transition ${
              activeTab === 'home' ? 'bg-emerald-500/15' : 'bg-transparent'
            }`}
          >
            <Home className="w-5 h-5 stroke-[2.2]" />
          </div>
          <span className="text-[10px] sm:text-[11px] mt-0.5 tracking-tight font-medium">
            Beranda
          </span>
        </button>

        {/* 2. Analitik / Rekap */}
        <button
          onClick={onOpenAnalytics}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition cursor-pointer ${
            activeTab === 'analytics'
              ? 'text-emerald-400 font-bold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Analisis & Rekap Keuangan"
        >
          <div
            className={`p-1 rounded-lg transition ${
              activeTab === 'analytics' ? 'bg-emerald-500/15' : 'bg-transparent'
            }`}
          >
            <BarChart3 className="w-5 h-5 stroke-[2.2]" />
          </div>
          <span className="text-[10px] sm:text-[11px] mt-0.5 tracking-tight font-medium">
            Analitik
          </span>
        </button>

        {/* 3. Tombol '+' Tengah Melayang */}
        <div className="relative -mt-6 sm:-mt-7 flex flex-col items-center justify-center px-1">
          <button
            onClick={onOpenQuickActions}
            className="group relative flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 via-emerald-500 to-teal-400 p-0.5 text-slate-950 shadow-xl shadow-emerald-950/70 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer border-3 border-slate-950"
            title="Aksi Cepat & Tambah Baru"
            aria-label="Buka Aksi Cepat dan Tambah Debitur Baru"
          >
            <div className="flex h-full w-full items-center justify-center rounded-full bg-transparent group-hover:bg-white/10 transition">
              <Plus className="w-7 h-7 stroke-[3] text-slate-950 transition-transform group-hover:rotate-90 duration-200" />
            </div>
            {/* Pulsing indicator ring */}
            <span className="absolute -inset-0.5 rounded-full bg-emerald-400/30 blur-sm -z-10 group-hover:bg-emerald-400/50 transition" />
          </button>
          <span className="text-[10px] font-bold text-slate-300 mt-1 sm:mt-1.5 tracking-wider uppercase">
            Tambah
          </span>
        </div>

        {/* 4. Ranking */}
        <button
          onClick={onOpenRanking}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition cursor-pointer ${
            activeTab === 'ranking'
              ? 'text-amber-400 font-bold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Peringkat Kasbon, Pelunasan & Menu Laris"
        >
          <div
            className={`p-1 rounded-lg transition ${
              activeTab === 'ranking' ? 'bg-amber-500/15' : 'bg-transparent'
            }`}
          >
            <Trophy className="w-5 h-5 stroke-[2.2]" />
          </div>
          <span className="text-[10px] sm:text-[11px] mt-0.5 tracking-tight font-medium">
            Ranking
          </span>
        </button>

        {/* 5. Pengaturan */}
        <button
          onClick={onOpenSettings}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition cursor-pointer ${
            activeTab === 'settings'
              ? 'text-emerald-400 font-bold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Pengaturan Toko, Font, Google & Tema"
        >
          <div
            className={`p-1 rounded-lg transition ${
              activeTab === 'settings' ? 'bg-emerald-500/15' : 'bg-transparent'
            }`}
          >
            <Settings className="w-5 h-5 stroke-[2.2]" />
          </div>
          <span className="text-[10px] sm:text-[11px] mt-0.5 tracking-tight font-medium">
            Pengaturan
          </span>
        </button>
      </div>
    </nav>
  );
};
