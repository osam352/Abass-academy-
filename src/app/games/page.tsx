"use client";

import { useMemo, useState } from 'react';
import Lion3D from '@/components/lion-3d';

const rounds = [
  { emoji: '🦁', word: 'أَسَد', letter: 'ا', choices: ['ا', 'ب', 'ت'], hint: 'حيوان قوي يبدأ بحرف الألف.' },
  { emoji: '🐪', word: 'جَمَل', letter: 'ج', choices: ['ح', 'ج', 'خ'], hint: 'حيوان يعيش في الصحراء.' },
  { emoji: '🐟', word: 'سَمَكَة', letter: 'س', choices: ['ش', 'س', 'ص'], hint: 'تعيش في الماء.' },
  { emoji: '🍌', word: 'مَوْز', letter: 'م', choices: ['ن', 'م', 'ل'], hint: 'فاكهة صفراء لذيذة.' },
  { emoji: '🐝', word: 'نَحْلَة', letter: 'ن', choices: ['ن', 'ه', 'و'], hint: 'حشرة تصنع العسل.' },
  { emoji: '🏠', word: 'بَيْت', letter: 'ب', choices: ['ت', 'ث', 'ب'], hint: 'مكان نعيش فيه.' },
  { emoji: '🦆', word: 'بَطَّة', letter: 'ب', choices: ['ب', 'ت', 'ث'], hint: 'طائر يعيش قرب الماء.', sound: 'بط بط' },
  { emoji: '🐱', word: 'قِطَّة', letter: 'ق', choices: ['ف', 'ق', 'ك'], hint: 'حيوان أليف يحب الحليب.', sound: 'مياو مياو' },
  { emoji: '🐄', word: 'بَقَرَة', letter: 'ب', choices: ['ن', 'ب', 'ت'], hint: 'حيوان يعطينا اللبن.', sound: 'مووو' },
  { emoji: '🐎', word: 'حِصَان', letter: 'ح', choices: ['ج', 'خ', 'ح'], hint: 'حيوان سريع نركبه.', sound: 'صهيل الحصان' },
];

const matchRounds = [
  { emoji: '🍎', answer: 'تُفَّاحَة', choices: ['تُفَّاحَة', 'مَوْزَة', 'عِنَب'], hint: 'فاكهة نأكلها، وقد تكون حمراء أو خضراء.' },
  { emoji: '🦁', answer: 'أَسَد', choices: ['قِطَّة', 'أَسَد', 'حِصَان'], hint: 'حيوان يُعرف بلقب ملك الغابة.' },
  { emoji: '🚲', answer: 'دَرَّاجَة', choices: ['سَيَّارَة', 'طَائِرَة', 'دَرَّاجَة'], hint: 'وسيلة نتحرك بها ولها عجلتان.' },
  { emoji: '🌙', answer: 'قَمَر', choices: ['شَمْس', 'قَمَر', 'نَجْم'], hint: 'نراه مضيئًا في السماء ليلًا.' },
  { emoji: '🐝', answer: 'نَحْلَة', choices: ['نَحْلَة', 'فَرَاشَة', 'نَمْلَة'], hint: 'حشرة تصنع العسل.' },
];

const listenRounds = [
  { word: 'أَسَد', emoji: '🦁', choices: [{ word: 'أَسَد', emoji: '🦁' }, { word: 'جَمَل', emoji: '🐪' }, { word: 'سَمَكَة', emoji: '🐟' }] },
  { word: 'مَوْز', emoji: '🍌', choices: [{ word: 'تُفَّاحَة', emoji: '🍎' }, { word: 'مَوْز', emoji: '🍌' }, { word: 'عِنَب', emoji: '🍇' }] },
  { word: 'قَمَر', emoji: '🌙', choices: [{ word: 'شَمْس', emoji: '☀️' }, { word: 'نَجْم', emoji: '⭐' }, { word: 'قَمَر', emoji: '🌙' }] },
  { word: 'قَلَم', emoji: '✏️', choices: [{ word: 'كِتَاب', emoji: '📘' }, { word: 'قَلَم', emoji: '✏️' }, { word: 'بَاب', emoji: '🚪' }] },
  { word: 'نَحْلَة', emoji: '🐝', choices: [{ word: 'فَرَاشَة', emoji: '🦋' }, { word: 'نَمْلَة', emoji: '🐜' }, { word: 'نَحْلَة', emoji: '🐝' }] },
];

