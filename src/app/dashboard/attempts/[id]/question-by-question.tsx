'use client';

import { useMemo, useState } from 'react';

type Option = { id: string; label: string; position: number };
type Question = { id: string; type: string; prompt: string; question_options?: Option[] };
type Props = {
  attemptId: string;
  questions: Question[];
  submitAction: (formData: FormData) => void | Promise<void>;
};

function stableOrder(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export default function QuestionByQuestion({ attemptId, questions, submitAction }: Props) {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const ordered = useMemo(() => questions.map((question) => ({
    ...question,
    question_options: [...(question.question_options ?? [])].sort((a, b) => {
      const aOrder = stableOrder(`${attemptId}:${question.id}:${a.id}`);
      const bOrder = stableOrder(`${attemptId}:${question.id}:${b.id}`);
      return aOrder - bOrder || a.id.localeCompare(b.id);
    })
  })), [questions]);
  const question = ordered[current];

  if (!question) {
    return <div className="card" role="status">لا توجد أسئلة محفوظة لهذه المحاولة.</div>;
  }

  const isChoice = ['mcq', 'true_false', 'parse'].includes(question.type);
  const answered = Boolean(answers[question.id]?.trim());

  return (
    <form action={submitAction} className="space-y-4" dir="rtl">
      <input type="hidden" name="id" value={attemptId} />
      {ordered.map((item) => {
        const value = answers[item.id];
        if (!value) return null;
        const choice = ['mcq', 'true_false', 'parse'].includes(item.type);
        return <input key={item.id} type="hidden" name={choice ? `o_${item.id}` : `t_${item.id}`} value={value} />;
      })}
      <div className="card space-y-3">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-bold text-amber-700">السؤال {current + 1} من {ordered.length}</span>
          <span className="text-slate-500">{Math.round(((current + 1) / ordered.length) * 100)}٪</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100" aria-label="تقدم الاختبار">
          <div className="h-full rounded-full bg-blue-700 transition-all" style={{ width: `${((current + 1) / ordered.length) * 100}%` }} />
        </div>
        <p className="text-xs font-bold text-slate-500">{question.type === 'mcq' ? 'اختيار من متعدد' : question.type === 'true_false' ? 'صح أم خطأ' : question.type === 'parse' ? 'إعراب' : 'إجابة كتابية'}</p>
        <h2 className="text-lg font-extrabold leading-8">{question.prompt}</h2>
        {isChoice ? (
          <fieldset className="space-y-2">
            <legend className="sr-only">اختر الإجابة</legend>
            {question.question_options?.map((option) => (
              <label key={option.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 hover:border-blue-400">
                <input
                  type="radio"
                  name={`visible_${question.id}`}
                  value={option.id}
                  checked={answers[question.id] === option.id}
                  onChange={() => setAnswers((previous) => ({ ...previous, [question.id]: option.id }))}
                  className="h-5 w-5"
                />
                <span>{option.label}</span>
              </label>
            ))}
          </fieldset>
        ) : (
          <label className="block">
            <span className="mb-2 block text-sm font-bold">اكتب إجابتك</span>
            <textarea
              value={answers[question.id] ?? ''}
              onChange={(event) => setAnswers((previous) => ({ ...previous, [question.id]: event.target.value }))}
              rows={4}
              maxLength={1000}
              className="input w-full"
              placeholder="اكتب الإجابة هنا..."
            />
          </label>
        )}
        <p className="text-xs text-slate-500">{answered ? 'تم حفظ إجابتك مؤقتًا في هذه الصفحة.' : 'لم تُسجّل إجابة لهذا السؤال بعد.'}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="btn-ghost" disabled={current === 0} onClick={() => setCurrent((value) => Math.max(0, value - 1))}>السابق</button>
        {current < ordered.length - 1 ? (
          <button type="button" className="btn" onClick={() => setCurrent((value) => Math.min(ordered.length - 1, value + 1))}>السؤال التالي</button>
        ) : (
          <button type="submit" className="btn-gold">تسليم الاختبار</button>
        )}
      </div>
      <p className="text-center text-xs text-slate-500">يمكنك الرجوع للأسئلة السابقة قبل التسليم. لن تُرسل الإجابات إلا عند الضغط على «تسليم الاختبار».</p>
    </form>
  );
}
