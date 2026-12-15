"use client";

import { useMemo, useState } from 'react';

const rounds = [
  { emoji: '🦁', word: 'أَسَد', letter: 'ا', choices: ['ا', 'ب', 'ت'], hint: 'حيوان قوي يبدأ بحرف الألف.' },
  { emoji: '🐪', word: 'جَمَل', letter: 'ج', choices: ['ح', 'ج', 'خ'], hint: 'حيوان يعيش في الصحراء.' },
  { emoji: '🐟', word: 'سَمَكَة', letter: 'س', choices: ['ش', 'س', 'ص'], hint: 'تعيش في الماء.' },
  { emoji: '🍌', word: 'مَوْز', letter: 'م', choices: ['ن', 'م', 'ل'], hint: 'فاكهة صفراء لذيذة.' },
  { emoji: '🐝', word: 'نَحْلَة', letter: 'ن', choices: ['ن', 'ه', 'و'], hint: 'حشرة تصنع العسل.' },
  { emoji: '🏠', word: 'بَيْت', letter: 'ب', choices: ['ت', 'ث', 'ب'], hint: 'مكان نعيش فيه.' },
];

export default function GamesPage() {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const current = rounds[index];
  const progress = useMemo(() => Math.round(((index + (selected ? 1 : 0)) / rounds.length) * 100), [index, selected]);

  function choose(letter: string) {
    if (selected || finished) return;
    setSelected(letter);
    if (letter === current.letter) setScore((value) => value + 1);
  }

  function next() {
    if (index === rounds.length - 1) setFinished(true);
    else { setIndex((value) => value + 1); setSelected(null); }
  }

  function speak() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(current.word.replace(/[ًٌٍَُِّْٰ]/g, ''));
    utterance.lang = 'ar-EG';
    utterance.rate = 0.8;
    window.speechSynthesis.speak(utterance);
  }

  function restart() { setIndex(0); setSelected(null); setScore(0); setFinished(false); }

  return (
    <div className="space-y-7">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-l from-[#0d2856] via-[#17447c] to-[#2875a8] p-6 text-white shadow-xl sm:p-9">
        <p className="font-bold text-gold">ABASS ACADEMY · تعلم باللعب</p>
        <h1 className="mt-3 text-3xl font-black sm:text-4xl">🎮 العب وتعلّم</h1>
        <p className="mt-3 max-w-2xl text-base leading-8 text-white/90">هيا يا بطل! تعرّف على الحروف والكلمات من خلال ألعاب قصيرة وممتعة.</p>
        <div className="mt-5 flex flex-wrap gap-2 text-sm font-bold">
          <span className="rounded-full bg-white/15 px-4 py-2">⭐ الصف الأول الابتدائي</span>
          <span className="rounded-full bg-white/15 px-4 py-2">📚 اللغة العربية</span>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-gold/40 bg-amber-50 p-4"><div className="text-2xl">🔤</div><h2 className="mt-2 font-black text-navy">صيد الحروف</h2><p className="mt-1 text-sm leading-6 text-navy/70">اختر الحرف الذي تبدأ به الكلمة.</p></div>
        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4"><div className="text-2xl">🗣️</div><h2 className="mt-2 font-black text-navy">استمع وانطق</h2><p className="mt-1 text-sm leading-6 text-navy/70">استمع إلى نطق الكلمة من جهازك.</p></div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><div className="text-2xl">🏆</div><h2 className="mt-2 font-black text-navy">اجمع النجوم</h2><p className="mt-1 text-sm leading-6 text-navy/70">احصل على نقطة مع كل إجابة صحيحة.</p></div>
      </section>

      <section className="rounded-3xl border border-navy/10 bg-white p-5 shadow-sm sm:p-8">
        {finished ? (
          <div className="py-8 text-center">
            <div className="text-6xl">🏆</div>
            <h2 className="mt-4 text-2xl font-black text-navy">أحسنت يا بطل!</h2>
            <p className="mt-2 text-lg text-navy/75">نتيجتك: <strong className="text-emerald-700">{score}</strong> من {rounds.length}</p>
            <p className="mt-2 text-sm text-navy/65">{score === rounds.length ? 'ممتاز! كل إجاباتك صحيحة.' : 'محاولة جميلة! أعد اللعب لتتدرّب أكثر.'}</p>
            <button onClick={restart} className="btn-gold mt-6">العب مرة أخرى</button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <span className="font-black text-navy">اللعبة الأولى: صائد الحروف</span>
              <span className="rounded-full bg-gold/20 px-3 py-1 text-sm font-bold text-navy">السؤال {index + 1} من {rounds.length}</span>
            </div>
            <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: progress + '%' }} /></div>
            <div className="mt-7 rounded-2xl bg-slate-50 p-5 text-center sm:p-8">
              <div className="text-7xl" role="img" aria-label={current.word}>{current.emoji}</div>
              <h2 className="mt-3 text-3xl font-black tracking-wide text-navy">{current.word}</h2>
              <p className="mt-2 text-sm text-navy/70">{current.hint}</p>
              <button onClick={speak} className="mt-4 rounded-xl border border-sky-300 bg-white px-4 py-2 font-bold text-sky-800 hover:bg-sky-50">🔊 استمع إلى الكلمة</button>
            </div>
            <h3 className="mt-6 text-center text-lg font-extrabold text-navy">ما الحرف الأول في كلمة {current.word}؟</h3>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              {current.choices.map((choice) => {
                const correct = choice === current.letter;
                const chosen = choice === selected;
                const style = selected && correct ? 'border-emerald-500 bg-emerald-100 text-emerald-800' : selected && chosen ? 'border-rose-400 bg-rose-100 text-rose-800' : 'border-slate-200 bg-white text-navy hover:border-gold hover:bg-amber-50';
                return <button key={choice} onClick={() => choose(choice)} disabled={!!selected} className={`grid h-16 w-20 place-items-center rounded-2xl border-2 text-3xl font-black transition ${style}`}>{choice}</button>;
              })}
            </div>
            {selected && <div className={`mt-5 rounded-xl p-4 text-center font-bold ${selected === current.letter ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>{selected === current.letter ? '⭐ إجابة صحيحة! أحسنت.' : `حاول مرة أخرى في السؤال القادم. الحرف الصحيح هو: ${current.letter}`}</div>}
            <div className="mt-6 flex items-center justify-between gap-3">
              <span className="font-bold text-navy/70">⭐ رصيدك: {score}</span>
              <button onClick={next} disabled={!selected} className="btn-gold disabled:cursor-not-allowed disabled:opacity-40">{index === rounds.length - 1 ? 'عرض النتيجة' : 'السؤال التالي ←'}</button>
            </div>
          </>
        )}
      </section>
      <p className="text-center text-sm text-navy/60">إعداد ABASS ACADEMY · الأستاذ أسامة عباس</p>
    </div>
  );
}
