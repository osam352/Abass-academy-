'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import JoinForm from '../join-form';
import { PHASE_LABEL, TEAMS, tokenKey, type BattleState } from '@/lib/battle/types';

const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];

export default function PlayBattle({ params }: { params: { code: string } }) {
  const code = String(params.code ?? '').toUpperCase();
  const [token, setToken] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [state, setState] = useState<BattleState | null>(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let stored: string | null = null;
    try { stored = localStorage.getItem(tokenKey(code)); } catch { stored = null; }
    setToken(stored);
    setChecked(true);
  }, [code]);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`/api/battle/state?room=${encodeURIComponent(code)}&token=${encodeURIComponent(token)}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error ?? 'تعذر تحديث الحالة.');
        if (String(json.error ?? '').includes('أتعرف')) {
          try { localStorage.removeItem(tokenKey(code)); } catch { /* تجاهل */ }
          setToken(null);
        }
        return;
      }
      setState(json.state as BattleState);
      setError('');
    } catch {
      setError('مشكلة في الاتصال.');
    }
  }, [code, token]);

  useEffect(() => {
    if (!token) return;
    load();
    const timer = setInterval(load, 1200);
    return () => clearInterval(timer);
  }, [load, token]);

  async function answer(choice: number) {
    if (!token || sending) return;
    setSending(true);
    setFeedback('');
    try {
      const res = await fetch('/api/battle/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, token, choice }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) setFeedback(json.error ?? 'مش قادر أسجل إجابتك.');
      else if (json.result?.is_correct) setFeedback(`إجابة صح! +${json.result.points} نقطة`);
      else setFeedback('إجابة غلط — استنى الكشف.');
      await load();
    } catch {
      setFeedback('مشكلة في الاتصال.');
    } finally {
      setSending(false);
    }
  }

  if (checked && !token) {
    return (
      <div className="mx-auto max-w-md space-y-3">
        <div className="rounded-2xl bg-navy p-4 text-center text-white">
          <p className="text-xs font-bold text-gold">غرفة {code}</p>
          <h1 className="text-xl font-extrabold">ادخل المعركة</h1>
        </div>
        <JoinForm initialCode={code} />
      </div>
    );
  }

  const question = state?.question ?? null;
  const me = state?.me ?? null;
  const locked = Boolean(me?.answered);

  return (
    <div className="mx-auto max-w-md space-y-3">
      <div className="rounded-2xl bg-navy p-4 text-white">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono tracking-widest text-gold" dir="ltr">{code}</span>
          <span>{state ? PHASE_LABEL[state.phase] : '…'}</span>
        </div>
        <div className="mt-1 flex items-end justify-between">
          <div>
            <p className="text-lg font-extrabold">{me?.name ?? '…'}</p>
            <p className="text-xs text-white/70">{me ? TEAMS[me.team].label : ''}</p>
          </div>
          <div className="text-left">
            <p className="text-3xl font-extrabold text-gold">{me?.score ?? 0}</p>
            <p className="text-xs text-white/70">نقطة</p>
          </div>
        </div>
        {state && (
          <div className="mt-3 flex items-center gap-2">
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs">سؤال {Math.min(state.round_index + 1, state.rounds_total)} / {state.rounds_total}</span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs">{state.answered_count} جاوبوا من {state.player_count}</span>
            <span className="flex-1" />
            {state.phase === 'question' && <span className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${state.seconds_left <= 5 ? 'bg-red-500 text-white' : 'bg-gold text-navy'}`}>{state.seconds_left} ث</span>}
          </div>
        )}
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-800">{error}</p>}

      {state?.phase === 'lobby' && (
        <div className="card space-y-2 text-center">
          <p className="text-3xl">⏳</p>
          <p className="text-lg font-extrabold">استنى المعلم يبدأ</p>
          <p className="text-sm text-navy/60">{state.player_count} طالب في الغرفة · {TEAMS.a.label} {state.teams.a.players} · {TEAMS.b.label} {state.teams.b.players}</p>
          <p className="text-xs text-navy/40">سيب الصفحة مفتوحة، هتتحدث لوحدها.</p>
        </div>
      )}

      {state?.phase === 'question' && question && (
        <div className="card space-y-3">
          <p className="text-lg font-extrabold leading-8">{question.prompt}</p>
          <div className="space-y-2">
            {question.options.map((option, index) => {
              const position = index + 1;
              const chosen = me?.choice === position;
              return (
                <button
                  key={position}
                  onClick={() => answer(position)}
                  disabled={locked || sending || state.expired}
                  className={`flex w-full items-center gap-3 rounded-xl border-2 p-3 text-right text-base font-bold transition ${chosen ? 'border-gold bg-gold-50' : 'border-navy/10 bg-white'} ${locked || state.expired ? 'opacity-70' : 'active:scale-[0.99]'}`}
                >
                  <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-navy/5 font-extrabold text-navy/70">{LETTERS[index]}</span>
                  <span className="flex-1 leading-7">{option}</span>
                  {chosen && <span className="text-gold-600">✔</span>}
                </button>
              );
            })}
          </div>
          {locked && <p className="rounded-xl bg-navy-50 p-3 text-center text-sm font-bold text-navy">جاوبت — استنى باقي الفصل والكشف.</p>}
          {state.expired && !locked && <p className="rounded-xl bg-amber-50 p-3 text-center text-sm font-bold text-amber-900">الوقت خلص.</p>}
          {feedback && <p className="text-center text-sm font-bold text-navy/70">{feedback}</p>}
        </div>
      )}

      {state?.phase === 'reveal' && question && (
        <div className="card space-y-3">
          <p className="text-base font-extrabold leading-7">{question.prompt}</p>
          <div className="space-y-2">
            {question.options.map((option, index) => {
              const position = index + 1;
              const isCorrect = question.correct === position;
              const mine = me?.choice === position;
              return (
                <div key={position} className={`flex items-center gap-3 rounded-xl border-2 p-3 ${isCorrect ? 'border-green-500 bg-green-50' : mine ? 'border-red-300 bg-red-50' : 'border-navy/10'}`}>
                  <span className={`grid h-8 w-8 flex-none place-items-center rounded-lg font-extrabold ${isCorrect ? 'bg-green-600 text-white' : 'bg-navy/5 text-navy/60'}`}>{LETTERS[index]}</span>
                  <span className="flex-1 font-bold leading-7">{option}</span>
                  {isCorrect && <span className="text-xs font-extrabold text-green-700">الصح</span>}
                  {mine && !isCorrect && <span className="text-xs font-extrabold text-red-600">إجابتك</span>}
                </div>
              );
            })}
          </div>
          <div className={`rounded-xl p-3 text-center text-sm font-extrabold ${me?.is_correct ? 'bg-green-50 text-green-800' : 'bg-navy-50 text-navy/70'}`}>
            {me?.answered ? (me.is_correct ? `صح! خدت ${me.points} نقطة في السؤال ده` : 'الإجابة كانت غلط — راجع التعليل') : 'مجاوبتش السؤال ده'}
          </div>
          {question.explanation && <p className="rounded-xl bg-gold-50 p-3 text-sm leading-7 text-amber-900">💡 {question.explanation}</p>}
        </div>
      )}

      {state?.phase === 'ended' && (
        <div className="card space-y-3 text-center">
          <p className="text-3xl">🏁</p>
          <p className="text-xl font-extrabold">انتهت المسابقة</p>
          <p className="text-4xl font-extrabold text-gold-600">{me?.score ?? 0}</p>
          <p className="text-sm text-navy/60">مجموع نقاطك</p>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-xl border-2 border-red-200 bg-red-50 p-2 text-red-900"><p className="font-bold">{TEAMS.a.label}</p><p className="text-xl font-extrabold">{state.teams.a.score}</p></div>
            <div className="rounded-xl border-2 border-blue-200 bg-blue-50 p-2 text-blue-900"><p className="font-bold">{TEAMS.b.label}</p><p className="text-xl font-extrabold">{state.teams.b.score}</p></div>
          </div>
          <Link href="/battle" className="btn-gold w-full">مسابقة تانية</Link>
        </div>
      )}

      {state && state.phase !== 'ended' && (
        <div className="card">
          <p className="mb-2 text-xs font-extrabold text-navy/50">ترتيب الفصل</p>
          <div className="space-y-1">
            {[...(state.players ?? [])].sort((a, b) => b.score - a.score).slice(0, 6).map((player, index) => (
              <div key={player.name} className="flex items-center gap-2 text-sm">
                <span className="w-4 text-navy/40">{index + 1}</span>
                <span className={`h-2 w-2 rounded-full ${player.team === 'a' ? 'bg-red-500' : 'bg-blue-500'}`} />
                <span className={`flex-1 ${player.name === me?.name ? 'font-extrabold' : ''}`}>{player.name}</span>
                <span className="font-bold">{player.score}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
