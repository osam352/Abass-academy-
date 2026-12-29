'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LETTERS, type WheelState } from '@/lib/games/types';

/** شاشة الفصل لعجلة الأسئلة: كود كبير، السؤال، وبعد اللف القاعدة. */
export default function GameScreen({ params }: { params: { code: string } }) {
  const code = String(params.code ?? '').toUpperCase();
  const router = useRouter();
  const [state, setState] = useState<WheelState | null>(null);
  const [error, setError] = useState('');
  const [spinning, setSpinning] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/games/wheel?room=${encodeURIComponent(code)}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        if (String(json.error ?? '').includes('عجلة')) { router.replace(`/battle/${code}/screen`); return; }
        setError(json.error ?? 'تعذر التحديث.');
        return;
      }
      setState(json.state as WheelState);
      setError('');
    } catch {
      setError('مشكلة في الاتصال.');
    }
  }, [code, router]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 1200);
    return () => clearInterval(timer);
  }, [load]);

  // لمسة حركة: العجلة بتلف بصريًا لحظة تغيّر السؤال
  const [spinKey, setSpinKey] = useState(0);
  useEffect(() => {
    if (state?.phase === 'question') {
      setSpinning(true);
      setSpinKey((key) => key + 1);
      const timer = setTimeout(() => setSpinning(false), 900);
      return () => clearTimeout(timer);
    }
  }, [state?.phase, state?.question?.prompt]);

  const question = state?.question ?? null;

  return (
    <div dir="rtl" className="fixed inset-0 z-50 overflow-auto bg-[#0b1830] text-white">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 p-8">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/brand-logo.jpg" alt="" className="h-12 w-12 rounded-full border-2 border-gold object-cover" />
            <div>
              <p className="text-xs font-bold tracking-widest text-gold">ABASS ACADEMY</p>
              <p className="text-lg font-extrabold">🎡 عجلة الأسئلة</p>
            </div>
          </div>
          <div className="text-center">
            <p className="text-xs text-white/60">كود الدخول</p>
            <p className="font-mono text-3xl font-extrabold tracking-[0.35em] text-gold" dir="ltr">{code}</p>
          </div>
          <div className="text-left text-sm text-white/60">
            <p>{state ? `${state.picked_count} من ${state.total} سؤال` : ''}</p>
          </div>
        </header>

        {error && <p className="rounded-xl bg-red-500/20 p-3 text-sm text-red-200">{error}</p>}

        <main className="flex flex-1 flex-col justify-center rounded-3xl border border-white/10 bg-white/5 p-8">
          {!question && (
            <div className="text-center">
              <p className={`text-8xl transition-transform duration-700 ${spinning ? 'animate-spin' : ''}`}>🎡</p>
              <h1 className="mt-4 text-3xl font-extrabold">استعد… العجلة هتلف</h1>
              <p className="mt-2 text-white/60">المعلم هيضغط «لف العجلة» على شاشته.</p>
            </div>
          )}

          {question && (
            <div className="space-y-6">
              <h1 className="text-3xl font-extrabold leading-relaxed lg:text-4xl">{question.prompt}</h1>
              <div className="grid gap-3 sm:grid-cols-2">
                {question.options.map((option, index) => {
                  const position = index + 1;
                  const isCorrect = question.correct === position;
                  return (
                    <div key={position} className={`rounded-2xl border-2 p-4 ${isCorrect ? 'border-green-400 bg-green-500/20' : 'border-white/15 bg-white/5'}`}>
                      <div className="flex items-center gap-3">
                        <span className={`grid h-9 w-9 flex-none place-items-center rounded-xl font-extrabold ${isCorrect ? 'bg-green-400 text-[#0b1830]' : 'bg-white/10'}`}>{LETTERS[index]}</span>
                        <span className="text-xl font-bold leading-8">{option}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              {question.rule && <p className="rounded-2xl bg-gold/15 p-4 text-base leading-8 text-gold-50">📘 {question.rule}</p>}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
