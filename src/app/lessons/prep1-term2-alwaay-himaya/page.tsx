"use client";

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  meta, objectives, warmup, axes, vocab, beauties, values, trueFalse, exercises,
} from './content';

const letters = ['أ', 'ب', 'ج', 'د'];

export default function AlwaayHimayaLesson() {
  const [tfAnswers, setTfAnswers] = useState<Record<number, boolean>>({});
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showReview, setShowReview] = useState(false);

  const answered = Object.keys(answers).length;
  const score = useMemo(
    () => exercises.reduce((total, q, i) => total + (answers[i] === q.answer ? 1 : 0), 0),
    [answers],
  );
  const percent = Math.round((score / exercises.length) * 100);
  const sections = [...new Set(exercises.map((q) => q.section))];

  function finish() {
    setSubmitted(true);
    setStarted(false);
  }

  function restart() {
    setAnswers({});
    setSubmitted(false);
    setShowReview(false);
    setStarted(false);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6" dir="rtl">
      {/* الهوية والترويسة */}
      <div className="rounded-3xl bg-gradient-to-l from-[#0d2856] via-[#17447c] to-[#27618d] p-6 text-white shadow-xl sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="rounded-full border border-[#e8c66e]/60 bg-white/10 px-4 py-2 text-sm font-bold text-[#ffe6a1]">
            {meta.unit}
          </span>
          <span className="text-sm font-bold text-white/80">{meta.term}</span>
        </div>
        <h1 className="mt-5 text-3xl font-black leading-relaxed sm:text-4xl">الوعي حماية</h1>
        <p className="mt-2 text-lg font-bold text-[#ffe6a1]">{meta.grade} · {meta.lesson}</p>
        <p className="mt-4 max-w-2xl leading-8 text-white/90">
          درس كامل على معيار الترم الأول: أهداف، وشرح محلَّل، ومفردات، وجماليات، وقيم، وتدريبات
          واختبار تفاعلي بتصحيح فوري ومراجعة معلَّلة. النص الأصلي في كتاب الوزارة ص {meta.bookPages}.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['المحاور', String(axes.length)],
            ['المفردات', String(vocab.length)],
            ['تدريبات صح/خطأ', String(trueFalse.length)],
            ['أسئلة الاختبار', String(exercises.length)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-white/15 bg-white/10 p-3">
              <div className="text-xs text-white/70">{label}</div>
              <div className="mt-1 text-xl font-black">{value}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-7 text-amber-900">
        <b>حالة الصفحة:</b> {meta.status}. بُنيت على توزيع منهج الترم الثاني ٢٠٢٥/٢٠٢٦ لأن توزيع ٢٠٢٦/٢٠٢٧
        لم يُنشر بعد. الشرح والتدريبات والأسئلة من إعداد ABASS ACADEMY، ونص الوزارة الطويل لا يُنسخ؛
        يُقرأ ويُستمع إليه من الكتاب الرسمي.
      </div>

      {/* الأهداف */}
      <section className="card space-y-3">
        <h2 className="flex items-center gap-3 text-xl font-black text-navy">
          <span className="h-7 w-1.5 rounded-full bg-gold" />
          أهداف الدرس
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {objectives.map((item) => (
            <li key={item} className="rounded-xl bg-slate-50 p-3 leading-7 text-slate-800">
              <span className="ml-2 font-black text-gold">◆</span>
              {item}
            </li>
          ))}
        </ul>
      </section>

      {/* التمهيد */}
      <section className="grid gap-3 sm:grid-cols-2">
        {warmup.map((item) => (
          <article key={item.q} className="card space-y-2">
            <div className="text-sm font-bold text-gold-700">تمهيد</div>
            <h3 className="font-extrabold leading-8 text-navy">{item.q}</h3>
            <details className="rounded-xl bg-slate-50 p-3 text-sm leading-7 text-slate-700">
              <summary className="cursor-pointer font-bold text-navy">إجابة مقترحة</summary>
              <p className="mt-2">{item.hint}</p>
            </details>
          </article>
        ))}
      </section>

      {/* الشرح */}
      {axes.map((axis) => (
        <section key={axis.title} className="card space-y-3">
          <h2 className="flex items-center gap-3 text-xl font-black text-navy">
            <span className="h-7 w-1.5 rounded-full bg-gold" />
            {axis.title}
          </h2>
          <p className="rounded-xl bg-amber-50 p-3 font-extrabold leading-8 text-amber-900">{axis.idea}</p>
          {axis.body.map((paragraph) => (
            <p key={paragraph} className="leading-8 text-slate-800">{paragraph}</p>
          ))}
          {axis.quote && (
            <blockquote className="rounded-xl border-r-4 border-gold bg-slate-50 p-3 font-bold leading-8 text-navy">
              شاهد من النص: {axis.quote}
            </blockquote>
          )}
          {axis.note && (
            <p className="rounded-xl bg-sky-50 p-3 text-sm leading-7 text-sky-900">💡 {axis.note}</p>
          )}
        </section>
      ))}

      {/* المفردات */}
      <section className="card space-y-3">
        <h2 className="flex items-center gap-3 text-xl font-black text-navy">
          <span className="h-7 w-1.5 rounded-full bg-gold" />
          قاموس الدرس
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-right text-sm">
            <thead>
              <tr className="bg-navy text-white">
                <th className="p-3 font-bold">الكلمة</th>
                <th className="p-3 font-bold">المعنى</th>
                <th className="p-3 font-bold">المضاد</th>
              </tr>
            </thead>
            <tbody>
              {vocab.map((row, i) => (
                <tr key={row.word} className={i % 2 ? 'bg-slate-50' : 'bg-white'}>
                  <td className="p-3 font-extrabold text-navy">{row.word}</td>
                  <td className="p-3 leading-7">{row.meaning}</td>
                  <td className="p-3 leading-7 text-slate-600">{row.opposite ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* الجماليات */}
      <section className="card space-y-3">
        <h2 className="flex items-center gap-3 text-xl font-black text-navy">
          <span className="h-7 w-1.5 rounded-full bg-gold" />
          الجماليات والأساليب
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {beauties.map((item) => (
            <article key={item.phrase} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-sm font-bold text-gold-700">{item.kind}</div>
              <p className="mt-1 font-extrabold leading-8 text-navy">{item.phrase}</p>
              <p className="mt-2 text-sm leading-7 text-slate-700">{item.effect}</p>
            </article>
          ))}
        </div>
      </section>

      {/* القيم */}
      <section className="card space-y-3">
        <h2 className="flex items-center gap-3 text-xl font-black text-navy">
          <span className="h-7 w-1.5 rounded-full bg-gold" />
          القيم المستفادة
        </h2>
        <ol className="space-y-2">
          {values.map((value, i) => (
            <li key={value} className="flex gap-3 rounded-xl bg-slate-50 p-3 leading-7">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-navy text-sm font-black text-white">
                {i + 1}
              </span>
              <span>{value}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* تدريب صح/خطأ */}
      <section className="card space-y-3">
        <h2 className="flex items-center gap-3 text-xl font-black text-navy">
          <span className="h-7 w-1.5 rounded-full bg-gold" />
          تدريب ١ — صح أم خطأ
        </h2>
        {trueFalse.map((item, i) => {
          const picked = tfAnswers[i];
          const done = picked !== undefined;
          const correct = done && picked === item.answer;
          return (
            <article key={item.text} className={`rounded-2xl border p-3 ${done ? (correct ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50') : 'border-slate-200 bg-white'}`}>
              <p className="font-extrabold leading-8 text-navy">{i + 1}. {item.text}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTfAnswers((old) => ({ ...old, [i]: true }))}
                  className={`min-h-11 rounded-xl border px-5 py-2 font-bold ${done && picked === true ? 'border-navy bg-navy text-white' : 'border-slate-300 bg-white hover:border-gold'}`}
                >
                  صح ✓
                </button>
                <button
                  type="button"
                  onClick={() => setTfAnswers((old) => ({ ...old, [i]: false }))}
                  className={`min-h-11 rounded-xl border px-5 py-2 font-bold ${done && picked === false ? 'border-navy bg-navy text-white' : 'border-slate-300 bg-white hover:border-gold'}`}
                >
                  خطأ ✗
                </button>
                {done && (
                  <span className={`font-bold ${correct ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {correct ? 'إجابة صحيحة' : `الإجابة الصحيحة: ${item.answer ? 'صح' : 'خطأ'}`}
                  </span>
                )}
              </div>
              {done && <p className="mt-2 rounded-xl bg-white/70 p-3 text-sm leading-7 text-slate-700">💡 {item.why}</p>}
            </article>
          );
        })}
      </section>

      {/* الاختبار التفاعلي */}
      {!started && !submitted && (
        <section className="card space-y-4 text-center">
          <div className="text-5xl">📝</div>
          <h2 className="text-2xl font-black text-navy">تدريب ٢ — اختبر فهمك</h2>
          <p className="leading-8 text-navy/70">
            {exercises.length} سؤالًا في فهم النص وتحليله، والجماليات، واللغويات. التصحيح فوري مع تفسير كل إجابة.
            سجّل الدخول بحساب الطالب حتى تُحفظ نتيجتك في ملفك الدراسي.
          </p>
          <button className="btn-gold w-full sm:w-auto" onClick={() => setStarted(true)}>ابدأ التدريب</button>
        </section>
      )}

      {started && !submitted && (
        <>
          <div className="sticky top-2 z-10 rounded-2xl border border-gold/40 bg-white/95 p-3 shadow-md backdrop-blur">
            <div className="flex items-center justify-between gap-3 text-sm font-bold">
              <span>التقدم: {answered} من {exercises.length}</span>
              <span>{Math.round((answered / exercises.length) * 100)}٪</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(answered / exercises.length) * 100}%` }} />
            </div>
          </div>
          {sections.map((section) => (
            <section key={section} className="space-y-3">
              <h2 className="flex items-center gap-3 text-xl font-black text-navy">
                <span className="h-7 w-1.5 rounded-full bg-gold" />
                {section}
              </h2>
              {exercises.map((q, i) => q.section === section ? (
                <article key={i} className="card space-y-4">
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-navy text-sm font-black text-white">{i + 1}</span>
                    <h3 className="pt-1 font-extrabold leading-8">{q.text}</h3>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((option, j) => (
                      <button
                        key={j}
                        type="button"
                        onClick={() => setAnswers((old) => ({ ...old, [i]: j }))}
                        className={`min-h-12 rounded-xl border px-4 py-3 text-right font-semibold transition ${answers[i] === j ? 'border-gold bg-amber-50 text-navy ring-2 ring-gold/30' : 'border-slate-200 bg-white hover:border-gold/70 hover:bg-amber-50/40'}`}
                      >
                        <span className="ml-2 inline-grid h-7 w-7 place-items-center rounded-lg bg-slate-100 text-sm">{letters[j]}</span>
                        {option}
                      </button>
                    ))}
                  </div>
                </article>
              ) : null)}
            </section>
          ))}
          <div className="card flex flex-col items-center gap-3 text-center">
            <p className="font-bold">أجبت عن {answered} سؤالًا من أصل {exercises.length}.</p>
            <button disabled={answered !== exercises.length} onClick={finish} className="btn w-full sm:w-auto">
              {answered === exercises.length ? 'إنهاء التدريب وعرض النتيجة' : 'أجب عن جميع الأسئلة للإنهاء'}
            </button>
          </div>
        </>
      )}

      {submitted && (
        <>
          <section className="card text-center">
            <div className="text-5xl">{percent >= 85 ? '🏆' : percent >= 65 ? '⭐' : '📚'}</div>
            <p className="mt-3 text-sm font-bold text-gold-700">نتيجتك في درس «الوعي حماية»</p>
            <div className="my-2 text-5xl font-black text-navy">
              {score}<span className="text-2xl text-slate-400"> / {exercises.length}</span>
            </div>
            <p className="text-lg font-extrabold">
              {percent >= 85 ? 'ممتاز! فهمت النص وأساليبه' : percent >= 65 ? 'جيد جدًا، راجع الأخطاء وواصل' : 'بداية جيدة؛ أعد قراءة الشرح ثم حاول مرة أخرى'}
            </p>
            <p className="mt-2 text-slate-600">النسبة المئوية: {percent}٪ · الصحيح: {score} · للمراجعة: {exercises.length - score}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button className="btn" onClick={() => setShowReview((v) => !v)}>
                {showReview ? 'إخفاء المراجعة' : 'مراجعة الإجابات والتفسيرات'}
              </button>
              <button className="btn-gold" onClick={restart}>إعادة التدريب</button>
            </div>
            <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-7 text-amber-900">
              النتيجة معروضة هنا فقط. حفظها في سجل نتائج الطالب يبدأ بعد تسجيل الدرس واختباره في قاعدة بيانات المنصة.
            </p>
          </section>
          {showReview && (
            <section className="space-y-3">
              <h2 className="text-xl font-black text-navy">مراجعة الإجابات</h2>
              {exercises.map((q, i) => (
                <article key={i} className={`card border-r-4 ${answers[i] === q.answer ? 'border-r-emerald-500' : 'border-r-rose-500'} space-y-2`}>
                  <div className="font-extrabold">{i + 1}. {q.text}</div>
                  <p className={answers[i] === q.answer ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>
                    إجابتك: {q.options[answers[i]]}
                  </p>
                  {answers[i] !== q.answer && <p className="font-bold text-emerald-700">الإجابة الصحيحة: {q.options[q.answer]}</p>}
                  <p className="rounded-xl bg-slate-50 p-3 leading-7 text-slate-700">💡 {q.explanation}</p>
                </article>
              ))}
            </section>
          )}
        </>
      )}

      <footer className="rounded-2xl border border-gold/40 bg-[#fffaf0] p-5 text-center">
        <div className="font-black text-navy">ABASS ACADEMY</div>
        <div className="mt-1 text-sm font-bold text-slate-600">الأستاذ أسامة عباس · معلم خبير لغة عربية</div>
        <div className="mt-3 flex flex-wrap justify-center gap-4 text-sm">
          <Link href="/courses" className="font-bold text-navy underline">العودة إلى الكورسات</Link>
          <Link href="/" className="font-bold text-navy underline">الصفحة الرئيسية</Link>
        </div>
      </footer>
    </div>
  );
}
