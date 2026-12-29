'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { GRADE_GROUPS } from '@/lib/ar';
import type { LessonReady } from '@/lib/battle/store';

const DEFAULT_GRADE = 'الصف الثالث الإعدادي';

export default function NewBattleForm({ lessons }: { lessons: LessonReady[] }) {
  const router = useRouter();
  const grades = GRADE_GROUPS.flatMap((group) => [...group.grades]);
  const [grade, setGrade] = useState(DEFAULT_GRADE);
  const [picked, setPicked] = useState<string[]>([]);
  const [count, setCount] = useState(10);
  const [seconds, setSeconds] = useState(25);
  const [title, setTitle] = useState('');
  const [includeDrafts, setIncludeDrafts] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const gradeLessons = useMemo(() => lessons.filter((lesson) => lesson.grade === grade), [lessons, grade]);
  const readyInGrade = useMemo(() => gradeLessons.reduce((sum, lesson) => sum + lesson.ready, 0), [gradeLessons]);
  const readyPicked = useMemo(
    () => (picked.length ? gradeLessons.filter((lesson) => picked.includes(lesson.id)).reduce((sum, lesson) => sum + lesson.ready, 0) : readyInGrade),
    [gradeLessons, picked, readyInGrade],
  );

  const toggle = (id: string) => setPicked((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));

  async function create() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/battle/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create', lesson_ids: picked, count, seconds, title, include_drafts: includeDrafts, grade }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error ?? 'تعذر فتح الغرفة.');
        return;
      }
      router.push(`/admin/battle/${json.room.code}`);
    } catch {
      setError('مشكلة في الاتصال، جرّب تاني.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold">مسابقة جديدة</h2>
          <p className="text-sm text-navy/60">اختار الصف والدروس، والأسئلة هتتسحب من بنك الأسئلة وتتحفظ نسخة ثابتة في الغرفة.</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${readyPicked >= count ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-800'}`}>
          أسئلة جاهزة للاختيار: {readyPicked}
        </span>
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
            {[5, 8, 10, 12, 15, 20].map((n) => <option key={n} value={n}>{n} سؤال</option>)}
          </select>
        </label>
        <label className="block">
          <span className="label">وقت السؤال</span>
          <select className="input" value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
            {[15, 20, 25, 30, 45, 60].map((n) => <option key={n} value={n}>{n} ثانية</option>)}
          </select>
        </label>
      </div>

      <label className="block">
        <span className="label">اسم المسابقة (اختياري)</span>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="معركة الإعراب — القواعد النحوية" />
      </label>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="label mb-0">الدروس (سيبها فاضية = كل دروس الصف)</span>
          {picked.length > 0 && <button type="button" onClick={() => setPicked([])} className="text-xs font-bold text-blue-700 underline">إلغاء الاختيار</button>}
        </div>
        <div className="max-h-64 overflow-auto rounded-xl border border-navy/10">
          {gradeLessons.length === 0 && <p className="p-3 text-sm text-navy/60">مفيش دروس للصف ده.</p>}
          {gradeLessons.map((lesson) => (
            <label key={lesson.id} className={`flex cursor-pointer items-center justify-between gap-2 border-b border-navy/5 px-3 py-2 text-sm last:border-0 ${picked.includes(lesson.id) ? 'bg-blue-50' : ''}`}>
              <span className="flex items-center gap-2">
                <input type="checkbox" checked={picked.includes(lesson.id)} onChange={() => toggle(lesson.id)} />
                <span className="font-bold">{lesson.title}</span>
                {lesson.unit && <span className="text-xs text-navy/50">· {lesson.unit}</span>}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${lesson.ready > 0 ? 'bg-green-50 text-green-700' : 'bg-navy/5 text-navy/40'}`}>{lesson.ready} سؤال</span>
            </label>
          ))}
        </div>
      </div>

      <label className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
        <input type="checkbox" className="mt-1" checked={includeDrafts} onChange={(e) => setIncludeDrafts(e.target.checked)} />
        <span>اسمح بالأسئلة اللي لسه تحت المراجعة (مسودة/قيد المراجعة). مناسب للتجربة السريعة، لكن الأفضل المسابقات الحقيقية بأسئلة معتمدة.</span>
      </label>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-800">{error}</p>}

      <button type="button" className="btn-gold w-full text-lg" disabled={busy} onClick={create}>
        {busy ? 'بيفتح الغرفة…' : 'افتح غرفة المسابقة واعرض الكود'}
      </button>
    </div>
  );
}