const missingRounds = [
  { emoji: '🐟', word: 'سَمَكَة', missing: 'س', choices: ['س', 'ش', 'ص'], hint: 'تبدأ بحرف السين.' },
  { emoji: '🍌', word: 'مَوْز', missing: 'م', choices: ['ن', 'م', 'ل'], hint: 'تبدأ بحرف الميم.' },
  { emoji: '🏠', word: 'بَيْت', missing: 'ب', choices: ['ت', 'ث', 'ب'], hint: 'تبدأ بحرف الباء.' },
  { emoji: '🐝', word: 'نَحْلَة', missing: 'ن', choices: ['ن', 'ه', 'و'], hint: 'تبدأ بحرف النون.' },
  { emoji: '🌙', word: 'قَمَر', missing: 'ق', choices: ['ف', 'ق', 'ك'], hint: 'تبدأ بحرف القاف.' },
];

const wordRounds = [
  { emoji: '🚪', word: 'باب', letters: ['ب', 'ا', 'ب'], pool: ['ب', 'ا', 'م', 'ب'] },
  { emoji: '✏️', word: 'قلم', letters: ['ق', 'ل', 'م'], pool: ['ل', 'ق', 'ن', 'م'] },
  { emoji: '🌹', word: 'ورد', letters: ['و', 'ر', 'د'], pool: ['د', 'و', 'ز', 'ر'] },
  { emoji: '🐅', word: 'نمر', letters: ['ن', 'م', 'ر'], pool: ['م', 'ن', 'ر', 'س'] },
  { emoji: '🌴', word: 'تمر', letters: ['ت', 'م', 'ر'], pool: ['ر', 'ت', 'م', 'ب'] },
];

