'use client';

import { useMemo, useState } from 'react';
import { LEVELS, type StudyPathContent, type StudyQuestion } from '@/content/study-paths/types';

type StepKey = 'text' | 'explain' | 'example' | 'practice' | 'quiz';

const STEPS: { key: StepKey; label: string; icon: string }[] = [
  { key: 'text', label: 'النص', icon: '📖' },
  { key: 'explain', label: 'الشرح', icon: '💡' },
  { key: 'example', label: 'مثال محلول', icon: '✍️' },
  { key: 'practice', label: 'تدريب', icon: '🎯' },
  { key: 'quiz', label: 'اختبار قصير', icon: '📝' },
];

const LETTERS = ['أ', 'ب', 'ج', 'د'];

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/20" role="presentation">
      <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${value}%` }} />
    </div>
  );
}

function QuestionBlock({
  question,
  index,
  selected,
  revealed,
  onSelect,
}: {
  question: StudyQuestion;
  index: number;
  selected: number | undefined;
  revealed: boolean;
  onSelect: (optionIndex: number) => void;
}) {
  const answered = selected !== undefined;
  const correct = answered && selected === question.answer;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-slate-500">سؤال {index + 1}</span>
        <span className="rounded-full bg-navy/5 px-2.5 py-1 text-[11px] font-extrabold text-navy">{question.level}</span>
      </div>
      <h3 className="text-base font-extrabold leading-8 text-slate-900">{question.prompt}</h3>
      <div className="mt-3 grid gap-2">
        {question.options.map((option, optionIndex) => {
          const isSelected = selected === optionIndex;
          const isRight = revealed && optionIndex === question.answer;
          const isWrongPick = revealed && isSelected && !correct;
          const base = 'rounded-xl border px-3 py-3 text-right text-sm font-bold leading-7 transition';
          const tone = isRight
            ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
            : isWrongPick
              ? 'border-rose-400 bg-rose-50 text-rose-900'
              : isSelected
                ? 'border-navy bg-navy/5 text-navy'
                : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-gold hover:bg-gold-50';
          return (
            <button
              key={optionIndex}
              type="button"
              disabled={revealed}
              onClick={() => onSelect(optionIndex)}
              className={`${base} ${tone} disabled:cursor-default`}
            >
              <span className="ml-1 font-black">{LETTERS[optionIndex] ?? optionIndex + 1}.</span> {option}
            </button>
          );
        })}
      </div>
      {revealed && (
        <div
          className={`mt-3 rounded-xl p-3 text-sm leading-7 ${
            correct ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'
          }`}
        >
          <strong className="block">{correct ? '✓ إجابة صحيحة' : '✗ الإجابة الصحيحة: ' + question.options[question.answer]}</strong>
          <span>{question.explanation}</span>
          <span className="mt-2 block text-[11px] font-bold text-slate-500">من الدرس: {question.source}</span>
        </div>
      )}
    </article>
  );
}

export function StudyPath({ content }: { content: StudyPathContent }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, number>>({});
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const practice = useMemo(() => content.questions.filter(q => q.mode === 'practice'), [content.questions]);
  const quiz = useMemo(() => content.questions.filter(q => q.mode === 'quiz'), [content.questions]);
  const bankByLevel = useMemo(
    () => LEVELS.map(level => ({ level, items: content.questions.filter(q => q.level === level) })),
    [content.questions],
  );

  const practiceDone = practice.length > 0 && practice.every(q => practiceAnswers[q.id] !== undefined);
  const practiceScore = practice.filter(q => practiceAnswers[q.id] === q.answer).length;
  const quizScore = quiz.filter(q => quizAnswers[q.id] === q.answer).length;

  const step = STEPS[stepIndex];
  const progress = Math.round(((stepIndex + 1) / STEPS.length) * 100);

  return (
    <section dir="rtl" className="overflow-hidden rounded-3xl border border-gold/50 bg-white shadow-sm">
      <header className="bg-navy px-4 py-4 text-white sm:px-5">
        <p className="text-[11px] font-extrabold tracking-wide text-gold">ABASS ACADEMY · مسار المذاكرة</p>
        <h2 className="mt-1 text-xl font-black leading-8">{content.lessonTitle}</h2>
        <div className="mt-1 flex items-center justify-between text-xs font-bold text-white/80">
          <span>الخطوة {stepIndex + 1} من {STEPS.length}</span>
          <span>{content.grade}</span>
        </div>
        <ProgressBar value={progress} />
      </header>

      <nav className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-3" aria-label="خطوات المسار">
        {STEPS.map((item, index) => {
          const active = index === stepIndex;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setStepIndex(index)}
              aria-current={active ? 'step' : undefined}
              className={`flex-none rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                active
                  ? 'border-navy bg-navy text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-gold hover:text-navy'
              }`}
            >
              <span className="ml-1">{item.icon}</span>
              {index + 1}. {item.label}
            </button>
          );
        })}
      </nav>

      <div className="space-y-4 px-4 py-4 sm:px-5">
        {step.key === 'text' && (
          <div className="space-y-3">
            <h3 className="text-lg font-black text-navy">{content.passage.heading}</h3>
            <p className="rounded-xl bg-gold-50 px-3 py-2 text-xs font-bold leading-6 text-navy">
              اقرأ النص مرة واحدة بهدوء، ثم انتقل إلى الشرح.
            </p>
            {content.passage.paragraphs.map((paragraph, index) => (
              <p key={index} className="text-[17px] leading-9 text-slate-800">
                {paragraph}
              </p>
            ))}
          </div>
        )}

        {step.key === 'explain' && (
          <div className="space-y-4">
            {content.explain.blocks.map((block, index) => (
              <div key={index} className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="text-base font-black text-navy">{block.heading}</h3>
                {block.body && <p className="mt-2 text-sm leading-8 text-slate-800">{block.body}</p>}
                {block.points && (
                  <ul className="mt-2 space-y-2">
                    {block.points.map((point, pointIndex) => (
                      <li key={pointIndex} className="flex gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm leading-7 text-slate-800">
                        <span className="font-black text-emerald-700">✓</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {block.pairs && (
                  <ul className="mt-2 space-y-2">
                    {block.pairs.map((pair, pairIndex) => (
                      <li key={pairIndex} className="rounded-xl border border-slate-200 p-2 text-sm leading-7">
                        <div className="text-rose-800"><strong>✗ </strong>{pair.wrong}</div>
                        <div className="mt-1 text-emerald-800"><strong>✓ </strong>{pair.right}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            <div className="rounded-2xl border border-gold/50 bg-gold-50 p-4">
              <h3 className="text-base font-black text-navy">المفردات</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {content.explain.vocabulary.map(item => (
                  <div key={item.word} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm">
                    <span className="font-extrabold text-navy">{item.word}</span>
                    <span className="text-slate-700">{item.meaning}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {step.key === 'example' && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-gold/50 bg-gold-50 p-4">
              <p className="text-[11px] font-extrabold text-gold-600">السؤال</p>
              <p className="mt-1 text-base font-extrabold leading-8 text-navy">{content.workedExample.question}</p>
            </div>
            <ol className="space-y-2">
              {content.workedExample.steps.map((item, index) => (
                <li key={index} className="rounded-2xl border border-slate-200 bg-white p-3">
                  <span className="text-xs font-black text-gold-600">{item.label}</span>
                  <p className="mt-1 text-sm leading-8 text-slate-800">{item.text}</p>
                </li>
              ))}
            </ol>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-[11px] font-extrabold text-emerald-800">الإجابة</p>
              <p className="mt-1 text-sm font-bold leading-8 text-emerald-950">{content.workedExample.answer}</p>
              <p className="mt-2 text-[11px] font-bold text-emerald-900/70">من الدرس: {content.workedExample.source}</p>
            </div>
          </div>
        )}

        {step.key === 'practice' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-sky-50 px-3 py-2 text-xs font-extrabold text-sky-900">
              <span>تصحيح فوري وشرح بعد كل إجابة</span>
              <span>{Object.keys(practiceAnswers).length} / {practice.length}</span>
            </div>
            {practice.map((question, index) => (
              <QuestionBlock
                key={question.id}
                question={question}
                index={index}
                selected={practiceAnswers[question.id]}
                revealed={practiceAnswers[question.id] !== undefined}
                onSelect={optionIndex =>
                  setPracticeAnswers(current => (current[question.id] !== undefined ? current : { ...current, [question.id]: optionIndex }))
                }
              />
            ))}
            {practiceDone && (
              <div className="rounded-2xl border border-gold/50 bg-gold-50 p-4 text-center">
                <p className="text-lg font-black text-navy">نتيجتك: {practiceScore} من {practice.length}</p>
                <p className="mt-1 text-sm font-bold text-navy/80">
                  {practiceScore === practice.length ? 'ممتاز، أتقنت آداب الدرس.' : 'راجع الشرح ثم أعد التدريب.'}
                </p>
                <button type="button" onClick={() => setPracticeAnswers({})} className="btn mt-3">
                  إعادة التدريب
                </button>
              </div>
            )}
          </div>
        )}

        {step.key === 'quiz' && (
          <div className="space-y-3">
            <div className="rounded-xl bg-sky-50 px-3 py-2 text-xs font-extrabold text-sky-900">
              {quiz.length} أسئلة · لا يظهر التصحيح إلا بعد التسليم
            </div>
            {quiz.map((question, index) => (
              <QuestionBlock
                key={question.id}
                question={question}
                index={index}
                selected={quizAnswers[question.id]}
                revealed={quizSubmitted}
                onSelect={optionIndex =>
                  setQuizAnswers(current => (quizSubmitted ? current : { ...current, [question.id]: optionIndex }))
                }
              />
            ))}
            {!quizSubmitted ? (
              <button
                type="button"
                disabled={Object.keys(quizAnswers).length !== quiz.length}
                onClick={() => setQuizSubmitted(true)}
                className="btn-gold w-full"
              >
                سلّم الاختبار
              </button>
            ) : (
              <div className="rounded-2xl border border-gold/50 bg-gold-50 p-4 text-center">
                <p className="text-lg font-black text-navy">نتيجتك: {quizScore} من {quiz.length}</p>
                <p className="mt-1 text-sm font-bold text-navy/80">
                  {quizScore === quiz.length ? 'ممتاز! أتقنت الدرس.' : 'اقرأ الشرح تحت كل سؤال ثم أعد الاختبار.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuizAnswers({});
                    setQuizSubmitted(false);
                  }}
                  className="btn mt-3"
                >
                  إعادة الاختبار
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">
        <button
          type="button"
          disabled={stepIndex === 0}
          onClick={() => setStepIndex(current => Math.max(0, current - 1))}
          className="btn-ghost text-sm disabled:opacity-40"
        >
          السابق
        </button>
        <span className="text-xs font-bold text-slate-500">{step.label}</span>
        <button
          type="button"
          disabled={stepIndex === STEPS.length - 1}
          onClick={() => setStepIndex(current => Math.min(STEPS.length - 1, current + 1))}
          className="btn-gold text-sm disabled:opacity-40"
        >
          التالي
        </button>
      </div>

      <details className="border-t border-slate-200 bg-white">
        <summary className="cursor-pointer px-4 py-3 text-sm font-extrabold text-navy">
          بنك أسئلة الدرس ({content.questions.length} سؤالًا بشرح الإجابة)
        </summary>
        <div className="space-y-4 px-4 pb-4">
          {bankByLevel.map(group => (
            <div key={group.level} className="space-y-2">
              <h3 className="text-sm font-black text-gold-600">{group.level} ({group.items.length})</h3>
              {group.items.map(question => (
                <details key={question.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <summary className="cursor-pointer text-sm font-bold leading-7 text-slate-800">{question.prompt}</summary>
                  <p className="mt-2 text-sm font-extrabold text-emerald-800">الإجابة: {question.options[question.answer]}</p>
                  <p className="mt-1 text-sm leading-7 text-slate-700">{question.explanation}</p>
                  <p className="mt-1 text-[11px] font-bold text-slate-500">من الدرس: {question.source}</p>
                </details>
              ))}
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
