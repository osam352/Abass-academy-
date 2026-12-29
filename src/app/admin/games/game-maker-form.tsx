'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { GRADE_GROUPS } from '@/lib/ar';
import { GAME_KINDS, type GameKind } from '@/lib/games/types';
import type { LessonReady } from '@/lib/battle/store';

const DEFAULT_GRADE = 'الصف الثالث الإعدادي';

type Parsed = { prompt: string; options: string[]; correct: number; explanation: string; hint: string };

/** كل سطر: السؤال | اختيار | اختيار | اختيار | اختيار | رقم الإجابة الصح | القاعدة أو السبب | التلميح */
export function parseQuestions(text: string): { questions: Parsed[]; errors: string[] } {
  const questions: Parsed[] = [];
  const errors: string[] = [];
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .forEach((line, index) => {
      const parts = line.split('|').map((part) => part.trim());
      const prompt = parts[0] ?? '';
      const correctIndex = parts.findIndex((part, i) => i > 0 && /^\*?\d+$/.test(part));
      if (prompt.length < 2) {
        errors.push(`سطر ${index + 1}: السؤال فاضي.`);
        return;
      }
      if (correctIndex < 2) {
        errors.push(`سطر ${index + 1}: لازم اختيارين على الأقل ورقم الإجابة الصح.`);
        return;
      }
      const options = parts.slice(1, correctIndex);
      const correct = Number(parts[correctIndex].replace('*', ''));
      if (options.length < 2) {
        errors.push(`سطر ${index + 1}: محتاج اختيارين على الأقل.`);
        return;
      }
      if (!Number.isInteger(correct) || correct < 1 || correct > options.length) {
        errors.push(`سطر ${index + 1}: رقم الإجابة الصح لازم يكون من ١ إلى ${options.length}.`);
        return;
      }
      const rest = parts.slice(correctIndex + 1);
      questions.push({ prompt, options, correct, explanation: rest[0] ?? '', hint: rest[1] ?? '' });
    });
  return { questions, errors };
}

