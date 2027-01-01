"use client";

import { useEffect, useMemo, useState } from 'react';
import type { Exam, ExamBlock, ExamItem, ExamSection } from './exam-data';

type Answer = { choice?: number; text?: string };

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const OPTION_LETTERS = ['أ', 'ب', 'ج', 'د'];

function ar(n: number): string {
  return String(n).split('').map(d => ARABIC_DIGITS[Number(d)] ?? d).join('');
}

function normalize(value: string): string {
  return value
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '') // tashkeel + tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A0-9a-zA-Z ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isCorrect(item: ExamItem, answer: Answer | undefined): boolean {
  if (!answer) return false;
  if (item.qkind === 'mcq' || item.qkind === 'tf') {
    return item.correct !== null && item.correct !== undefined && answer.choice === item.correct;
  }
  if (item.qkind === 'fill') {
    const given = normalize(answer.text ?? '');
    if (!given) return false;
    const accepted = (item.accept ?? []).map(normalize).filter(Boolean);
    return accepted.some(a => a === given || (a.length >= 4 && given.includes(a)));
  }
  return false;
}

function itemCount(section: ExamSection): number {
  return section.blocks.filter(b => b.kind === 'item').length;
}

export default function ExamRunner({ exam }: { exam: Exam }) {
  const [started, setStarted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});

  // معاينة سريعة: ?start=1 يفتح الأسئلة مباشرة (لعرض شاشة الطالب في المعاينة)
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('start=1')) {
      setStarted(true);
    }
  }, []);

  const items = useMemo(
    () =>
      exam.sections
        .filter(s => !s.pending)
        .flatMap(s => s.blocks.filter((b): b is ExamItem => b.kind === 'item')),
    [exam],
  );
  const activeMarks = exam.autoMarks + exam.manualMarks;

  const autoItems = items.filter(i => !i.manual);
  const manualItems = items.filter(i => i.manual);
  const autoScore = autoItems.reduce((sum, i) => sum + (isCorrect(i, answers[i.id]) ? i.points : 0), 0);
  const answeredCount = items.filter(i => {
    const a = answers[i.id];
    return a && ((a.choice !== undefined) || (a.text ?? '').trim().length > 0);
  }).length;
  const percent = exam.autoMarks ? Math.round((autoScore / exam.autoMarks) * 100) : 0;

  function setAnswer(id: string, patch: Answer) {
    setAnswers(prev => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  function renderBlock(block: ExamBlock, sectionIdx: number, blockIdx: number, locked = false) {
    const key = `${sectionIdx}-${blockIdx}`;
    switch (block.kind) {
      case 'passage':
        return (
          <div key={key} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-[15px] leading-9 text-slate-800">
            {block.text}
          </div>
        );
      case 'poem':
        return (
          <div key={key} className="overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/60">
            <table className="w-full text-center text-[15px] leading-9">
              <tbody>
                {block.lines.map((row, i) => (
                  <tr key={i} className="border-b border-amber-200/60 last:border-0">
                    <td className="p-2">{row[0]}</td>
                    <td className="w-8 text-amber-500">•••</td>
                    <td className="p-2">{row[1]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 'stem':
        return <p key={key} className="font-bold text-[#0f2347]">{block.text}</p>;
      case 'divider':
        return (
          <div key={key} className="rounded-xl border-r-4 border-[#c9a24b] bg-amber-50 px-3 py-2 font-bold text-amber-900">
            {block.text}
          </div>
        );
      case 'note':
        return <p key={key} className="text-xs text-slate-500">[{block.text}]</p>;
      case 'item':
        return renderItem(block, locked);
      default:
        return null;
    }
  }

  function renderItem(item: ExamItem, locked = false) {
    const answer = answers[item.id];
    const ok = isCorrect(item, answer);
    return (
      <div key={item.id} className="space-y-2 border-b border-dashed border-slate-200 pb-4 last:border-0">
        <div className="flex flex-wrap items-start gap-2">
          <span className="min-w-6 font-bold text-[#0f2347]">{item.num}</span>
          <p className="flex-1 text-[15px] leading-8 text-slate-900">{item.text}</p>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
            {ar(item.points)} درجة
          </span>
          {locked ? (
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
              معلّق — مش محسوب في الدرجة
            </span>
          ) : (
            item.manual && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                يُصحح يدويًا بواسطة المعلم
              </span>
            )
          )}
        </div>

        {locked && (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-[12px] leading-6 text-slate-600">
            السؤال ده هيتفتح لما يوصل نص الاستماع من المعلم. مش مطلوب منك تجاوب عليه دلوقتي، ودرجته مش محسوبة في النتيجة.
          </p>
        )}

        {!locked && (item.qkind === 'mcq' || item.qkind === 'tf') && (
          <div className={item.qkind === 'tf' ? 'flex gap-2' : 'grid gap-2 sm:grid-cols-2'}>
            {(item.options ?? []).map((opt, i) => {
              const selected = answer?.choice === i;
              const showState = submitted && selected;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={submitted}
                  onClick={() => setAnswer(item.id, { choice: i })}
                  className={[
                    'flex items-center gap-2 rounded-xl border px-3 py-2 text-right text-[14px] transition',
                    selected
                      ? showState
                        ? ok
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                          : 'border-rose-400 bg-rose-50 text-rose-900'
                        : 'border-[#0f2347] bg-[#eef2fa] text-[#0f2347]'
                      : 'border-slate-200 bg-white hover:border-[#c9a24b]',
                  ].join(' ')}
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white text-[12px] font-bold text-[#0f2347] ring-1 ring-slate-300">
                    {item.qkind === 'tf' ? (i === 0 ? '✓' : '✗') : OPTION_LETTERS[i] ?? i + 1}
                  </span>
                  <span className="flex-1">{opt}</span>
                </button>
              );
            })}
          </div>
        )}

        {!locked && item.qkind === 'fill' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={answer?.text ?? ''}
              onChange={e => setAnswer(item.id, { text: e.target.value })}
              disabled={submitted}
              placeholder="اكتب إجابتك هنا"
              className={[
                'w-full max-w-md rounded-xl border px-3 py-2 text-[15px] outline-none',
                submitted
                  ? item.manual
                    ? 'border-amber-300 bg-amber-50'
                    : ok
                      ? 'border-emerald-400 bg-emerald-50'
                      : 'border-rose-300 bg-rose-50'
                  : 'border-slate-300 focus:border-[#0f2347]',
              ].join(' ')}
            />
            {submitted && !item.manual && (
              <span className={`text-xs font-bold ${ok ? 'text-emerald-700' : 'text-rose-700'}`}>
                {ok ? 'إجابة صحيحة' : `الإجابة: ${item.model}`}
              </span>
            )}
          </div>
        )}

        {!locked && item.qkind === 'essay' && (
          <textarea
            value={answer?.text ?? ''}
            onChange={e => setAnswer(item.id, { text: e.target.value })}
            disabled={submitted}
            rows={4}
            placeholder="اكتب إجابتك هنا — هذه الإجابة تُرسل للمعلم للتصحيح اليدوي"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[15px] leading-8 outline-none focus:border-[#0f2347]"
          />
        )}

        {submitted && item.qkind === 'mcq' && !ok && (
          <p className="text-xs font-bold text-rose-700">الإجابة الصحيحة: {item.model}</p>
        )}
      </div>
    );
  }

  return (
    <div dir="rtl" className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <header className="rounded-3xl bg-gradient-to-l from-[#0d2856] via-[#17306a] to-[#1d3f7d] p-6 text-white shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-white/10 ring-2 ring-[#c9a24b]">
              <span className="text-2xl font-black text-[#c9a24b]">A</span>
            </div>
            <div>
              <p className="text-sm font-black tracking-wide">ABASS ACADEMY</p>
              <p className="text-xs text-white/70">أكاديمية عباس — اللغة العربية</p>
            </div>
          </div>
          <div className="text-left text-xs text-white/80">
            <p>{exam.grade}</p>
            <p dir="ltr">{exam.year}</p>
          </div>
        </div>
        <h1 className="mt-5 text-2xl font-black leading-relaxed sm:text-3xl">{exam.title}</h1>
        <p className="mt-1 text-sm text-white/80">مادة: {exam.subject} — الزمن: {exam.time}</p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-white/10 px-3 py-1">{ar(exam.itemCount)} سؤالًا</span>
          <span className="rounded-full bg-white/10 px-3 py-1">الدرجة الكلية: {ar(exam.totalMarks)}</span>
          <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-emerald-100">
            {ar(exam.autoCount)} سؤالًا تُصحح آليًا ({ar(exam.autoMarks)} درجة)
          </span>
          <span className="rounded-full bg-amber-400/20 px-3 py-1 text-amber-100">
            {ar(exam.manualCount)} سؤالًا تُصحح يدويًا ({ar(exam.manualMarks)} درجة)
          </span>
          {exam.pendingCount > 0 && (
            <span className="rounded-full bg-white/15 px-3 py-1 text-white/80">
              {ar(exam.pendingCount)} سؤالًا معلّقًا ({ar(exam.pendingMarks)} درجة)
            </span>
          )}
        </div>
      </header>

      {!started && !submitted && (
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-black text-[#0f2347]">قبل أن تبدأ</h2>
          <ul className="space-y-2 text-sm leading-7 text-slate-700">
            <li>• {ar(exam.autoCount)} سؤالًا (اختيار من متعدد وصح/خطأ وإكمال) تُصحح تلقائيًا وتظهر لك نتيجتها فور التسليم.</li>
            <li>
              • {ar(exam.manualCount)} سؤالًا مقاليًا ({ar(exam.manualMarks)} درجة) <b>لا تُصحح آليًا</b>؛ تُرسل إجابتها إلى المعلم ليصححها بنفسه، ودرجتها لا تظهر في نتيجتك الآلية.
            </li>
            <li>• السؤال المقالي عليه وسم واضح «يُصحح يدويًا بواسطة المعلم» داخل الامتحان.</li>
            <li>• يمكنك التنقل بين الأسئلة، والتسليم مرة واحدة.</li>
            {exam.pendingCount > 0 && (
              <li>
                • {ar(exam.pendingCount)} أسئلة ({ar(exam.pendingMarks)} درجة) في قسم الاستماع <b>معلّقة</b> لحد ما يوصل نص الاستماع،
                ومش محسوبة في النتيجة. الدرجة المتاحة الآن: {ar(activeMarks)} من {ar(exam.totalMarks)}.
              </li>
            )}
          </ul>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-[12px] leading-6 text-slate-600">
            <p className="font-black text-[#0f2347]">ملاحظات للمعلم — تتشال قبل النشر</p>
            <p>• السؤال المتكرر في الورقة الأصلية اتشال (ما سبب معظم الأخطاء التي نقع فيها؟ كان متكرر مرتين)، فالمجموع بقى {ar(exam.totalMarks)} بدل ٩١.</p>
            <p>• إعراب «مصر» في سؤال النحو اتظبط على القاعدة النحوية القياسية: عطف بيان مجرور بالفتحة لأنه ممنوع من الصرف.</p>
            <p>• قسم الاستماع معلّق لحد ما يوصل نص الاستماع من المعلم.</p>
          </div>
          <button
            type="button"
            onClick={() => setStarted(true)}
            className="rounded-2xl bg-[#0f2347] px-8 py-3 text-sm font-black text-white shadow hover:bg-[#17306a]"
          >
            ابدأ الامتحان
          </button>
          <p className="text-[11px] text-slate-400">
            نسخة معاينة للمراجعة — لم تُنشر بعد، والنتائج لا تُحفظ في قاعدة البيانات.
          </p>
        </section>
      )}

      {(started || submitted) && (
        <>
          <div className="sticky top-2 z-10 flex items-center justify-between rounded-2xl border border-slate-200 bg-white/95 px-4 py-2 text-xs font-bold text-[#0f2347] shadow backdrop-blur">
            <span>
              أجبت عن {ar(answeredCount)} من {ar(items.length)}
            </span>
            <span className="h-2 w-40 overflow-hidden rounded-full bg-slate-200">
              <span
                className="block h-full rounded-full bg-[#c9a24b]"
                style={{ width: `${Math.round((answeredCount / items.length) * 100)}%` }}
              />
            </span>
          </div>

          {submitted && (
            <section className="space-y-4 rounded-3xl border-2 border-[#0f2347] bg-white p-6 shadow-lg">
              <h2 className="text-xl font-black text-[#0f2347]">نتيجتك في الأسئلة المصححة آليًا</h2>
              <p className="text-4xl font-black text-[#c9a24b]">
                {ar(autoScore)} / {ar(exam.autoMarks)}
              </p>
              <p className="text-sm text-slate-600">
                النسبة: {ar(percent)}% — وهذه نتيجة الأسئلة الآلية فقط، وليست الدرجة النهائية للامتحان.
              </p>
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-7 text-amber-900">
                <p className="font-black">لم تُصحح آليًا: {ar(manualItems.length)} سؤالًا ({ar(exam.manualMarks)} درجة)</p>
                <p>
                  هذه الأسئلة مقالية، وستُرسل إجاباتك فيها إلى المعلم للتصحيح اليدوي.
                  الدرجة المتاحة الآن = {ar(exam.autoMarks)} (آلية) + {ar(exam.manualMarks)} (يدوية) = {ar(activeMarks)}.
                </p>
                {exam.pendingCount > 0 && (
                  <p>
                    وفيه {ar(exam.pendingCount)} أسئلة في قسم الاستماع ({ar(exam.pendingMarks)} درجة) معلّقة لحد ما يوصل نص الاستماع،
                    فالمجموع الكلي للورقة {ar(exam.totalMarks)}.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => { setAnswers({}); setSubmitted(false); setStarted(false); window.scrollTo({ top: 0 }); }}
                className="rounded-2xl border border-[#0f2347] px-6 py-2 text-sm font-black text-[#0f2347] hover:bg-[#eef2fa]"
              >
                إعادة المحاولة
              </button>
            </section>
          )}

          {exam.sections.map((section, si) => (
            <section key={si} className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div
                className={[
                  'flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2 text-white',
                  section.pending ? 'bg-slate-500' : 'bg-[#0f2347]',
                ].join(' ')}
              >
                <h2 className="text-[15px] font-black">{section.title}</h2>
                <span className="text-[11px] text-white/70">
                  {section.pending ? 'معلّق' : `${ar(itemCount(section))} سؤالًا`}
                </span>
              </div>
              {section.pending && (
                <p className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-[13px] font-bold leading-7 text-slate-700">
                  {section.pendingNote || 'هذا القسم معلّق مؤقتًا ومش محسوب في الدرجة.'}
                </p>
              )}
              {section.hint && <p className="font-bold text-[#0f2347]">{section.hint}</p>}
              {section.blocks.map((b, bi) => renderBlock(b, si, bi, !!section.pending))}
            </section>
          ))}

          {!submitted && (
            <button
              type="button"
              onClick={() => { setSubmitted(true); setStarted(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className="w-full rounded-2xl bg-[#c9a24b] px-8 py-4 text-base font-black text-[#0f2347] shadow hover:bg-[#a8832f] hover:text-white"
            >
              سلّم الامتحان
            </button>
          )}

        </>
      )}
    </div>
  );
}
