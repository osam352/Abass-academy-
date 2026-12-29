'use client';

import { useEffect, useMemo, useState } from 'react';

type StudyType = 'mcq' | 'true_false' | 'fill_blank';
type Question = { id: string; type: StudyType; prompt: string; options: string[]; points: number };
type Stage = { key: 'easy' | 'medium' | 'hard'; title: string; hint: string; questions: Question[] };
type Payload = { lesson: { id: string; title: string; excerpt: string }; stages: Stage[]; total: number };
type Result = { id: string; correct: boolean; expected: string; explanation: string; quote: string };

const STAGE_COLOR: Record<string, string> = {
  easy: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  medium: 'border-amber-200 bg-amber-50 text-amber-900',
  hard: 'border-rose-200 bg-rose-50 text-rose-900',
};

export default function StudyPath({ lessonId }: { lessonId: string }) {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [stageIndex, setStageIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, Result>>({});
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState('');
  const [passed, setPassed] = useState<Record<string, boolean>>({});
  const [mode, setMode] = useState<'path' | 'mistakes' | 'retry' | 'done'>('path');
  const [retryIds, setRetryIds] = useState<string[]>([]);

  const storageKey = `study:${lessonId}`;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`study:${lessonId}`);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.passed) setPassed(saved.passed);
        if (typeof saved?.stageIndex === 'number') setStageIndex(saved.stageIndex);
      }
    } catch { /* تخزين المتصفح مش متاح */ }
  }, [lessonId]);

  useEffect(() => {
    try { window.localStorage.setItem(storageKey, JSON.stringify({ passed, stageIndex })); } catch { /* تجاهل */ }
  }, [passed, stageIndex, storageKey]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const response = await fetch(`/api/study/${lessonId}`, { cache: 'no-store' });
        const body = await response.json().catch(() => null);
        if (!alive) return;
        if (!response.ok || !body?.stages) { setError(String(body?.error ?? 'تعذر تحميل مسار المذاكرة.')); return; }
        setData(body);
      } catch {
        if (alive) setError('تعذر الاتصال بالسيرفر.');
      }
    })();
    return () => { alive = false; };
  }, [lessonId]);

  const allQuestions = useMemo(() => (data ? data.stages.flatMap((stage) => stage.questions) : []), [data]);
  const percent = allQuestions.length ? Math.round((allQuestions.filter((q) => passed[q.id]).length / allQuestions.length) * 100) : 0;
  const stage = data?.stages[stageIndex];
  const wrongIds = useMemo(() => Object.values(results).filter((r) => !r.correct).map((r) => r.id), [results]);
  const retryQuestions = useMemo(() => allQuestions.filter((q) => retryIds.includes(q.id)), [allQuestions, retryIds]);

  const submit = async (ids: string[]) => {
    setChecking(true);
    try {
      const payload: Record<string, string> = {};
      for (const id of ids) if (answers[id]) payload[id] = answers[id];
      const response = await fetch(`/api/study/${lessonId}/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: payload }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(body?.results)) { setNotice(String(body?.error ?? 'تعذر التصحيح. اختر إجابة واحدة على الأقل.')); return; }
      setNotice('');
      const next: Record<string, Result> = { ...results };
      const nextPassed = { ...passed };
      for (const result of body.results as Result[]) {
        next[result.id] = result;
        if (result.correct) nextPassed[result.id] = true;
        else delete nextPassed[result.id];
      }
      setResults(next);
      setPassed(nextPassed);
    } finally {
      setChecking(false);
    }
  };

  const nextStage = () => {
    if (!data) return;
    if (stageIndex + 1 < data.stages.length) { setStageIndex(stageIndex + 1); return; }
    const wrong = allQuestions.filter((q) => results[q.id] && !results[q.id].correct).map((q) => q.id);
    if (wrong.length) { setRetryIds(wrong); setMode('mistakes'); } else { setMode('done'); }
  };

  const restartRetry = () => {
    setRetryIds(wrongIds.length ? wrongIds : retryIds);
    setMode('retry');
  };

  if (error) return <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800">{error}</p>;
  if (!data) return <p className="rounded-xl bg-slate-50 p-4 text-sm font-bold text-slate-600">جاري تحميل مسار المذاكرة…</p>;
  if (!data.total) return <p className="rounded-xl bg-amber-50 p-4 text-sm font-bold text-amber-900">الدرس ده لسه مفيهوش أسئلة معتمدة في البنك.</p>;

  const renderQuestion = (question: Question, index: number) => {
    const result = results[question.id];
    return (
      <article key={question.id} className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <p className="font-bold text-navy">{index + 1}. {question.prompt}</p>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{question.points} درجة</span>
        </div>
        <div className="mt-3 space-y-2">
          {question.type === 'fill_blank' ? (
            <input
              className="input w-full"
              placeholder="اكتب الإجابة"
              value={answers[question.id] ?? ''}
              onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}
            />
          ) : (
            question.options.map((option) => (
              <label key={option} className={`flex cursor-pointer items-center gap-2 rounded-xl border p-2 text-sm ${answers[question.id] === option ? 'border-navy bg-navy-50 font-bold' : 'border-slate-200'}`}>
                <input
                  type="radio"
                  name={question.id}
                  checked={answers[question.id] === option}
                  onChange={() => setAnswers({ ...answers, [question.id]: option })}
                />
                <span>{option}</span>
              </label>
            ))
          )}
        </div>
        {result && (
          <div className={`mt-3 rounded-xl border p-3 text-sm font-bold ${result.correct ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-rose-300 bg-rose-50 text-rose-900'}`}>
            {result.correct ? 'إجابة صحيحة' : `إجابة غير صحيحة — الصح: ${result.expected}`}
            {result.explanation && <p className="mt-1 font-normal text-slate-700">{result.explanation}</p>}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-4">
      <section className="card space-y-2">
        <p className="text-xs font-extrabold tracking-wide text-gold">ABASS ACADEMY</p>
        <h1 className="text-xl font-extrabold text-navy sm:text-2xl">مسار مذاكرة: {data.lesson.title}</h1>
        <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${percent}%` }} />
        </div>
        <p className="text-sm font-bold text-slate-600">إنجازك {percent}% — خلّصت {allQuestions.filter((q) => passed[q.id]).length} من {allQuestions.length} سؤالًا</p>
        {mode === 'path' && stage && (
          <p className="text-sm font-bold text-navy">أنت في مرحلة «{stage.title}» ({stageIndex + 1} من {data.stages.length})</p>
        )}
      </section>

      {notice && <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-bold text-amber-900">{notice}</p>}

      {mode === 'path' && (
        <>
          <section className="card space-y-2">
            <h2 className="text-lg font-extrabold text-navy">١) شرح مختصر</h2>
            <p className="leading-8 text-slate-700">{data.lesson.excerpt}…</p>
          </section>

          {stage && (
            <section className="space-y-3">
              <div className={`rounded-2xl border p-3 text-sm font-bold ${STAGE_COLOR[stage.key]}`}>
                المرحلة {stageIndex + 1}: {stage.title} — {stage.hint} ({stage.questions.length} سؤالًا)
              </div>
              {stage.questions.map((question, index) => renderQuestion(question, index))}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-gold" disabled={checking} onClick={() => submit(stage.questions.map((q) => q.id))}>
                  {checking ? 'جاري التصحيح…' : 'تحقّق من إجاباتي'}
                </button>
                <button type="button" className="btn-ghost" onClick={nextStage}>
                  {stageIndex + 1 < data.stages.length ? 'المرحلة التالية' : 'مراجعة الأخطاء'}
                </button>
              </div>
            </section>
          )}
        </>
      )}

      {mode === 'mistakes' && (
        <section className="space-y-3">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 font-bold text-rose-900">٢) مراجعة الأخطاء — {retryIds.length} سؤالًا</div>
          {retryQuestions.map((question, index) => {
            const result = results[question.id];
            return (
              <article key={question.id} className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm">
                <p className="font-bold text-navy">{index + 1}. {question.prompt}</p>
                <p className="mt-2 text-sm font-bold text-emerald-800">الإجابة الصحيحة: {result?.expected}</p>
                {result?.explanation && <p className="mt-1 text-sm text-slate-700">{result.explanation}</p>}
                {result?.quote && <p className="mt-1 text-xs text-slate-500">من النص: «{result.quote}»</p>}
              </article>
            );
          })}
          <button type="button" className="btn-gold" onClick={restartRetry}>٣) أعد الأسئلة اللي غلطت فيها</button>
        </section>
      )}

      {mode === 'retry' && (
        <section className="space-y-3">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 font-bold text-amber-900">إعادة الأسئلة — {retryQuestions.length} سؤالًا</div>
          {retryQuestions.map((question, index) => renderQuestion(question, index))}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-gold" disabled={checking} onClick={() => submit(retryQuestions.map((q) => q.id))}>
              {checking ? 'جاري التصحيح…' : 'تحقّق من الإجابات'}
            </button>
            <button type="button" className="btn-ghost" onClick={() => { const wrong = retryQuestions.filter((q) => !results[q.id]?.correct).map((q) => q.id); if (wrong.length) { setRetryIds(wrong); setMode('mistakes'); } else setMode('done'); }}>
              خلصت
            </button>
          </div>
        </section>
      )}

      {mode === 'done' && (
        <section className="card space-y-2 text-center">
          <p className="text-3xl">🎉</p>
          <h2 className="text-lg font-extrabold text-navy">خلصت مسار الدرس</h2>
          <p className="text-sm font-bold text-slate-600">إنجازك {percent}%</p>
        </section>
      )}
    </div>
  );
}
