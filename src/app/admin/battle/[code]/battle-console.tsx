'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { PHASE_LABEL, TEAMS, type BattleState } from '@/lib/battle/types';

const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];

const teamBox: Record<'a' | 'b', string> = {
  a: 'border-red-200 bg-red-50 text-red-900',
  b: 'border-blue-200 bg-blue-50 text-blue-900',
};

export default function BattleConsole({ code }: { code: string }) {
  const [state, setState] = useState<BattleState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [joinUrl, setJoinUrl] = useState('/battle');
  const [screenUrl, setScreenUrl] = useState('');
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    setJoinUrl(`${window.location.origin}/battle`);
    setScreenUrl(`${window.location.origin}/battle/${code}/screen`);
    return () => { mounted.current = false; };
  }, [code]);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/battle/board?room=${encodeURIComponent(code)}`, { cache: 'no-store' });
      const json = await res.json();
      if (!mounted.current) return;
      if (!res.ok || !json.ok) { setError(json.error ?? 'تعذر تحديث الحالة.'); return; }
      setState(json.state as BattleState);
      setError('');
    } catch {
      if (mounted.current) setError('مشكلة في الاتصال بالسيرفر.');
    }
  }, [code]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 1200);
    return () => clearInterval(timer);
  }, [load]);

  async function advance(step: 'start' | 'reveal' | 'next' | 'end') {
    setBusy(step);
    setError('');
    try {
      const res = await fetch('/api/battle/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'advance', code, step }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) setError(json.error ?? 'تعذر تنفيذ الأمر.');
      else await load();
    } catch {
      setError('مشكلة في الاتصال بالسيرفر.');
    } finally {
      setBusy('');
    }
  }

  const top = useMemo(() => (state ? [...(state.players ?? [])].sort((x, y) => y.score - x.score).slice(0, 8) : []), [state]);
  const answeredRatio = state && state.player_count > 0 ? Math.round((state.answered_count / state.player_count) * 100) : 0;
  const timeRatio = state && state.question_seconds > 0 ? Math.max(0, Math.min(100, (state.seconds_left / state.question_seconds) * 100)) : 0;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-navy p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <p className="text-xs font-bold tracking-wide text-gold">كود المسابقة على السبورة</p>
            <p className="font-mono text-5xl font-extrabold tracking-[0.35em] text-gold" dir="ltr">{code}</p>
          </div>
          <div className="flex-1" />
          <div className="space-y-1 text-sm text-white/80">
            <p>دخول الطلبة: <span dir="ltr" className="font-mono text-white">{joinUrl}</span></p>
            <p>شاشة الفصل: <a href={screenUrl || '#'} target="_blank" rel="noreferrer" className="font-bold text-gold underline">افتح على البروجيكتور ↗</a></p>
          </div>
          <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-center">
            <div className="text-xs text-white/70">الجولة</div>
            <div className="text-xl font-extrabold">{state ? `${Math.min(state.round_index + 1, state.rounds_total)} / ${state.rounds_total}` : '—'}</div>
          </div>
          <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-center">
            <div className="text-xs text-white/70">الحالة</div>
            <div className="text-sm font-extrabold">{state ? PHASE_LABEL[state.phase] : '…'}</div>
          </div>
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-800">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <section className="card space-y-4">
          {!state && <p className="text-sm text-navy/60">بنحمّل حالة الغرفة…</p>}
          {state && state.phase === 'lobby' && (
            <div className="space-y-2 text-center">
              <p className="text-4xl">🎯</p>
              <h2 className="text-xl font-extrabold">الطلبة بيدخلوا بالكود</h2>
              <p className="text-sm text-navy/70">{state.player_count} طالب في الغرفة · {TEAMS.a.label}: {state.teams.a.players} · {TEAMS.b.label}: {state.teams.b.players}</p>
              <p className="text-sm text-navy/60">لما تجهز، اضغط «ابدأ السؤال» والعدّاد هيمشي على الكل.</p>
            </div>
          )}

          {state?.question && state.phase !== 'lobby' && (
            <>
              <div className="flex items-center justify-between text-sm">
                <span className="rounded-full bg-navy/5 px-3 py-1 font-bold text-navy/70">سؤال {state.round_index + 1} من {state.rounds_total}</span>
                {state.question.lesson_title && <span className="text-navy/50">{state.question.lesson_title}</span>}
                <span className={`rounded-full px-3 py-1 font-extrabold ${state.seconds_left <= 5 && state.phase === 'question' ? 'bg-red-100 text-red-700' : 'bg-navy/5 text-navy'}`}>
                  {state.phase === 'question' ? `${state.seconds_left} ثانية` : state.phase === 'ended' ? 'انتهى' : 'الوقت مقفول'}
                </span>
              </div>
              {state.phase === 'question' && (
                <div className="h-2 overflow-hidden rounded-full bg-navy/10">
                  <div className="h-full rounded-full bg-gold transition-all duration-500" style={{ width: `${timeRatio}%` }} />
                </div>
              )}
              <h3 className="text-2xl font-extrabold leading-relaxed">{state.question.prompt}</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {state.question.options.map((option, index) => {
                  const position = index + 1;
                  const isCorrect = state.question?.correct === position;
                  const count = state.question?.distribution?.[index] ?? 0;
                  return (
                    <div key={position} className={`rounded-xl border-2 p-3 ${isCorrect ? 'border-green-500 bg-green-50' : 'border-navy/10 bg-white'}`}>
                      <div className="flex items-start gap-2">
                        <span className={`grid h-7 w-7 flex-none place-items-center rounded-lg text-sm font-extrabold ${isCorrect ? 'bg-green-600 text-white' : 'bg-navy/5 text-navy/70'}`}>{LETTERS[index]}</span>
                        <span className="font-bold leading-7">{option}</span>
                      </div>
                      {state.phase !== 'question' && (
                        <p className="mt-1 text-xs text-navy/50">{count} اختاروا الإجابة دي</p>
                      )}
                    </div>
                  );
                })}
              </div>
              {state.question.explanation && <p className="rounded-xl bg-gold-50 p-3 text-sm leading-7 text-amber-900">💡 {state.question.explanation}</p>}
              <div className="flex items-center gap-2 text-sm text-navy/60">
                <span>جاوبوا: {state.answered_count} من {state.player_count}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-navy/10"><div className="h-full bg-green-500" style={{ width: `${answeredRatio}%` }} /></div>
              </div>
            </>
          )}

          {state?.phase === 'ended' && (
            <div className="rounded-xl bg-navy-50 p-4 text-center">
              <p className="text-lg font-extrabold">انتهت المسابقة 🎉</p>
              <p className="text-sm text-navy/70">النتيجة النهائية ظاهرة في لوحة الفرق، وشاشة الفصل بتعرض الفايزين.</p>
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {(['a', 'b'] as const).map((team) => (
              <div key={team} className={`rounded-2xl border-2 p-4 ${teamBox[team]}`}>
                <p className="text-xs font-bold">{TEAMS[team].label}</p>
                <p className="text-3xl font-extrabold">{state?.teams[team].score ?? 0}</p>
                <p className="text-xs opacity-70">{state?.teams[team].players ?? 0} لاعب</p>
              </div>
            ))}
          </div>
          <div className="card">
            <h3 className="mb-2 text-sm font-extrabold text-navy/70">أول {top.length || 8} طلبة</h3>
            <div className="space-y-1.5">
              {top.length === 0 && <p className="text-sm text-navy/50">لسه محدش دخل.</p>}
              {top.map((player, index) => (
                <div key={player.name} className="flex items-center gap-2 text-sm">
                  <span className="w-5 text-center font-bold text-navy/40">{index + 1}</span>
                  <span className={`h-2 w-2 rounded-full ${player.team === 'a' ? 'bg-red-500' : 'bg-blue-500'}`} />
                  <span className="flex-1 font-bold">{player.name}</span>
                  <span className={`text-xs ${player.answered ? 'text-green-600' : 'text-navy/30'}`}>{player.answered ? 'جاوب' : '—'}</span>
                  <span className="w-12 text-left font-extrabold">{player.score}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="sticky bottom-3 flex flex-wrap gap-2 rounded-2xl border border-navy/10 bg-white p-3 shadow-lg">
        <button className="btn-gold" disabled={!state || state.phase !== 'lobby' || busy !== ''} onClick={() => advance('start')}>
          {busy === 'start' ? '…' : '▶ ابدأ السؤال'}
        </button>
        <button className="btn" disabled={!state || state.phase !== 'question' || busy !== ''} onClick={() => advance('reveal')}>
          {busy === 'reveal' ? '…' : '👁 اكشف الإجابة'}
        </button>
        <button className="btn" disabled={!state || !['question', 'reveal'].includes(state.phase) || busy !== ''} onClick={() => advance('next')}>
          {busy === 'next' ? '…' : state && state.round_index + 1 >= state.rounds_total ? '🏁 النتيجة النهائية' : '⏭ السؤال التالي'}
        </button>
        <span className="flex-1" />
        <button className="btn-ghost" disabled={!state || state.phase === 'ended' || busy !== ''} onClick={() => advance('end')}>إنهاء المسابقة</button>
        <Link className="btn-ghost" href="/admin/battle">غرفة تانية</Link>
      </div>
    </div>
  );
}
