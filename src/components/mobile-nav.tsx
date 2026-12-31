'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export type MobileNavItem = { href: string; label: string; gold?: boolean };

export default function MobileNav({ items, adminLabel, signedIn }: { items: MobileNavItem[]; adminLabel?: string; signedIn?: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  return (
    <div className="ms-auto sm:hidden">
      <button
        type="button"
        aria-label="القائمة"
        aria-expanded={open}
        aria-controls="mobile-nav-panel"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/25 text-white"
      >
        <span className="text-xl leading-none">{open ? '✕' : '☰'}</span>
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/50"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            id="mobile-nav-panel"
            role="dialog"
            aria-modal="true"
            aria-label="قائمة التنقل"
            className="fixed inset-y-0 right-0 z-50 w-72 max-w-[85vw] overflow-y-auto bg-navy px-4 py-4 text-white shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-extrabold text-gold">القائمة</span>
              <button
                type="button"
                aria-label="إغلاق القائمة"
                onClick={() => setOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 text-white"
              >
                <span className="text-lg leading-none">✕</span>
              </button>
            </div>
            <div className="flex flex-col gap-1">
              {items.map((it) => (
                <Link
                  key={it.href}
                  href={it.href}
                  onClick={() => setOpen(false)}
                  className={
                    it.gold
                      ? 'rounded-lg bg-gold px-3 py-2 text-center font-extrabold text-navy'
                      : 'rounded-lg px-3 py-2 text-white/95 hover:bg-white/10'
                  }
                >
                  {it.label}
                </Link>
              ))}
              {adminLabel && (
                <Link
                  href="/admin"
                  onClick={() => setOpen(false)}
                  className="rounded-lg border border-white/30 px-3 py-2 text-center text-white"
                >
                  {adminLabel}
                </Link>
              )}
              {signedIn && (
                <form action="/auth/logout" method="post" className="mt-1">
                  <button
                    type="submit"
                    className="w-full rounded-lg border border-white/30 px-3 py-2 text-center text-white"
                  >
                    خروج
                  </button>
                </form>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
