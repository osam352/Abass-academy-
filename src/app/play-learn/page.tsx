"use client";

import { useMemo, useState } from "react";

type Challenge = {
  prompt: string;
  options: string[];
  answer: string;
  hint: string;
};

const games: { id: string; title: string; icon: string; description: string; challenges: Challenge[] }[] = [
  {
    id: "words",
    title: "طابق الكلمة بمعناها",
    icon: "🔎",
    description: "اختر معنى الكلمة الصحيح من بين الاختيارات.",
    challenges: [
      { prompt: "ما معنى كلمة «عاد»؟", options: ["رجع", "نام", "جلس"], answer: "رجع", hint: "عاد المسافر إلى بيته؛ أي رجع." },
      { prompt: "ما معنى كلمة «مسرور»؟", options: ["حزين", "فرح", "متعب"], answer: "فرح", hint: "مسرور تعني سعيدًا وفرحًا." },
      { prompt: "ما مضاد كلمة «قريب»؟", options: ["بعيد", "سريع", "جميل"], answer: "بعيد", hint: "الكلمتان متضادتان: قريب × بعيد." },
    ],
  },
  {
    id: "sentences",
    title: "رتّب الكلمات",
    icon: "🧩",
    description: "اختر الجملة المرتبة ترتيبًا صحيحًا.",
    challenges: [
      { prompt: "رتّب: (الحديقةَ – يسقي – البستانيُّ)", options: ["يسقي البستانيُّ الحديقةَ", "الحديقةَ البستانيُّ يسقي", "البستانيُّ الحديقةَ يسقي"], answer: "يسقي البستانيُّ الحديقةَ", hint: "نبدأ بالفعل، ثم الفاعل، ثم المفعول به." },
      { prompt: "رتّب: (مفيدٌ – الكتابُ – صديقٌ)", options: ["الكتابُ صديقٌ مفيدٌ", "مفيدٌ صديقٌ الكتابُ", "صديقٌ مفيدٌ الكتابُ"], answer: "الكتابُ صديقٌ مفيدٌ", hint: "نبدأ بالاسم «الكتاب»، ثم نخبر عنه." },
      { prompt: "رتّب: (أمي – أحبُّ – كثيرًا)", options: ["أحبُّ أمي كثيرًا", "كثيرًا أمي أحبُّ", "أمي كثيرًا أحبُّ"], answer: "أحبُّ أمي كثيرًا", hint: "الفعل «أحب» ثم من نحب ثم مقدار الحب." },
    ],
  },
  {
    id: "spelling",
    title: "صيّاد الأخطاء الإملائية",
    icon: "✏️",
    description: "اكتشف الكلمة المكتوبة كتابة صحيحة.",
    challenges: [
      { prompt: "اختر الكتابة الصحيحة:", options: ["هاذا", "هذا", "هاذه"], answer: "هذا", hint: "اسم الإشارة للقريب يُكتب «هذا»." },
      { prompt: "أي الكلمات صحيحة؟", options: ["مدرسة", "مدرست", "مدرسا"], answer: "مدرسة", hint: "تُكتب التاء المربوطة في آخر كلمة «مدرسة»." },
      { prompt: "اختر الكلمة الصحيحة:", options: ["مسؤلية", "مسؤولية", "مسئوليه"], answer: "مسؤولية", hint: "الكتابة الصحيحة الشائعة: مسؤولية." },
    ],
  },
];

