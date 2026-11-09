'use client';

import React, { useState } from 'react';
import { X, UserPlus, Sparkles, Building, Phone, FileText } from 'lucide-react';
import { Debtor } from '@/lib/types';
import { parseExpression, formatRupiah } from '@/lib/parser';

interface DebtorInputModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (debtorData: Partial<Debtor>, initialExpression?: string) => void;
  debtorToEdit?: Debtor | null;
}

export const DebtorInputModal: React.FC<DebtorInputModalProps> = ({
  isOpen,
  onClose,
  onSave,
  debtorToEdit,
}) => {
  const [name, setName] = useState(debtorToEdit?.name || '');
  const [department, setDepartment] = useState(debtorToEdit?.department || '');
  const [phone, setPhone] = useState(debtorToEdit?.phone || '');
  const [notes, setNotes] = useState(debtorToEdit?.notes || '');
  const [initialExpression, setInitialExpression] = useState('');

  if (!isOpen) return null;

  const parsedPreview = initialExpression.trim() ? parseExpression(initialExpression) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    onSave(
      {
        name: name.trim(),
        department: department.trim() || undefined,
        phone: phone.trim() || undefined,
        notes: notes.trim() || undefined,
      },
      initialExpression.trim() || undefined
    );

    // Reset and close
    setName('');
    setDepartment('');
    setPhone('');
    setNotes('');
    setInitialExpression('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {debtorToEdit ? 'Edit Data Debitur' : 'Tambah Debitur / Teman Baru'}
              </h3>
              <p className="text-xs text-slate-400">
                Pencatatan kasbon paylater kantin atau kantor
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Name */}
          <div>
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1">
              Nama Lengkap / Panggilan <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Mas Erik, Kopet, Tania..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Department & Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-slate-400" />
                Departemen / Lantai / Meja
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. IT, Gudang, Meja 4"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                No. WhatsApp (Tagihan)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08123456789"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              Catatan Khusus (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Kasbon rutin tiap awal bulan"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Initial Kasbon with Math expression (Only for new) */}
          {!debtorToEdit && (
            <div className="pt-2 border-t border-slate-800">
              <label className="text-xs font-bold text-amber-400 uppercase tracking-wider block mb-1 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Kasbon Awal Langsung (Opsional Notasi Cepat)
              </label>
              <input
                type="text"
                value={initialExpression}
                onChange={(e) => setInitialExpression(e.target.value)}
                placeholder="e.g. Gorengan = 20rb + Dunhill = 44rb atau 15rb+12rb"
                className="w-full rounded-xl border border-amber-500/40 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none font-mono"
              />

              {parsedPreview && parsedPreview.totalCharge > 0 && (
                <div className="mt-2 p-2.5 rounded-xl bg-slate-950/80 border border-amber-500/30 text-xs">
                  <div className="flex items-center justify-between text-amber-300 font-bold mb-1">
                    <span>Pratinjau Otomatis:</span>
                    <span className="font-mono text-sm">{formatRupiah(parsedPreview.totalCharge)}</span>
                  </div>
                  <div className="text-slate-400 space-y-0.5">
                    {parsedPreview.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span>• {it.name}</span>
                        <span className="font-mono">{formatRupiah(it.subtotal)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-slate-950 shadow-md transition"
            >
              {debtorToEdit ? 'Simpan Perubahan' : 'Tambah Debitur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
