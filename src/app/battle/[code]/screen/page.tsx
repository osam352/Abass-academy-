'use client';

import { useCallback, useEffect, useState } from 'react';
import { PHASE_LABEL, TEAMS, type BattleState } from '@/lib/battle/types';

const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];

/** شاشة الفصل على البروجيكتور: كود كبير، سؤال، عدّاد، ونتيجة الفريقين لحظيًا. */
export default function ClassScreen({ params }: { params: { code: string } }) {
  const code = String(params.code ?? '').toUpperCase();
  const [state, setState] = useState<BattleState | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/battle/board?room=${encodeURIComponent(code)}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.ok) { setError(json.error ?? 'تعذر التحديث.'); return; }
      setState(json.state as BattleState);
      setError('');
    } catch {
      setError('مشكلة في الاتصال.');
    }
  }, [code]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 1200);
    return () => clearInterval(timer);
  }, [load]);

  const question = state?.question ?? null;
  const timeRatio = state && state.question_seconds > 0 ? Math.max(0, Math.min(100, (state.seconds_left / state.question_seconds) * 100)) : 0;
  const top = state ? [...(state.players ?? [])].sort((a, b) => b.score - a.score).slice(0, 5) : [];

  return (
    <div dir="rtl" className="fixed inset-0 z-50 overflow-auto bg-[#0b1830] text-white">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-5 p-6">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/brand-logo.jpg" alt="" className="h-12 w-12 rounded-full border-2 border-gold object-cover" />
            <div>
              <p className="text-xs font-bold tracking-widest text-gold">ABASS ACADEMY</p>
              <p className="text-lg font-extrabold">⚔️ معركة الإعراب</p>
            </div>
          </div>
          <div className="text-center">
            <p className="text-xs text-white/60">كود الدخول</p>
            <p className="font-mono text-3xl font-extrabold tracking-[0.35em] text-gold" dir="ltr">{code}</p>
          </div>
          <div className="text-left text-sm text-white/70">
            <p>{state ? PHASE_LABEL[state.phase] : '…'}</p>
            {state && <p className="text-xs">جولة {Math.min(state.round_index + 1, state.rounds_total)} من {state.rounds_total} · {state.player_count} لاعب</p>}
          </div>
        </header>

        {error && <p className="rounded-xl bg-red-500/20 p-3 text-sm text-red-200">{error}</p>}

        <div className="grid flex-1 gap-5 lg:grid-cols-[1fr_320px]">
          <main className="flex flex-col justify-center rounded-3xl border border-white/10 bg-white/5 p-6">
            {state?.phase === 'lobby' && (
              <div className="space-y-4 text-center">
                <p className="text-6xl">📱</p>
                <h1 className="text-3xl font-extrabold">ادخل من موبايلك</h1>
                <p className="text-lg text-white/70">افتح <span dir="ltr" className="font-mono text-gold">/battle</span> واكتب الكود اللي فوق</p>
                <p className="text-sm text-white/50">{state.player_count} طالب في الغرفة — {TEAMS.a.label}: {state.teams.a.players} · {TEAMS.b.label}: {state.teams.b.players}</p>
              </div>
            )}

            {question && state && state.phase !== 'lobby' && (
              <div className="space-y-5">
                <h1 className="text-3xl font-extrabold leading-relaxed lg:text-4xl">{question.prompt}</h1>
                <div className="grid gap-3 sm:grid-cols-2">
                  {question.options.map((option, index) => {
                    const position = index + 1;
                    const isCorrect = question.correct === position;
                    const count = question.distribution?.[index] ?? 0;
                    return (
                      <div key={position} className={`rounded-2xl border-2 p-4 ${isCorrect ? 'border-green-400 bg-green-500/20' : 'border-white/15 bg-white/5'}`}>
                        <div className="flex items-center gap-3">
                          <span className={`grid h-9 w-9 flex-none place-items-center rounded-xl font-extrabold ${isCorrect ? 'bg-green-400 text-[#0b1830]' : 'bg-white/10'}`}>{LETTERS[index]}</span>
                          <span className="text-xl font-bold leading-8">{option}</span>
                        </div>
                        {state.phase !== 'question' && <p className="mt-2 text-xs text-white/50">{count} اختاروا دي</p>}
                      </div>
                    );
                  })}
                </div>
                {question.explanation && <p className="rounded-2xl bg-gold/15 p-4 text-base leading-8 text-gold-50">💡 {question.explanation}</p>}
              </div>
            )}

            {state?.phase === 'ended' && !question && (
              <div className="text-center">
                <p className="text-5xl">🏆</p>
                <h1 className="mt-2 text-3xl font-extrabold">انتهت المسابقة</h1>
              </div>
            )}
          </main>

          <aside className="space-y-3">
            <div className="rounded-2xl border-2 border-red-400/40 bg-red-500/15 p-4">
              <p className="text-xs font-bold text-red-200">{TEAMS.a.label}</p>
              <p className="text-4xl font-extrabold">{state?.teams.a.score ?? 0}</p>
              <p className="text-xs text-white/60">{state?.teams.a.players ?? 0} لاعب</p>
            </div>
            <div className="rounded-2xl border-2 border-blue-400/40 bg-blue-500/15 p-4">
              <p className="text-xs font-bold text-blue-200">{TEAMS.b.label}</p>
              <p className="text-4xl font-extrabold">{state?.teams.b.score ?? 0}</p>
              <p className="text-xs text-white/60">{state?.teams.b.players ?? 0} لاعب</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="mb-2 text-xs font-bold text-white/60">أول ٥ طلبة</p>
              <div className="space-y-1.5">
                {top.length === 0 && <p className="text-sm text-white/40">لسه محدش دخل.</p>}
                {top.map((player, index) => (
                  <div key={player.name} className="flex items-center gap-2 text-sm">
                    <span className="w-4 text-white/40">{index + 1}</span>
                    <span className={`h-2 w-2 rounded-full ${player.team === 'a' ? 'bg-red-400' : 'bg-blue-400'}`} />
                    <span className="flex-1 font-bold">{player.name}</span>
                    <span className="font-extrabold text-gold">{player.score}</span>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>

        {state?.phase === 'question' && (
          <footer className="space-y-2">
            <div className="h-3 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gold transition-all duration-500" style={{ width: `${timeRatio}%` }} />
            </div>
            <div className="flex items-center justify-between text-sm text-white/60">
              <span>{state.answered_count} من {state.player_count} جاوبوا</span>
              <span className={`text-lg font-extrabold ${state.seconds_left <= 5 ? 'text-red-300' : 'text-gold'}`}>{state.seconds_left} ثانية</span>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