export default function GameMakerForm({ lessons }: { lessons: LessonReady[] }) {
  const router = useRouter();
  const grades = GRADE_GROUPS.flatMap((group) => [...group.grades]);
  const [kind, setKind] = useState<GameKind>('team');
  const [source, setSource] = useState<'bank' | 'custom'>('bank');
  const [grade, setGrade] = useState(DEFAULT_GRADE);
  const [picked, setPicked] = useState<string[]>([]);
  const [count, setCount] = useState(10);
  const [seconds, setSeconds] = useState(25);
  const [title, setTitle] = useState('');
  const [includeDrafts, setIncludeDrafts] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const gradeLessons = useMemo(() => lessons.filter((lesson) => lesson.grade === grade), [lessons, grade]);
  const readyInGrade = useMemo(() => gradeLessons.reduce((sum, lesson) => sum + lesson.ready, 0), [gradeLessons]);
  const parsed = useMemo(() => parseQuestions(text), [text]);

  const toggle = (id: string) => setPicked((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));

  async function create() {
    setBusy(true);
    setError('');
    try {
      const payload: any = {
        action: 'create',
        kind,
        source,
        grade,
        title,
        seconds,
        count,
        include_drafts: includeDrafts,
        lesson_ids: picked,
      };
      if (source === 'custom') {
        if (parsed.errors.length) {
          setError(parsed.errors[0]);
          return;
        }
        if (!parsed.questions.length) {
          setError('الصق الأسئلة الأول (كل سطر سؤال كامل).');
          return;
        }
        payload.questions = parsed.questions;
      }
      const res = await fetch('/api/games/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error ?? 'تعذر إنشاء اللعبة.');
        return;
      }
      router.push(`/admin/games/${json.game.code}`);
    } catch {
      setError('مشكلة في الاتصال، جرّب تاني.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-5">
      <div>
        <h2 className="text-lg font-extrabold">لعبة جديدة</h2>
        <p className="text-sm text-navy/60">اختار النوع، وحدد الأسئلة من البنك أو الصقها، وهتطلعلك لعبة بكود يدخل بيه الطلبة.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {(Object.keys(GAME_KINDS) as GameKind[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setKind(key)}
            className={`rounded-2xl border-2 p-4 text-right transition ${kind === key ? 'border-gold bg-gold-50' : 'border-navy/10 bg-white hover:border-navy/20'}`}
          >
            <p className="text-2xl">{GAME_KINDS[key].icon}</p>
            <p className="mt-1 font-extrabold">{GAME_KINDS[key].label}</p>
            <p className="mt-1 text-xs leading-5 text-navy/60">{GAME_KINDS[key].hint}</p>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 rounded-xl bg-navy-50 p-2">
        {([['bank', 'من بنك الأسئلة'], ['custom', 'أسئلة ألصقها بنفسي']] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSource(key)}
            className={`rounded-lg px-4 py-2 text-sm font-bold ${source === key ? 'bg-navy text-white' : 'text-navy/70'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="label">الصف</span>
          <select className="input" value={grade} onChange={(e) => { setGrade(e.target.value); setPicked([]); }}>
            {grades.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="label">عدد الأسئلة</span>
          <select className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>
            {[5, 8, 10, 12, 15, 20, 30].map((n) => <option key={n} value={n}>{n} سؤال</option>)}
          </select>
        </label>
        <label className="block">
          <span className="label">{kind === 'solo' ? 'وقت السؤال' : 'وقت السؤال في الفرق'}</span>
          <select className="input" value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
            {[15, 20, 25, 30, 45, 60, 90].map((n) => <option key={n} value={n}>{n} ثانية</option>)}
          </select>
        </label>
      </div>

      <label className="block">
        <span className="label">اسم اللعبة (اختياري)</span>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مراجعة النحو — الوحدة الأولى" />
      </label>

      {source === 'bank' ? (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="label mb-0">الدروس (سيبها فاضية = كل دروس الصف)</span>
            <span className="rounded-full bg-navy/5 px-3 py-1 text-xs font-bold text-navy/70">أسئلة جاهزة: {readyInGrade}</span>
          </div>
          <div className="max-h-56 overflow-auto rounded-xl border border-navy/10">
            {gradeLessons.length === 0 && <p className="p-3 text-sm text-navy/60">مفيش دروس للصف ده.</p>}
            {gradeLessons.map((lesson) => (
              <label key={lesson.id} className={`flex cursor-pointer items-center justify-between gap-2 border-b border-navy/5 px-3 py-2 text-sm last:border-0 ${picked.includes(lesson.id) ? 'bg-blue-50' : ''}`}>
                <span className="flex items-center gap-2">
                  <input type="checkbox" checked={picked.includes(lesson.id)} onChange={() => toggle(lesson.id)} />
                  <span className="font-bold">{lesson.title}</span>
                </span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${lesson.ready > 0 ? 'bg-green-50 text-green-700' : 'bg-navy/5 text-navy/40'}`}>{lesson.ready}</span>
              </label>
            ))}
          </div>
          <label className="mt-2 flex items-center gap-2 text-sm text-amber-900">
            <input type="checkbox" checked={includeDrafts} onChange={(e) => setIncludeDrafts(e.target.checked)} />
            اسمح بالأسئلة تحت المراجعة (للتجربة السريعة)
          </label>
        </div>
      ) : (
        <div>
          <span className="label">الصق الأسئلة — كل سطر سؤال</span>
          <p className="mb-2 rounded-lg bg-navy-50 p-2 text-xs leading-6 text-navy/70">
            الترتيب: <span className="font-bold">السؤال | اختيار | اختيار | اختيار | رقم الإجابة الصح | القاعدة أو السبب | التلميح</span>
            <br />مثال: أعرب «الطالبُ» في: الطالبُ مجتهدٌ. | مبتدأ مرفوع | فاعل مرفوع | خبر مرفوع | 1 | المبتدأ مرفوع بالضمة | اسأل: مين اللي اتبدأ بيه الكلام؟
          </p>
          <textarea
            className="input min-h-40 font-mono text-sm leading-7"
            dir="rtl"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'أعرب «كتابًا» في: قرأتُ كتابًا. | مفعول به منصوب | فاعل مرفوع | مبتدأ مرفوع | 1 | المفعول به منصوب بالفتحة | إيه اللي وقع عليه الفعل؟'}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full px-3 py-1 font-bold ${parsed.questions.length ? 'bg-green-50 text-green-800' : 'bg-navy/5 text-navy/60'}`}>
              أسئلة صالحة: {parsed.questions.length}
            </span>
            {parsed.errors.slice(0, 2).map((message) => (
              <span key={message} className="rounded-full bg-red-50 px-3 py-1 font-bold text-red-700">{message}</span>
            ))}
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-800">{error}</p>}

      <button type="button" className="btn-gold w-full text-lg" disabled={busy} onClick={create}>
        {busy ? 'بنجهّز اللعبة…' : `${GAME_KINDS[kind].icon} اعمل اللعبة وطلّع الكود`}
      </button>
    </div>
  );
}
