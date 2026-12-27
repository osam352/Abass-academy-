'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ShatterMascot, Star } from '@/components/shatter/mascot';
import type { PublicLesson, ShatterProgress } from '@/lib/shatter/types';

type Props = {
  lessons: PublicLesson[];
  grade: string;
  grades: string[];
  staff: boolean;
  availableGrades: string[];
  totalLessons: number;
};

function shortGrade(value: string): string {
  return value.replace('الصف ', '').replace(' الابتدائي', ' ابتدائي').replace(' الإعدادي', ' إعدادي');
}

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

export default function Picker({ lessons, grade, grades, staff, availableGrades, totalLessons }: Props) {
  const [progress, setProgress] = useState<Record<string, ShatterProgress>>({});

  useEffect(() => {
    setProgress(readAll(lessons));
  }, [lessons]);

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

      {staff ? (
        <div className="sh-grades" role="tablist" aria-label="اختر الصف">
          {grades.map((item) => {
            const has = availableGrades.includes(item);
            return (
              <Link
                key={item}
                href={`/dashboard/shatter?grade=${encodeURIComponent(item)}`}
                role="tab"
                aria-selected={item === grade}
                scroll={false}
                className={`sh-grade ${item === grade ? 'is-on' : ''} ${has ? '' : 'is-empty'}`}
              >
                {shortGrade(item)}
                {has ? '' : ' · قريبًا'}
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="sh-locked">
          <span>صفك: <b>{grade}</b></span>
        </div>
      )}

      <p className="sh-count">
        {lessons.length > 0 ? `${lessons.length} درس جاهز في ${shortGrade(grade)}` : `مفيش دروس جاهزة في ${shortGrade(grade)} لحد الآن`}
      </p>

      <div className="sh-lessons">
        {lessons.map((lesson) => {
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

        {lessons.length === 0 && (
          <div className="sh-empty">
            <ShatterMascot mood="thinking" size={96} />
            <h2>شاطر لسه بيجهّز دروس {shortGrade(grade)}</h2>
            <p>الأسئلة والدروس بتتجهز درس درس. الدرس الجاهز دلوقتي:</p>
            <div className="sh-empty-links">
              {availableGrades.length === 0 && <span>مفيش دروس جاهزة على المنصة لسه.</span>}
              {availableGrades.map((item) => (
                <Link key={item} href={`/dashboard/shatter?grade=${encodeURIComponent(item)}`} className="sh-btn sh-btn-main">
                  {shortGrade(item)}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      <p className="sh-home-note">
        {totalLessons > 0 ? 'الأسئلة من بنك أسئلة المنصة، والشرح بيتولد من محتوى الدرس نفسه.' : 'لسه مفيش دروس متاحة.'}
      </p>
    </div>
  );
}
