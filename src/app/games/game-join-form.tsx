'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { tokenKey } from '@/lib/games/types';

/** دخول الطالب لأي لعبة: كود + اسم (+ فريق في مسابقة الفرق). */
export default function GameJoinForm({ initialCode = '' }: { initialCode?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState('');
  const [team, setTeam] = useState<'a' | 'b'>('a');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/games/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim(), name: name.trim(), team }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error ?? 'مش قادر أدخل اللعبة.');
        return;
      }
      const joinedCode = String(json.player.code ?? code).toUpperCase();
      try { localStorage.setItem(tokenKey(joinedCode), json.player.token); } catch { /* وضع التصفح الخاص */ }
      if (json.kind === 'team') router.push(`/battle/${joinedCode}`);
      else router.push(`/games/${joinedCode}`);
    } catch {
      setError('مشكلة في الاتصال، جرّب تاني.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <label className="block">
        <span className="label">كود اللعبة (من السبورة)</span>
        <input
          className="input text-center font-mono text-2xl font-extrabold uppercase tracking-[0.3em]"
          dir="ltr"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 8))}
          placeholder="ABC123"
          required
        />
      </label>
      <label className="block">
        <span className="label">اسمك</span>
        <input className="input text-lg" value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} placeholder="مثال: سارة محمد" required />
      </label>
      <div>
        <span className="label">فريقك (لو اللعبة مسابقة فرق)</span>
        <div className="grid grid-cols-2 gap-2">
          {(['a', 'b'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTeam(key)}
              className={`rounded-xl border-2 px-3 py-3 text-sm font-extrabold ${team === key
                ? key === 'a' ? 'border-red-500 bg-red-50 text-red-800' : 'border-blue-500 bg-blue-50 text-blue-800'
                : 'border-navy/10 bg-white text-navy/60'}`}
            >
              {key === 'a' ? 'الفريق الأحمر' : 'الفريق الأزرق'}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-800">{error}</p>}
      <button className="btn-gold w-full text-lg" disabled={busy}>{busy ? 'بندخل…' : 'ادخل اللعبة 🎮'}</button>
      <p className="text-center text-xs text-navy/50">مش محتاج حساب — الكود والاسم بس.</p>
    </form>
  );
}