export default function GamesPage() {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [wordIndex, setWordIndex] = useState(0);
  const [wordPicked, setWordPicked] = useState<number[]>([]);
  const [wordScore, setWordScore] = useState(0);
  const [wordChecked, setWordChecked] = useState(false);
  const [matchIndex, setMatchIndex] = useState(0);
  const [matchChoice, setMatchChoice] = useState<string | null>(null);
  const [matchScore, setMatchScore] = useState(0);
  const [missingIndex, setMissingIndex] = useState(0);
  const [missingChoice, setMissingChoice] = useState<string | null>(null);
  const [missingScore, setMissingScore] = useState(0);
  const [listenIndex, setListenIndex] = useState(0);
  const [listenChoice, setListenChoice] = useState<string | null>(null);
  const [listenScore, setListenScore] = useState(0);
  const listenCurrent = listenRounds[listenIndex];
  const missingCurrent = missingRounds[missingIndex];
  const matchCurrent = matchRounds[matchIndex];
  const current = rounds[index];
  const wordCurrent = wordRounds[wordIndex];
  const builtWord = wordPicked.map((picked) => wordCurrent.pool[picked]).join('');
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

  function speakText(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[ًٌٍَُِّْٰ]/g, ''));
    utterance.lang = 'ar-EG';
    utterance.rate = 0.8;
    window.speechSynthesis.speak(utterance);
  }

  function speak() {
    speakText(current.word);
  }

  function animalSound() {
    if (current.sound) speakText(`صوت ${current.word}: ${current.sound}`);
  }

  function restart() { setIndex(0); setSelected(null); setScore(0); setFinished(false); }
  function pickWordLetter(letterIndex: number) {
    if (wordChecked || wordPicked.length >= wordCurrent.letters.length || wordPicked.includes(letterIndex)) return;
    const next = [...wordPicked, letterIndex];
    setWordPicked(next);
    if (next.length === wordCurrent.letters.length) {
      const answer = next.map((picked) => wordCurrent.pool[picked]).join('');
      setWordChecked(true);
      if (answer === wordCurrent.word) setWordScore((value) => value + 1);
    }
  }
  function chooseMatch(choice: string) {
    if (matchChoice) return;
    setMatchChoice(choice);
    if (choice === matchCurrent.answer) setMatchScore((value) => value + 1);
  }
  function chooseListen(choice: string) {
    if (listenChoice) return;
    setListenChoice(choice);
    if (choice === listenCurrent.word) setListenScore((value) => value + 1);
  }
  function nextListen() {
    setListenIndex((value) => (value + 1) % listenRounds.length);
    setListenChoice(null);
  }
  function restartListen() {
    setListenIndex(0);
    setListenChoice(null);
    setListenScore(0);
  }

  function chooseMissing(choice: string) {
    if (missingChoice) return;
    setMissingChoice(choice);
    if (choice === missingCurrent.missing) setMissingScore((value) => value + 1);
  }
  function nextMissing() {
    setMissingIndex((value) => (value + 1) % missingRounds.length);
    setMissingChoice(null);
  }
  function restartMissing() {
    setMissingIndex(0);
    setMissingChoice(null);
    setMissingScore(0);
  }

  function nextMatch() {
    setMatchIndex((value) => (value + 1) % matchRounds.length);
    setMatchChoice(null);
  }
  function restartMatch() { setMatchIndex(0); setMatchChoice(null); setMatchScore(0); }

  function nextWord() {
    setWordIndex((value) => (value + 1) % wordRounds.length);
    setWordPicked([]);
    setWordChecked(false);
  }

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

      <Lion3D />
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-7 text-amber-900">تنبيه تعليمي: الأصوات الحالية محاكاة لفظية آلية وليست تسجيلات حقيقية للحيوانات؛ سنضيف التسجيلات الأصلية عند تجهيز ملفات صوتية موثوقة.</p>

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
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button onClick={speak} className="rounded-xl border border-sky-300 bg-white px-4 py-2 font-bold text-sky-800 hover:bg-sky-50">🔊 استمع إلى الكلمة</button>
                {current.sound && <button onClick={animalSound} className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 font-bold text-amber-900 hover:bg-amber-100">🗣️ محاكاة لفظية لصوت الحيوان</button>}
              </div>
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
      <section className="rounded-3xl border border-gold/30 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-amber-700">اللعبة الثانية</p>
            <h2 className="mt-1 text-2xl font-black text-navy">🧩 كوّن الكلمة</h2>
            <p className="mt-1 text-sm text-navy/70">رتّب الحروف لتكوين اسم الصورة.</p>
          </div>
          <span className="rounded-full bg-amber-100 px-4 py-2 text-sm font-bold text-amber-900">⭐ نقاطك: {wordScore}</span>
        </div>
        <div className="mt-5 rounded-2xl bg-sky-50 p-5 text-center">
          <div className="text-6xl" role="img" aria-label={wordCurrent.word}>{wordCurrent.emoji}</div>
          <p className="mt-2 text-lg font-extrabold text-navy">اختر الحروف بالترتيب الصحيح</p>
          <div className="mt-4 flex min-h-14 items-center justify-center gap-2" aria-live="polite">
            {wordCurrent.letters.map((_, i) => (
              <span key={i} className="grid h-12 w-12 place-items-center rounded-xl border-2 border-sky-200 bg-white text-2xl font-black text-navy">
                {wordPicked[i] !== undefined ? wordCurrent.pool[wordPicked[i]] : '؟'}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          {wordCurrent.pool.map((letter, i) => (
            <button key={i} type="button" onClick={() => pickWordLetter(i)} disabled={wordChecked || wordPicked.includes(i)} className="grid h-14 w-14 place-items-center rounded-xl border-2 border-slate-200 bg-white text-2xl font-black text-navy shadow-sm transition hover:border-gold hover:bg-amber-50 disabled:opacity-40">
              {letter}
            </button>
          ))}
        </div>
        {wordChecked && (
          <div className={builtWord === wordCurrent.word ? 'mt-4 rounded-xl bg-emerald-50 p-4 text-center font-bold text-emerald-800' : 'mt-4 rounded-xl bg-amber-50 p-4 text-center font-bold text-amber-900'} aria-live="polite">
            {builtWord === wordCurrent.word ? '🌟 أحسنت! كوّنت الكلمة بشكل صحيح.' : `حاول مرة أخرى. الكلمة الصحيحة: ${wordCurrent.word}`}
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-bold text-navy/65">التدريب {wordIndex + 1} من {wordRounds.length}</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => { setWordPicked([]); setWordChecked(false); }} className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-navy">إعادة</button>
            <button type="button" onClick={nextWord} disabled={!wordChecked} className="btn-gold disabled:opacity-40">التالي ←</button>
          </div>
        </div>
      </section>
      <section className="rounded-3xl border border-emerald-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-emerald-700">اللعبة الثالثة</p>
            <h2 className="mt-1 text-2xl font-black text-navy">🖼️ طابق الصورة بالكلمة</h2>
            <p className="mt-1 text-sm text-navy/70">انظر إلى الصورة، ثم اختر الكلمة الصحيحة.</p>
          </div>
          <span className="rounded-full bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-800">⭐ نقاطك: {matchScore}</span>
        </div>
        <div className="mt-5 rounded-2xl bg-emerald-50 p-6 text-center">
          <div className="text-7xl" role="img" aria-label="صورة السؤال">{matchCurrent.emoji}</div>
          <p className="mt-3 font-bold text-navy">{matchChoice ? matchCurrent.hint : 'ما اسم هذا الشيء؟'}</p>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {matchCurrent.choices.map((choice) => {
            const correct = choice === matchCurrent.answer;
            const chosen = choice === matchChoice;
            const style = matchChoice && correct ? 'border-emerald-500 bg-emerald-100 text-emerald-900' : matchChoice && chosen ? 'border-rose-400 bg-rose-100 text-rose-900' : 'border-slate-200 bg-white text-navy hover:border-emerald-400 hover:bg-emerald-50';
            return <button key={choice} type="button" onClick={() => chooseMatch(choice)} disabled={!!matchChoice} className={`rounded-xl border-2 p-4 text-lg font-black transition ${style}`}>{choice}</button>;
          })}
        </div>
        {matchChoice && <p className={`mt-4 rounded-xl p-4 text-center font-bold ${matchChoice === matchCurrent.answer ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`} aria-live="polite">{matchChoice === matchCurrent.answer ? '🌟 ممتاز! هذه هي الكلمة الصحيحة.' : `ليست صحيحة هذه المرة. الإجابة الصحيحة: ${matchCurrent.answer}`}</p>}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-bold text-navy/65">السؤال {matchIndex + 1} من {matchRounds.length}</span>
          <div className="flex gap-2">
            <button type="button" onClick={restartMatch} className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-navy">إعادة اللعبة</button>
            <button type="button" onClick={nextMatch} disabled={!matchChoice} className="btn-gold disabled:opacity-40">التالي ←</button>
          </div>
        </div>
      </section>
      <section className="rounded-3xl border border-violet-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-violet-700">اللعبة الرابعة</p>
            <h2 className="mt-1 text-2xl font-black text-navy">🧠 أكمل الحرف الناقص</h2>
            <p className="mt-1 text-sm text-navy/70">اقرأ الكلمة، ثم اختر الحرف الذي تبدأ به.</p>
          </div>
          <span className="rounded-full bg-violet-50 px-4 py-2 text-sm font-bold text-violet-800">⭐ نقاطك: {missingScore}</span>
        </div>
        <div className="mt-5 rounded-2xl bg-violet-50 p-6 text-center">
          <div className="text-7xl" role="img" aria-label={missingCurrent.word}>{missingCurrent.emoji}</div>
          <p className="mt-3 text-3xl font-black tracking-widest text-navy">؟ {missingCurrent.word.slice(2)}</p>
          <p className="mt-2 text-sm text-navy/70">{missingChoice ? missingCurrent.hint : 'اختر الحرف الناقص لإكمال الكلمة.'}</p>
        </div>
        <div className="mt-4 flex justify-center gap-3">
          {missingCurrent.choices.map((choice) => {
            const correct = choice === missingCurrent.missing;
            const chosen = choice === missingChoice;
            const style = missingChoice && correct ? 'border-emerald-500 bg-emerald-100 text-emerald-900' : missingChoice && chosen ? 'border-rose-400 bg-rose-100 text-rose-900' : 'border-slate-200 bg-white text-navy hover:border-violet-400 hover:bg-violet-50';
            return <button key={choice} type="button" onClick={() => chooseMissing(choice)} disabled={!!missingChoice} className={`grid h-16 w-16 place-items-center rounded-2xl border-2 text-3xl font-black transition ${style}`}>{choice}</button>;
          })}
        </div>
        {missingChoice && <p className={`mt-4 rounded-xl p-4 text-center font-bold ${missingChoice === missingCurrent.missing ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`} aria-live="polite">{missingChoice === missingCurrent.missing ? '🌟 أحسنت! أكملت الكلمة.' : `الحرف الصحيح هو: ${missingCurrent.missing}`}</p>}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-bold text-navy/65">التدريب {missingIndex + 1} من {missingRounds.length}</span>
          <div className="flex gap-2">
            <button type="button" onClick={restartMissing} className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-navy">إعادة اللعبة</button>
            <button type="button" onClick={nextMissing} disabled={!missingChoice} className="btn-gold disabled:opacity-40">التالي ←</button>
          </div>
        </div>
      </section>
      <section className="rounded-3xl border border-sky-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-sky-700">اللعبة الخامسة</p>
            <h2 className="mt-1 text-2xl font-black text-navy">🎧 اسمع واختر الصورة</h2>
            <p className="mt-1 text-sm text-navy/70">استمع إلى الكلمة، ثم اختر الصورة المناسبة لها.</p>
          </div>
          <span className="rounded-full bg-sky-50 px-4 py-2 text-sm font-bold text-sky-800">⭐ نقاطك: {listenScore}</span>
        </div>
        <div className="mt-5 rounded-2xl bg-sky-50 p-6 text-center">
          <div className="text-5xl">🔊</div>
          <p className="mt-2 font-bold text-navy">اضغط للاستماع إلى الكلمة</p>
          <button type="button" onClick={() => speakText(listenCurrent.word)} className="mt-4 rounded-xl bg-sky-700 px-5 py-3 font-bold text-white hover:bg-sky-800">▶ استمع إلى الكلمة</button>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {listenCurrent.choices.map((choice) => {
            const correct = choice.word === listenCurrent.word;
            const chosen = choice.word === listenChoice;
            const style = listenChoice && correct ? 'border-emerald-500 bg-emerald-100 text-emerald-900' : listenChoice && chosen ? 'border-rose-400 bg-rose-100 text-rose-900' : 'border-slate-200 bg-white text-navy hover:border-sky-400 hover:bg-sky-50';
            return <button key={choice.word} type="button" onClick={() => chooseListen(choice.word)} disabled={!!listenChoice} className={`flex flex-col items-center gap-2 rounded-2xl border-2 p-5 text-lg font-black transition ${style}`}><span className="text-5xl" role="img" aria-label={choice.word}>{choice.emoji}</span><span>{listenChoice ? choice.word : '؟'}</span></button>;
          })}
        </div>
        {listenChoice && <p className={`mt-4 rounded-xl p-4 text-center font-bold ${listenChoice === listenCurrent.word ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`} aria-live="polite">{listenChoice === listenCurrent.word ? '🌟 أحسنت! اخترت الصورة الصحيحة.' : `الكلمة التي سمعتها هي: ${listenCurrent.word}`}</p>}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-bold text-navy/65">السؤال {listenIndex + 1} من {listenRounds.length}</span>
          <div className="flex gap-2">
            <button type="button" onClick={restartListen} className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-navy">إعادة اللعبة</button>
            <button type="button" onClick={nextListen} disabled={!listenChoice} className="btn-gold disabled:opacity-40">التالي ←</button>
          </div>
        </div>
      </section>
      <p className="text-center text-sm text-navy/60">إعداد ABASS ACADEMY · الأستاذ أسامة عباس</p>
    </div>
  );
}
