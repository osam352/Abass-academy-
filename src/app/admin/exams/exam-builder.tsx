'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

type Lesson = { id: string; title: string; course: string; grade: string | null; unit: string | null };
type Question = {
  type: 'mcq' | 'true_false' | 'fill_blank';
  prompt: string;
  options: string[];
  correct_option_position?: number;
  accepted_answers?: string[];
  points: number;
  difficulty: string;
  skill: string;
  explanation: string;
};

const TYPE_LABEL: Record<string, string> = { mcq: 'اختيار من متعدد', true_false: 'صح وخطأ', fill_blank: 'إكمال فراغ' };

const correctText = (q: Question) =>
  q.type === 'mcq' ? q.options[(q.correct_option_position ?? 1) - 1] ?? '—' : q.type === 'true_false' ? ((q.correct_option_position ?? 1) === 1 ? 'صح' : 'خطأ') : (q.accepted_answers ?? []).join(' / ');

export default function ExamBuilder({ lessons }: { lessons: Lesson[] }) {
  const [lessonId, setLessonId] = useState('');
  const [count, setCount] = useState(10);
  const [mcq, setMcq] = useState(5);
  const [tf, setTf] = useState(3);
  const [difficulty, setDifficulty] = useState('مختلط');
  const [minutes, setMinutes] = useState(45);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [lessonLabel, setLessonLabel] = useState('');
  const [model, setModel] = useState('');
  const [published, setPublished] = useState<{ quizId: string; count: number } | null>(null);

  const fill = Math.max(0, count - mcq - tf);
  const totalMarks = useMemo(() => questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0), [questions]);
  const selected = lessons.find((l) => l.id === lessonId);

  const grouped = useMemo(() => {
    const map = new Map<string, Lesson[]>();
    for (const l of lessons) {
      const key = l.course || 'بدون كورس';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(l);
    }
    return Array.from(map.entries());
  }, [lessons]);

  const keyJson = useMemo(
    () =>
      JSON.stringify(
        {
          lesson: lessonLabel,
          total_marks: totalMarks,
          questions: questions.map((q, i) => ({
            number: i + 1,
            type: q.type,
            prompt: q.prompt,
            correct: correctText(q),
            accepted_answers: q.accepted_answers ?? [],
            points: q.points,
            difficulty: q.difficulty,
            skill: q.skill,
            explanation: q.explanation,
          })),
        },
        null,
        2,
      ),
    [questions, totalMarks, lessonLabel],
  );

  async function generate() {
    setError('');
    setPublished(null);
    if (!lessonId) {
      setError('اختر الدرس الأول.');
      return;
    }
    if (mcq + tf > count) {
      setError('مجموع الاختيار وصح/خطأ أكبر من عدد الأسئلة.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/admin/exams/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lessonId, count, mcq, tf, difficulty }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setError(data?.error || 'تعذر توليد الامتحان.');
        setQuestions([]);
        return;
      }
      setQuestions(data.questions as Question[]);
      setLessonLabel(`${data.lesson?.title ?? ''} — ${data.lesson?.grade ?? ''}`.trim());
      setModel(String(data.model ?? ''));
      if (!title) setTitle(`امتحان: ${data.lesson?.title ?? 'الدرس'}`);
    } catch {
      setError('تعذر الاتصال بخدمة التوليد.');
    } finally {
      setLoading(false);
    }
  }

  async function publish() {
    setError('');
    if (!questions.length) return;
    if (title.trim().length < 2) {
      setError('اكتب عنوان الامتحان.');
      return;
    }
    setPublishing(true);
    try {
      const res = await fetch('/api/admin/exams/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lessonId, title: title.trim(), minutes, questions }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setError(data?.error || 'تعذر نشر الامتحان.');
        return;
      }
      setPublished({ quizId: data.quizId, count: data.count });
    } catch {
      setError('تعذر الاتصال بخدمة النشر.');
    } finally {
      setPublishing(false);
    }
  }

  const num = (setter: (v: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => setter(Number(e.target.value));

  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-navy">١. إعداد الامتحان</h2>
          <span className="text-xs text-slate-500">{lessons.length} درسًا متاحًا من دروس المنصة</span>
        </div>
        <label className="grid gap-1 text-sm font-semibold">
          الدرس
          <select value={lessonId} onChange={(e) => setLessonId(e.target.value)} className="input">
            <option value="">اختر الدرس…</option>
            {grouped.map(([course, items]) => (
              <optgroup key={course} label={course}>
                {items.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                    {l.unit ? ` — ${l.unit}` : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1 text-sm font-semibold">
            عدد الأسئلة
            <input type="number" min={3} max={25} value={count} onChange={num(setCount)} className="input" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            اختيار من متعدد
            <input type="number" min={0} max={count} value={mcq} onChange={num(setMcq)} className="input" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            صح وخطأ
            <input type="number" min={0} max={count} value={tf} onChange={num(setTf)} className="input" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            إكمال فراغ (تلقائي)
            <input type="number" value={fill} readOnly className="input bg-slate-50" />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid gap-1 text-sm font-semibold">
            الصعوبة
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="input">
              {['مختلط', 'سهل', 'متوسط', 'صعب'].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            عنوان الامتحان
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="امتحان: …" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            المدة بالدقائق
            <input type="number" min={1} max={300} value={minutes} onChange={num(setMinutes)} className="input" />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={generate} disabled={loading} className="btn-gold disabled:opacity-60">
            {loading ? 'جاري التوليد…' : 'ولّد الامتحان'}
          </button>
          {selected ? <span className="text-xs text-slate-500">الصف: {selected.grade ?? '—'}</span> : null}
          {model ? <span className="text-xs text-slate-400">الموديل: {model}</span> : null}
        </div>
        {error ? <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-800">{error}</div> : null}
        {published ? (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">
            تم إنشاء الاختبار كمسودة ({published.count} سؤالًا).{' '}
            <Link href={`/admin/quizzes/${published.quizId}`} className="underline">
              افتح الاختبار للمراجعة والنشر
            </Link>
          </div>
        ) : null}
      </section>

      {questions.length ? (
        <>
          <section className="card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-navy">٢. الأسئلة</h2>
              <span className="text-xs text-slate-500">
                {questions.length} سؤالًا · {totalMarks} درجة
              </span>
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[720px] text-right text-sm">
                <thead>
                  <tr className="border-b bg-slate-50">
                    <th className="p-2">#</th>
                    <th className="p-2">النوع</th>
                    <th className="p-2">نص السؤال</th>
                    <th className="p-2">الخيارات</th>
                    <th className="p-2">الإجابة الصحيحة</th>
                    <th className="p-2">الدرجة</th>
                    <th className="p-2">الصعوبة</th>
                    <th className="p-2">المهارة</th>
                  </tr>
                </thead>
                <tbody>
                  {questions.map((q, i) => (
                    <tr key={i} className="border-b last:border-0 align-top">
                      <td className="p-2 font-bold">{i + 1}</td>
                      <td className="p-2">{TYPE_LABEL[q.type]}</td>
                      <td className="p-2">{q.prompt}</td>
                      <td className="p-2 text-slate-600">{q.options.length ? q.options.map((o, j) => `${'أبجد'[j] ?? j + 1}) ${o}`).join(' · ') : '—'}</td>
                      <td className="p-2 font-bold text-emerald-800">{correctText(q)}</td>
                      <td className="p-2">{q.points}</td>
                      <td className="p-2">{q.difficulty}</td>
                      <td className="p-2 text-slate-600">{q.skill}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 md:hidden">
              {questions.map((q, i) => (
                <div key={i} className="rounded-xl border border-navy/10 bg-white p-3">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="font-extrabold text-navy">سؤال {i + 1}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5">{TYPE_LABEL[q.type]}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5">الدرجة {q.points}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5">{q.difficulty}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5">{q.skill}</span>
                  </div>
                  <p className="mt-2 font-bold leading-7">{q.prompt}</p>
                  {q.options.length ? (
                    <ul className="mt-1 space-y-1 text-sm text-slate-700">
                      {q.options.map((o, j) => (
                        <li key={j}>
                          {'أبجد'[j] ?? j + 1}) {o}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-900">الإجابة الصحيحة: {correctText(q)}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="card space-y-2">
            <h2 className="text-lg font-extrabold text-navy">٣. مفتاح الإجابات (JSON)</h2>
            <textarea readOnly value={keyJson} rows={10} className="input font-mono text-xs" dir="ltr" />
          </section>

          <section className="card space-y-2">
            <h2 className="text-lg font-extrabold text-navy">٤. النشر للطلاب</h2>
            <p className="text-sm text-slate-600">
              النشر بينشئ الاختبار على نظام الاختبارات الموجود كمسودة مربوطة بالدرس، وبعدها تنشره من شاشة الاختبار نفسها.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={publish} disabled={publishing} className="btn disabled:opacity-60">
                {publishing ? 'جاري الإنشاء…' : 'أنشئ الاختبار كمسودة'}
              </button>
              <span className="text-xs text-slate-500">الحالة بعد الإنشاء: مسودة — لا يظهر للطلاب حتى تنشره.</span>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
