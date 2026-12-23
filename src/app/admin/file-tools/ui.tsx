'use client';

import type { ReactNode } from 'react';

export function ToolCard({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
      <h3 className="text-lg font-extrabold text-navy">{title}</h3>
      <p className="mt-1 text-sm leading-6 text-slate-600">{hint}</p>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

export function ErrorNote({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold leading-6 text-red-800">
      {message}
    </div>
  );
}

export function OkNote({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold leading-6 text-emerald-900">
      {message}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-bold text-navy">{label}</span>
      {children}
    </label>
  );
}

export function RunButton({ onClick, busy, idle, busyLabel }: { onClick: () => void; busy: boolean; idle: string; busyLabel: string }) {
  return (
    <button type="button" onClick={onClick} disabled={busy} className="btn-gold disabled:cursor-not-allowed disabled:opacity-60">
      {busy ? busyLabel : idle}
    </button>
  );
}

export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 8000);
}

export function fileListSummary(files: File[]): string {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  const kb = total / 1024;
  const size = kb >= 1024 ? `${Math.round((kb / 1024) * 10) / 10} ميجابايت` : `${Math.max(1, Math.round(kb))} كيلوبايت`;
  return `${files.length} ملف · ${size}`;
}
