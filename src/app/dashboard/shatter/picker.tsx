'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ShatterMascot, Star } from '@/components/shatter/mascot';
import type { PublicLesson, ShatterProgress } from '@/lib/shatter/types';

type Props = {
  lessons: PublicLesson[];
  grades: string[];
  lockedGrade: string | null;
};

function readAll(lessons: PublicLesson[]): Record<string, ShatterProgress> {
  const out: Record<string, ShatterProgress> = {};
  if (typeof window === 'undefined') return out;
  for (const lesson of lessons) {
    try {
      const raw = window.localStorage.getItem(`shatter.v1.${lesson.id}`);
      if (raw) out[lesson.id] = JSON.parse(raw) as ShatterProgress;
    } catch {
      /* تجاهل */
    }
  }
  return out;
}

export default function Picker({ lessons, grades, lockedGrade }: Props) {
  const [grade, setGrade] = useState(lockedGrade ?? grades[0] ?? '');
  const [progress, setProgress] = useState<Record<string, ShatterProgress>>({});

  useEffect(() => {
    setProgress(readAll(lessons));
  }, [lessons]);

  const shown = useMemo(() => lessons.filter((lesson) => lesson.grade === grade), [lessons, grade]);
  const totalStars = Object.values(progress).reduce((sum, row) => sum + (Number(row?.stars) || 0), 0);

  return (
    <div className="sh-home">
      <div className="sh-hero">
        <div className="sh-hero-text">
          <p className="sh-hero-kicker">مدرّسك الخصوصي</p>
          <h1 className="sh-hero-title">شاطر</h1>
          <p className="sh-hero-sub">يذاكر معاك، ولو غلطت يفهّمك ليه — ويجرّب معاك تاني.</p>
        </div>
        <div className="sh-hero-art">
          <ShatterMascot mood="happy" size={132} />
        </div>
      </div>

      {totalStars > 0 && (
        <div className="sh-total">
          <Star size={18} />
          <span>
            جمعت <b>{totalStars}</b> نجمة لحد دلوقتي
          </span>
        </div>
      )}

      {!lockedGrade && grades.length > 0 && (
        <div className="sh-grades" role="tablist" aria-label="اختر الصف">
          {grades.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={item === grade}
              className={`sh-grade ${item === grade ? 'is-on' : ''}`}
              onClick={() => setGrade(item)}
            >
              {item.replace('الصف ', '').replace(' الابتدائي', ' ابتدائي').replace(' الإعدادي', ' إعدادي')}
            </button>
          ))}
        </div>
      )}

      {lockedGrade && (
        <div className="sh-locked">
          <span>صفك: <b>{lockedGrade}</b></span>
        </div>
      )}

      <div className="sh-lessons">
        {shown.map((lesson) => {
          const row = progress[lesson.id];
          const stars = Number(row?.stars ?? 0);
          const total = lesson.questions.length;
          return (
            <Link key={lesson.id} href={`/dashboard/shatter/${lesson.id}`} className="sh-lesson-card">
              <div className="sh-lesson-top">
                <span className="sh-lesson-course">{lesson.course}</span>
                {row?.done && <span className="sh-done-pill">خلصته ✓</span>}
              </div>
              <h2 className="sh-lesson-title">{lesson.title}</h2>
              <p className="sh-lesson-sub">{lesson.subtitle}</p>
              <div className="sh-lesson-foot">
                <span className="sh-lesson-stars">
                  {Array.from({ length: total }).map((_, index) => (
                    <Star key={index} filled={index < stars} size={16} />
                  ))}
                </span>
                <span className="sh-lesson-count">{total} أسئلة</span>
              </div>
            </Link>
          );
        })}
        {shown.length === 0 && (
          <div className="sh-empty">
            <ShatterMascot mood="thinking" size={96} />
            <h2>شاطر لسه بيجهّز دروس {grade || 'صفك'}</h2>
            <p>
              أول درس جاهز دلوقتي هو <b>الهمزة المتطرفة</b> للصف الثالث الإعدادي. لو صفك مختلف، هنضيف دروس صفك في الخطوة اللي جاية.
            </p>
          </div>
        )}
      </div>

      <p className="sh-home-note">الأسئلة من بنك أسئلة المنصة، والشرح بيتولد من محتوى الدرس نفسه.</p>
    </div>
  );
}
