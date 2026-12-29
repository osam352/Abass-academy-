'use client';

import { useCallback, useEffect, useState } from 'react';
import { LETTERS, type WheelState } from '@/lib/games/types';

/** لوحة المعلم في عجلة الأسئلة: لف، اكشف، وشوف اللي فاضل. */
export default function WheelConsole({ code }: { code: string }) {
  const [state, setState] = useState<WheelState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [joinUrl, setJoinUrl] = useState('');

  useEffect(() => {
    setJoinUrl(`${window.location.origin}/games/${code}/screen`);
  }, [code]);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/games/wheel?room=${encodeURIComponent(code)}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.ok) { setError(json.error ?? 'تعذر تحديث الحالة.'); return; }
      setState(json.state as WheelState);
      setError('');
    } catch {
      setError('مشكلة في الاتصال.');
    }
  }, [code]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 1500);
    return () => clearInterval(timer);
  }, [load]);

  async function run(action: string) {
    setBusy(action);
    setError('');
    try {
      const res = await fetch('/api/games/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, code }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) setError(json.error ?? 'تعذر تنفيذ الأمر.');
      else await load();
    } catch {
      setError('مشكلة في الاتصال.');
    } finally {
      setBusy('');
    }
  }

  const question = state?.question ?? null;
  const revealed = state?.phase === 'reveal';

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-navy p-5 text-white">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <p className="text-xs font-bold tracking-wide text-gold">كود اللعبة</p>
            <p className="font-mono text-5xl font-extrabold tracking-[0.35em] text-gold" dir="ltr">{code}</p>
          </div>
          <div className="flex-1" />
          <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-center">
            <p className="text-xs text-white/70">الأسئلة</p>
            <p className="text-xl font-extrabold">{state ? `${state.picked_count} / ${state.total}` : '—'}</p>
          </div>
          <a href={joinUrl || '#'} target="_blank" rel="noreferrer" className="rounded-xl bg-gold px-4 py-2 font-bold text-navy">شاشة الفصل ↗</a>
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-800">{error}</p>}

      <div className="card space-y-3">
        {!question && (
          <div className="py-10 text-center">
            <p className="text-5xl">🎡</p>
            <p className="mt-2 text-lg font-extrabold">اضغط «لف العجلة»</p>
            <p className="text-sm text-navy/60">هتطلع سؤال عشوائي من غير ما يتكرر لحد ما تخلص الأسئلة.</p>
          </div>
        )}
        {question && (
          <>
            <p className="text-2xl font-extrabold leading-relaxed">{question.prompt}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {question.options.map((option, index) => {
                const position = index + 1;
                const isCorrect = question.correct === position;
                return (
                  <div key={position} className={`rounded-xl border-2 p-3 ${isCorrect ? 'border-green-500 bg-green-50' : 'border-navy/10'}`}>
                    <div className="flex items-center gap-2">
                      <span className={`grid h-7 w-7 place-items-center rounded-lg text-sm font-extrabold ${isCorrect ? 'bg-green-600 text-white' : 'bg-navy/5 text-navy/70'}`}>{LETTERS[index]}</span>
                      <span className="font-bold leading-7">{option}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            {revealed && question.rule && (
              <p className="rounded-xl bg-gold-50 p-3 text-sm leading-7 text-amber-900">💡 {question.rule}</p>
            )}
            {revealed && question.explanation && question.explanation !== question.rule && (
              <p className="rounded-xl bg-navy-50 p-3 text-sm leading-7 text-navy/80">{question.explanation}</p>
            )}
          </>
        )}
      </div>

      <div className="sticky bottom-3 flex flex-wrap gap-2 rounded-2xl border border-navy/10 bg-white p-3 shadow-lg">
        <button className="btn-gold" disabled={busy !== ''} onClick={() => run('spin')}>
          {busy === 'spin' ? '…' : '🎡 لف العجلة'}
        </button>
        <button className="btn" disabled={busy !== '' || !question || revealed} onClick={() => run('reveal-wheel')}>
          {busy === 'reveal-wheel' ? '…' : '👁 اكشف القاعدة'}
        </button>
      </div>
    </div>
  );
}
