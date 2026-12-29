'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { LETTERS, tokenKey, type SoloAnswer, type SoloState } from '@/lib/games/types';

type Feedback = SoloAnswer & { chosen: number; timedOut?: boolean; prompt: string; options: string[] };

/** شاشة الطالب في التحدي الفردي: سؤال، تلميح، قاعدة وسبب، وإرجاع اللي غلط فيه. */
export default function SoloPlayer({ code }: { code: string }) {
  const [state, setState] = useState<SoloState | null>(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [hint, setHint] = useState('');
  const [usedHint, setUsedHint] = useState(false);
  const [sending, setSending] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const token = useRef<string | null>(null);
  const submitting = useRef(false);
  const question = state?.question ?? null;

  useEffect(() => {
    try { token.current = localStorage.getItem(tokenKey(code)); } catch { token.current = null; }
  }, [code]);

  const load = useCallback(async () => {
    if (!token.current) return;
    try {
      const res = await fetch(`/api/games/state?room=${encodeURIComponent(code)}&token=${encodeURIComponent(token.current)}&kind=solo`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.ok) { setError(json.error ?? 'تعذر تحديث الحالة.'); return; }
      const next = json.state as SoloState;
      setState(next);
      setSeconds(next.seconds_left);
      setError('');
    } catch {
      setError('مشكلة في الاتصال.');
    }
  }, [code]);

  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!feedback) load(); }, 2500);
    return () => clearInterval(timer);
  }, [load, feedback]);

  const answer = useCallback(async (choice: number, timedOut = false) => {
    if (!token.current || submitting.current) return;
    submitting.current = true;
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/games/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, token: token.current, choice: timedOut ? 1 : choice, used_hint: usedHint }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) { setError(json.error ?? 'مش قادر أسجل إجابتك.'); return; }
      setFeedback({ ...(json.result as SoloAnswer), chosen: choice, timedOut, prompt: question?.prompt ?? '', options: question?.options ?? [] });
      await load();
    } catch {
      setError('مشكلة في الاتصال.');
    } finally {
      submitting.current = false;
      setSending(false);
    }
  }, [code, load, usedHint, question]);

  // العدّاد: لما يخلص بنسجّل إجابة متأخرة والسؤال بيرجع للطابور
  useEffect(() => {
    if (!state || state.finished || feedback) return;
    if (seconds <= 0) {
      answer(1, true);
      return;
    }
    const timer = setTimeout(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [seconds, state, feedback, answer]);

  async function askHint() {
    if (!token.current || hint) return;
    try {
      const res = await fetch('/api/games/hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, token: token.current }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) { setError(json.error ?? 'مفيش تلميح.'); return; }
      setHint(String(json.hint?.hint ?? ''));
      setUsedHint(true);
    } catch {
      setError('مشكلة في الاتصال.');
    }
  }

  function next() {
    setFeedback(null);
    setHint('');
    setUsedHint(false);
    load();
  }

  if (!token.current) {
    return (
      <div className="mx-auto max-w-md">
        <div className="card text-center">
          <p className="text-lg font-extrabold">محتاج تدخل بالكود الأول</p>
          <Link href="/games" className="btn-gold mt-3">ادخل من هنا</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-3">
      <div className="rounded-2xl bg-navy p-4 text-white">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono tracking-widest text-gold" dir="ltr">{code}</span>
          <span>⏱️ تحدي وقت</span>
        </div>
        <div className="mt-1 flex items-end justify-between">
          <div>
            <p className="text-lg font-extrabold">{state?.me.name ?? '…'}</p>
            <p className="text-xs text-white/70">{state ? `سؤال ${Math.min(state.step + 1, state.total)} من ${state.total}` : ''}</p>
          </div>
          <div className="text-left">
            <p className="text-3xl font-extrabold text-gold">{state?.score ?? 0}</p>
            <p className="text-xs text-white/70">نقطة</p>
          </div>
        </div>
        {state && !state.finished && !feedback && (
          <div className="mt-3">
            <div className="h-2 overflow-hidden rounded-full bg-white/15">
              <div className={`h-full rounded-full transition-all ${seconds <= 5 ? 'bg-red-400' : 'bg-gold'}`} style={{ width: `${Math.min(100, (seconds / Math.max(1, state.question_seconds)) * 100)}%` }} />
            </div>
            <p className="mt-1 text-left text-xs font-bold">{seconds} ثانية</p>
          </div>
        )}
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-800">{error}</p>}

      {state?.finished && (
        <div className="card space-y-3 text-center">
          <p className="text-3xl">🏁</p>
          <p className="text-xl font-extrabold">خلصت التحدي</p>
          <p className="text-4xl font-extrabold text-gold-600">{state.score}</p>
          <p className="text-sm text-navy/60">نقطة من {state.answered} سؤال</p>
          <Link href="/games" className="btn-gold w-full">لعبة تانية</Link>
        </div>
      )}

      {!state?.finished && question && !feedback && (
        <div className="card space-y-3">
          <p className="text-lg font-extrabold leading-8">{question.prompt}</p>
          <div className="space-y-2">
            {question.options.map((option, index) => {
              const position = index + 1;
              return (
                <button
                  key={position}
                  onClick={() => answer(position)}
                  disabled={sending}
                  className="flex w-full items-center gap-3 rounded-xl border-2 border-navy/10 bg-white p-3 text-right text-base font-bold active:scale-[0.99] disabled:opacity-60"
                >
                  <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-navy/5 font-extrabold text-navy/70">{LETTERS[index]}</span>
                  <span className="flex-1 leading-7">{option}</span>
                </button>
              );
            })}
          </div>
          {hint ? (
            <p className="rounded-xl bg-gold-50 p-3 text-sm leading-7 text-amber-900">💡 {hint}</p>
          ) : (
            <button onClick={askHint} className="btn-ghost w-full text-sm">💡 عايز تلميح؟ (بيقلّل مكافأة السرعة)</button>
          )}
        </div>
      )}

      {feedback && (
        <div className="card space-y-3">
          <p className="text-base font-extrabold leading-7">{feedback.prompt}</p>
          <div className={`rounded-xl p-3 text-center text-sm font-extrabold ${feedback.is_correct ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
            {feedback.is_correct
              ? `صح! +${feedback.points} نقطة`
              : feedback.timedOut
                ? 'الوقت خلص — السؤال هيرجعلك تاني'
                : 'مش صح — بص على القاعدة والسؤال هيرجعلك بعد شوية'}
          </div>
          <div className="space-y-2">
            {feedback.options.map((option, index) => {
              const position = index + 1;
              const isCorrect = feedback.correct_option === position;
              const mine = feedback.chosen === position;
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
          {feedback.rule && (
            <p className="rounded-xl bg-gold-50 p-3 text-sm leading-7 text-amber-900">📘 القاعدة: {feedback.rule}</p>
          )}
          {feedback.explanation && feedback.explanation !== feedback.rule && (
            <p className="rounded-xl bg-navy-50 p-3 text-sm leading-7 text-navy/80">{feedback.explanation}</p>
          )}
          <button onClick={next} className="btn-gold w-full">
            {feedback.requeued ? 'السؤال هيرجعلك — كمّل' : 'السؤال اللي بعده'}
          </button>
        </div>
      )}

      {!state && <p className="card text-center text-sm text-navy/60">بنحمّل التحدي…</p>}
    </div>
  );
}
