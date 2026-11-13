"use client";

import React from "react";
import Image from "next/image";
import {
  CloudCheck,
  Cloud,
  CloudAlert,
  LayoutGrid,
  Table as TableIcon,
  Columns3,
  Zap,
  Sun,
  Moon,
  Monitor,
} from "lucide-react";
import { LayoutMode, SyncState, ThemeMode, GoogleAccount } from "@/lib/types";
import { PWAInstallButton } from "./PWAInstallButton";

interface HeaderProps {
  storeName?: string;
  ownerName?: string;
  layoutMode: LayoutMode;
  onLayoutChange: (mode: LayoutMode) => void;
  syncState: SyncState;
  onOpenSyncModal: () => void;
  themeMode?: ThemeMode;
  onToggleThemeMode?: () => void;
  googleUser?: GoogleAccount | null;
  onOpenSettings?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  storeName = "PAYLATER",
  ownerName = "Buku Kasbon & Kantin",
  layoutMode,
  onLayoutChange,
  syncState,
  onOpenSyncModal,
  themeMode = "system",
  onToggleThemeMode,
  googleUser,
  onOpenSettings,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl transition-all">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 py-2 sm:h-16 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:py-0">
          {/* Logo & Dynamic Store Name */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="relative flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 shadow-md shadow-emerald-950/50">
              <span className="font-mono text-sm sm:text-base font-black text-slate-950">
                PL
              </span>
              <div className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-amber-400" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h1 className="text-base sm:text-lg font-black tracking-wide text-white truncate font-sans">
                  {storeName}
                </h1>
                <span className="hidden sm:inline-block rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/20 shrink-0">
                  PWA
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                {ownerName}
              </p>
            </div>
          </div>

          {/* Right: Clean & uncluttered status + layout switcher */}
          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end shrink-0">
            {/* Minimal Layout Switcher */}
            <div className="flex items-center gap-0.5 bg-slate-900/90 p-1 rounded-xl border border-slate-800 text-xs overflow-x-auto scrollbar-thin min-w-0">
              <button
                onClick={() => onLayoutChange("cards")}
                className={`p-1.5 sm:px-2.5 sm:py-1 rounded-lg transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  layoutMode === "cards"
                    ? "theme-accent-fill font-bold shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
                title="Tampilan Kartu"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden md:inline text-[11px]">Kartu</span>
              </button>

              <button
                onClick={() => onLayoutChange("table")}
                className={`p-1.5 sm:px-2.5 sm:py-1 rounded-lg transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  layoutMode === "table"
                    ? "theme-accent-fill font-bold shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
                title="Tampilan Tabel Spreadsheet"
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span className="hidden md:inline text-[11px]">Tabel</span>
              </button>

              <button
                onClick={() => onLayoutChange("kanban")}
                className={`p-1.5 sm:px-2.5 sm:py-1 rounded-lg transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  layoutMode === "kanban"
                    ? "theme-accent-fill font-bold shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
                title="Tampilan Kanban Status"
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span className="hidden md:inline text-[11px]">Kanban</span>
              </button>

              <button
                onClick={() => onLayoutChange("quick-pos")}
                className={`p-1.5 sm:px-2.5 sm:py-1 rounded-lg transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  layoutMode === "quick-pos"
                    ? "theme-accent-fill font-bold shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
                title="Mode Kasir POS Sentuh"
              >
                <Zap className="w-3.5 h-3.5" />
                <span className="hidden md:inline text-[11px]">POS</span>
              </button>
            </div>

            {/* Status, Theme, Account, and PWA Install grouped on the right */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Cloud Status Pill */}
              <button
                onClick={onOpenSyncModal}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                  syncState === "synced"
                    ? "border-green-800/60 bg-green-950/30 text-green-400 hover:bg-green-900/40"
                    : syncState === "syncing"
                      ? "border-blue-800/60 bg-blue-950/30 text-blue-400 animate-pulse"
                      : "border-amber-800/60 bg-amber-950/30 text-amber-400"
                }`}
                title="Status Sinkronisasi Awan & Google Firestore"
              >
                {syncState === "synced" ? (
                  <CloudCheck className="w-4 h-4 text-green-400" />
                ) : syncState === "syncing" ? (
                  <Cloud className="w-4 h-4 text-blue-400 animate-spin" />
                ) : (
                  <CloudAlert className="w-4 h-4 text-amber-400" />
                )}
                <span className="hidden sm:inline font-mono text-[11px]">
                  {syncState === "synced"
                    ? "Online"
                    : syncState === "syncing"
                      ? "Sync..."
                      : "Offline"}
                </span>
              </button>

              {/* Quick Theme Switcher Button */}
              {onToggleThemeMode && (
                <button
                  onClick={onToggleThemeMode}
                  className="p-2 rounded-xl border border-slate-800 bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer shadow-sm"
                  title={`Tema saat ini: ${
                    themeMode === "system"
                      ? "Otomatis Sesuai Sistem"
                      : themeMode === "light"
                        ? "Mode Terang"
                        : "Mode Gelap"
                  } (Klik untuk berganti)`}
                >
                  {themeMode === "system" ? (
                    <Monitor className="w-4 h-4 text-emerald-400" />
                  ) : themeMode === "light" ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-indigo-400" />
                  )}
                </button>
              )}

              {/* Google User Avatar if logged in */}
              {googleUser && (
                <button
                  onClick={onOpenSettings}
                  className="relative flex items-center justify-center h-8 w-8 rounded-full ring-2 ring-emerald-500/50 overflow-hidden hover:opacity-90 transition cursor-pointer"
                  title={`Akun: ${googleUser.name} (${googleUser.email})`}
                >
                  {googleUser.avatarUrl ? (
                    <Image
                      src={googleUser.avatarUrl}
                      alt={googleUser.name}
                      width={32}
                      height={32}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
                      {googleUser.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </button>
              )}

              {/* PWA Install Button */}
              <PWAInstallButton />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