export default function PlayAndLearnPage() {
  const [gameId, setGameId] = useState(games[0].id);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const game = useMemo(() => games.find((item) => item.id === gameId) ?? games[0], [gameId]);
  const challenge = game.challenges[index];
  const correct = selected === challenge.answer;

  function chooseGame(id: string) {
    setGameId(id);
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  }

  function next() {
    if (index === game.challenges.length - 1) {
      setFinished(true);
      return;
    }
    setIndex((value) => value + 1);
    setSelected(null);
  }

  function restart() {
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-l from-[#102c59] to-[#23639a] p-6 text-white shadow-xl sm:p-9">
        <p className="font-bold text-amber-300">ABASS ACADEMY · تعلّم باللعب</p>
        <h1 className="mt-3 text-3xl font-black sm:text-4xl">🎮 العب وتعلّم</h1>
        <p className="mt-3 max-w-2xl leading-8 text-white/90">ألعاب لغوية قصيرة تساعدك على تنمية مهارات القراءة والتعبير والإملاء. اختر لعبة وابدأ التحدي!</p>
        <div className="mt-5 flex flex-wrap gap-3 text-sm font-bold">
          <span className="rounded-full bg-white/15 px-4 py-2">⭐ نقاطك: {score}</span>
          <span className="rounded-full bg-white/15 px-4 py-2">🧠 تحديات ممتعة</span>
          <span className="rounded-full bg-white/15 px-4 py-2">📚 لغة عربية</span>
        </div>
      </section>

      <section className="rounded-3xl border-2 border-amber-300 bg-amber-50 p-5 sm:flex sm:items-center sm:justify-between">
        <div><p className="font-black text-amber-950">🌟 مسار الصف الأول الابتدائي</p><p className="mt-1 text-sm leading-6 text-amber-900">حروف وكلمات وقصص الوحدة الأولى في ألعاب مناسبة للصغار.</p></div>
        <a href="/play-learn/grade-1" className="mt-4 inline-flex rounded-xl bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800 sm:mt-0">ابدأ مغامرة الصف الأول ←</a>
      </section>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="اختيار اللعبة">
        {games.map((item) => (
          <button key={item.id} type="button" onClick={() => chooseGame(item.id)} aria-pressed={gameId === item.id}
            className={`rounded-2xl border p-4 text-right transition hover:-translate-y-0.5 hover:shadow-md ${gameId === item.id ? "border-blue-700 bg-blue-50 ring-2 ring-blue-200" : "border-slate-200 bg-white"}`}>
            <span className="text-3xl">{item.icon}</span>
            <span className="mt-2 block font-black text-slate-900">{item.title}</span>
            <span className="mt-1 block text-sm leading-6 text-slate-600">{item.description}</span>
          </button>
        ))}
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        {!finished ? (
          <>
            <div className="flex items-center justify-between gap-3 text-sm font-bold text-slate-600">
              <span>التحدي {index + 1} من {game.challenges.length}</span>
              <span>{Math.round(((index + 1) / game.challenges.length) * 100)}٪</span>
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${((index + 1) / game.challenges.length) * 100}%` }} />
            </div>
            <h2 className="mt-7 text-xl font-black leading-9 text-slate-900 sm:text-2xl">{challenge.prompt}</h2>
            <div className="mt-5 grid gap-3">
              {challenge.options.map((option, optionIndex) => {
                const isChosen = selected === option;
                const isAnswer = selected !== null && option === challenge.answer;
                return (
                  <button key={option} type="button" disabled={selected !== null} onClick={() => { setSelected(option); if (option === challenge.answer) setScore((value) => value + 10); }}
                    className={`rounded-xl border-2 p-4 text-right font-bold transition disabled:cursor-default ${isAnswer ? "border-green-500 bg-green-50 text-green-800" : isChosen ? "border-red-400 bg-red-50 text-red-800" : "border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-400"}`}>
                    <span className="ml-2 inline-grid h-7 w-7 place-items-center rounded-full bg-white text-sm">{["أ", "ب", "ج"][optionIndex]}</span>
                    {option}
                  </button>
                );
              })}
            </div>
            {selected !== null && (
              <div role="status" className={`mt-5 rounded-2xl p-4 leading-7 ${correct ? "bg-green-50 text-green-900" : "bg-amber-50 text-amber-900"}`}>
                <p className="font-black">{correct ? "أحسنت! إجابة صحيحة ⭐" : "محاولة جيدة! الإجابة الصحيحة موضحة بالأخضر."}</p>
                <p className="mt-1 text-sm">{challenge.hint}</p>
                <button type="button" onClick={next} className="mt-4 rounded-xl bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800">{index === game.challenges.length - 1 ? "عرض النتيجة" : "التحدي التالي"}</button>
              </div>
            )}
          </>
        ) : (
          <div className="py-6 text-center">
            <div className="text-6xl">🏆</div>
            <h2 className="mt-4 text-2xl font-black text-slate-900">انتهى التحدي! أحسنت</h2>
            <p className="mt-3 text-lg text-slate-700">حصلت على <strong className="text-blue-700">{score}</strong> من 30 نقطة.</p>
            <p className="mt-2 text-sm text-slate-500">استمر في التدريب، فكل محاولة تجعلك أفضل.</p>
            <button type="button" onClick={restart} className="mt-6 rounded-xl bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800">العب مرة أخرى</button>
          </div>
        )}
      </section>
      <p className="text-center text-sm text-slate-500">إعداد ABASS ACADEMY · الأستاذ أسامة عباس</p>
    </div>
  );
}
