"use client";

import { useMemo, useState } from 'react';

const icons = ['🌟','🎨','📚','🔎','🧩','✏️','🎯','🏆'];
const headingPattern = /^(?:[📌🎯💡📖🔎🧠📝🌟🏠⭐]\s*)?(?:الفكرة|أهداف|الهدف|تمهيد|أولًا|ثانيًا|ثالثًا|رابعًا|خامسًا|شرح|معاني|مفردات|قيم|أسئلة|نشاط|تدريب|تقويم|واجب|الخلاصة|ملخص|تذكّر|تذكر|الإجابة|إجابات|نفهم|أتعرف|طريقة|قبل|أثناء|مراجعة|كلمات|نص|الوعي|تدريبات)/.test(line.trim()) || /^.{2,55}:$/.test(line.trim());

export function KidsLessonContent({ body, title }: { body: string; title: string }) {
  const sections = useMemo(() => {
    const lines = body.split(/\r?\n|\\n/).map(x => x.trim()).filter(Boolean);
    const groups: { heading: string; lines: string[] }[] = [];
    for (const line of lines) {
      if (headingPattern.test(line)) groups.push({ heading: line.replace(/:$/, ''), lines: [] });
      else {
        if (!groups.length) groups.push({ heading: 'هيا نتعلم', lines: [] });
        groups[groups.length - 1].lines.push(line);
      }
    }
    return groups;
  }, [body]);
  const [opened, setOpened] = useState<number[]>(sections.map((_, i) => i === 0 ? 0 : -1).filter(x => x >= 0));
  const [done, setDone] = useState<number[]>([]);
  const [font, setFont] = useState(22);
  const [showChallenge, setShowChallenge] = useState(false);
  const toggle = (i: number) => setOpened(old => old.includes(i) ? old.filter(x => x !== i) : [...old, i]);
  const progress = sections.length ? Math.round(done.length / sections.length * 100) : 0;

  return <div className="kids-lesson" dir="rtl">
    <section className="kids-welcome">
      <div className="kids-mascot" aria-hidden="true">🦉</div>
      <div><p className="kids-kicker">أهلًا يا بطل / يا بطلة!</p><h2>{title}</h2><p>نتعلم خطوة خطوة، ونلعب ونتدرب معًا.</p></div>
    </section>

    <section className="kids-tools" aria-label="أدوات القراءة">
      <span>حجم الخط</span>
      <button type="button" onClick={() => setFont(v => Math.min(30, v + 2))} aria-label="تكبير الخط">A+</button>
      <button type="button" onClick={() => setFont(v => Math.max(18, v - 2))} aria-label="تصغير الخط">A−</button>
      <span className="kids-font-note">اختر الحجم المريح لعينيك</span>
    </section>

    <section className="kids-progress" aria-live="polite">
      <div className="kids-progress-head"><strong>إنجازي في الدرس ⭐</strong><strong>{progress}%</strong></div>
      <div className="kids-progress-track"><span style={{width: progress + '%'}} /></div>
      <p>افتح كل بطاقة، واقرأها، ثم اضغط «أنهيت هذا الجزء».</p>
    </section>

    <div className="kids-sections" style={{'--kids-font': font + 'px'} as React.CSSProperties}>
      {sections.map((section, i) => {
        const isOpen = opened.includes(i);
        return <section className={'kids-card ' + (done.includes(i) ? 'is-done' : '')} key={i}>
          <button type="button" className="kids-card-heading" onClick={() => toggle(i)} aria-expanded={isOpen}>
            <span className="kids-card-icon">{icons[i % icons.length]}</span>
            <span>{section.heading}</span>
            <span className="kids-card-chevron">{isOpen ? '−' : '+'}</span>
          </button>
          {isOpen && <div className="kids-card-body">
            {section.lines.map((line, j) => <p key={j}>{line.replace(/^[-•✓✔]\s*/, '')}</p>)}
            <button type="button" className="kids-done-button" onClick={() => setDone(old => old.includes(i) ? old : [...old, i])}>
              {done.includes(i) ? '⭐ أحسنت! أنهيت هذا الجزء' : '✓ أنهيت هذا الجزء'}
            </button>
          </div>}
        </section>;
      })}
    </div>

    <section className="kids-challenge">
      <div className="kids-challenge-title"><span>🎮</span><div><h3>تحدي البطل</h3><p>اختبر ما تعلمته من الدرس.</p></div></div>
      <button type="button" className="kids-challenge-button" onClick={() => setShowChallenge(v => !v)}>
        {showChallenge ? 'إخفاء التحدي' : 'ابدأ التحدي'}
      </button>
      {showChallenge && <div className="kids-challenge-content">
        <p>١. اقرأ عنوان كل بطاقة بصوت واضح.</p>
        <p>٢. اختر بطاقة وأخبر معلمك أو أسرتك بأهم شيء تعلمته منها.</p>
        <p>٣. ارجع إلى الجزء الذي تريد مراجعته، ثم علّمه بأنه مكتمل.</p>
      </div>}
    </section>
  </div>;
}
