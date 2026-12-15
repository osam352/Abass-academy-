"use client";

import { useMemo, useRef, useState } from "react";

type Question = { prompt: string; options: string[]; answer: string; explain: string; hint: string };
type Stage = { title: string; icon: string; description: string; questions: Question[] };

const stages: Stage[] = [
  {
    title: "مغامرة الحروف",
    icon: "🔤",
    description: "نتعرف الحروف ونميز أشكالها ونقاطها.",
    questions: [
      { prompt: "أي حرف له نقطة أسفل جسمه؟", options: ["ب", "ت", "ج"], answer: "ب", explain: "حرف الباء له نقطة واحدة أسفل جسم الحرف.", hint: "انظر إلى مكان النقطة." },
      { prompt: "أي حرف له نقطتان فوقه؟", options: ["ب", "ت", "ث"], answer: "ت", explain: "التاء فوقها نقطتان، أما الباء فنقطتها أسفلها.", hint: "عدّ النقطتين فوق الحرف." },
      { prompt: "أي حرف بلا نقاط من هذه الحروف؟", options: ["ح", "ج", "خ"], answer: "ح", explain: "الحاء بلا نقطة، والجيم تحتها نقطة، والخاء فوقها نقطة.", hint: "قارن الحاء بالجيم والخاء." },
      { prompt: "أي حرف له نقطة أسفل جسمه؟", options: ["ج", "ح", "خ"], answer: "ج", explain: "الجيم تحتها نقطة، والحاء بلا نقاط، والخاء فوقها نقطة.", hint: "تذكر عائلة ج ح خ ومكان النقطة في كل حرف." }
    ]
  },
  {
    title: "صيّاد الأصوات",
    icon: "👂",
    description: "استمع إلى أول صوت في الكلمة واختر الحرف.",
    questions: [
      { prompt: "كلمة «أسد» تبدأ بأي حرف؟", options: ["أ", "ب", "م"], answer: "أ", explain: "نسمع صوت الألف في بداية كلمة أسد.", hint: "انطق الكلمة ببطء." },
      { prompt: "كلمة «باب» تبدأ بأي حرف؟", options: ["ت", "ب", "د"], answer: "ب", explain: "أول صوت في كلمة باب هو الباء.", hint: "كرر: باااب." },
      { prompt: "كلمة «موز» تبدأ بأي حرف؟", options: ["ح", "م", "ج"], answer: "م", explain: "تبدأ كلمة موز بصوت الميم.", hint: "لاحظ حركة الشفتين عند نطق أول صوت." },
      { prompt: "أي كلمة تبدأ بصوت الخاء؟", options: ["خبز", "جمل", "دب"], answer: "خبز", explain: "كلمة خبز تبدأ بحرف الخاء.", hint: "ابحث عن الصوت خ في بداية الكلمة." }
    ]
  },
  {
    title: "كنز أسرتي وكلماتي",
    icon: "🏡",
    description: "نقرأ كلمات الوحدة ونتذكر قصة أميرة.",
    questions: [
      { prompt: "ما الكلمة التي تعني الوالد؟", options: ["أب", "أم", "أخت"], answer: "أب", explain: "كلمة أب تدل على الوالد.", hint: "فكر في أفراد الأسرة." },
      { prompt: "ما اسم أخت أميرة في القصة التي درسناها؟", options: ["سارة", "منى", "هند"], answer: "سارة", explain: "اسم أخت أميرة في درس الاستماع هو سارة.", hint: "تذكر اسم الأخت في قصة أميرة." },
      { prompt: "أكمل الكلمة: أ + خ + ت = ؟", options: ["أخت", "أب", "أم"], answer: "أخت", explain: "عند دمج الحروف أ وخ وت تتكون كلمة أخت.", hint: "ادمج الأصوات بالترتيب." },
      { prompt: "أي سلوك يحافظ على نظافة الفصل؟", options: ["إلقاء الورق في السلة", "ترك الورق على الأرض", "اللعب بالمقاعد"], answer: "إلقاء الورق في السلة", explain: "نضع المهملات في سلة القمامة لنحافظ على نظافة الفصل.", hint: "اختر السلوك الذي يجعل الفصل نظيفًا." }
    ]
  },
  {
    title: "كوّن الكلمة",
    icon: "🧩",
    description: "نختار الحرف الناقص ونكوّن كلمات قصيرة.",
    questions: [
      { prompt: "أكمل: __اب (شيء نفتح به الباب).", options: ["ب", "ت", "م"], answer: "ب", explain: "نضع الباء في البداية فتكون الكلمة: باب.", hint: "قل الكلمة ببطء: باااب." },
      { prompt: "أكمل: __وز (فاكهة صفراء).", options: ["م", "س", "ر"], answer: "م", explain: "نضع الميم في البداية فتكون الكلمة: موز.", hint: "ما أول صوت تسمعه في كلمة موز؟" },
      { prompt: "أكمل: __مل (حيوان له سنام).", options: ["ج", "ح", "خ"], answer: "ج", explain: "نضع الجيم في البداية فتكون الكلمة: جمل.", hint: "تبدأ الكلمة بصوت ج." },
      { prompt: "أكمل: __هر (نراه في السماء).", options: ["ق", "ن", "ز"], answer: "ق", explain: "نضع القاف في البداية فتكون الكلمة: قمر.", hint: "الكلمة هي قمر، ما حرفها الأول؟" }
    ]
  }
];

export default function GradeOnePlayPage() {
  const [stageIndex, setStageIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [lionPlaying, setLionPlaying] = useState(false);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const lionAudio = useRef<HTMLAudioElement | null>(null);

  function speakArabic(text: string, label: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeaking("unsupported");
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    setSpeaking("loading");

    let started = false;
    const startSpeaking = () => {
      if (started) return;
      started = true;
      const voices = synth.getVoices();
      const arabicVoice = voices.find((voice) => voice.lang.toLowerCase() === "ar-eg")
        || voices.find((voice) => voice.lang.toLowerCase().startsWith("ar"));
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "ar-EG";
      utterance.rate = 0.82;
      utterance.pitch = 1.12;
      if (arabicVoice) utterance.voice = arabicVoice;
      utterance.onstart = () => setSpeaking(label);
      utterance.onend = () => setSpeaking(null);
      utterance.onerror = () => setSpeaking("unavailable");
      synth.speak(utterance);
      synth.resume();
    };

    // On many Android phones, the voice list is populated after the page first loads.
    const voices = synth.getVoices();
    if (voices.length > 0) {
      startSpeaking();
    } else {
      const onVoicesChanged = () => {
        if (synth.getVoices().length > 0) {
          synth.removeEventListener("voiceschanged", onVoicesChanged);
          startSpeaking();
        }
      };
      synth.addEventListener("voiceschanged", onVoicesChanged);
      window.setTimeout(() => {
        synth.removeEventListener("voiceschanged", onVoicesChanged);
        startSpeaking();
      }, 900);
    }
  }

  function playLion() {
    if (!lionAudio.current) {
      lionAudio.current = new Audio("https://commons.wikimedia.org/wiki/Special:Redirect/file/Lion_raring-sound1TamilNadu178.ogg");
      lionAudio.current.onended = () => setLionPlaying(false);
      lionAudio.current.onerror = () => setLionPlaying(false);
    }
    lionAudio.current.currentTime = 0;
    setLionPlaying(true);
    void lionAudio.current.play().catch(() => setLionPlaying(false));
  }
  const stage = stages[stageIndex];
  const question = stage.questions[questionIndex];
  const isCorrect = choice === question.answer;
  const total = useMemo(() => stages.reduce((sum, item) => sum + item.questions.length, 0), []);

  function chooseStage(index: number) {
    setStageIndex(index); setQuestionIndex(0); setChoice(null); setCompleted(false);
  }
  function next() {
    if (questionIndex < stage.questions.length - 1) { setQuestionIndex((v) => v + 1); setChoice(null); return; }
    if (stageIndex < stages.length - 1) { setStageIndex((v) => v + 1); setQuestionIndex(0); setChoice(null); return; }
    setCompleted(true);
  }
  function restart() { setStageIndex(0); setQuestionIndex(0); setChoice(null); setScore(0); setCompleted(false); }

  return (
    <div className="mx-auto max-w-4xl space-y-6" dir="rtl">
      <section className="rounded-3xl bg-gradient-to-l from-indigo-950 via-blue-800 to-sky-600 p-6 text-white shadow-lg sm:p-9">
        <p className="font-bold text-amber-300">ABASS ACADEMY · الصف الأول الابتدائي</p>
        <h1 className="mt-3 text-3xl font-black sm:text-4xl">🌟 أبطال اللغة العربية</h1>
        <p className="mt-3 leading-8 text-white/90">نتعلم حروفنا وكلماتنا وقصصنا من خلال مغامرات قصيرة وأسئلة ممتعة.</p>
        <div className="mt-5 flex flex-wrap gap-3 text-sm font-bold">
          <span className="rounded-full bg-white/15 px-4 py-2">⭐ نقاطك: {score}</span>
          <span className="rounded-full bg-white/15 px-4 py-2">🎯 {total} تحديًا</span>
          <span className="rounded-full bg-white/15 px-4 py-2">📚 الوحدة الأولى: أسرتي</span>
        </div>
      </section>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-950">
        هذه ألعاب تدريبية من إعداد الأكاديمية، مبنية على المهارات والدروس المنشورة للصف الأول، وتساعد على المراجعة ولا تستبدل كتاب المدرسة أو نصوصه.
      </div>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="مراحل التعلم">
        {stages.map((item, index) => (
          <button key={item.title} type="button" onClick={() => chooseStage(index)} aria-pressed={stageIndex === index}
            className={`rounded-2xl border-2 p-4 text-right transition hover:shadow-md ${stageIndex === index ? "border-blue-600 bg-blue-50" : "border-slate-200 bg-white"}`}>
            <span className="text-3xl">{item.icon}</span>
            <span className="mt-2 block font-black text-slate-900">{item.title}</span>
            <span className="mt-1 block text-sm leading-6 text-slate-600">{item.description}</span>
          </button>
        ))}
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        {!completed ? <>
          <div className="flex items-center justify-between gap-3 text-sm font-bold text-slate-600">
            <span>{stage.title} · سؤال {questionIndex + 1} من {stage.questions.length}</span>
            <span>المرحلة {stageIndex + 1} من {stages.length}</span>
          </div>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${((questionIndex + 1) / stage.questions.length) * 100}%` }} />
          </div>
          {stageIndex === 0 && questionIndex === 0 && <div className="mt-6 overflow-hidden rounded-2xl border-2 border-amber-200 bg-amber-50">
            <div className="grid items-center gap-4 p-4 sm:grid-cols-2">
              <img src="https://images.unsplash.com/photo-1546182990-dffeafbe841d?w=900&auto=format&fit=crop&q=85" alt="أسد" className="h-48 w-full rounded-xl object-cover" loading="lazy" />
              <div className="text-center sm:text-right">
                <p className="text-sm font-bold text-amber-800">هيا نتعلم حرف الألف</p>
                <p className="mt-1 text-5xl font-black text-slate-900">أ</p>
                <p className="mt-2 text-2xl font-black text-slate-900">أَسَد 🦁</p>
                <p className="mt-2 text-sm leading-6 text-slate-700">استمع إلى نطق الحرف، ثم الكلمة، وكرر بصوتك.</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                  <button type="button" onClick={() => speakArabic("أَ", "letter")} className="rounded-xl bg-blue-700 px-4 py-3 font-bold text-white hover:bg-blue-800">{speaking === "letter" ? "🔊 يُنطق الحرف..." : "🔊 اسمع الحرف (أَ)"}</button>
                  <button type="button" onClick={() => speakArabic("أَسَد", "word")} className="rounded-xl bg-indigo-700 px-4 py-3 font-bold text-white hover:bg-indigo-800">{speaking === "word" ? "🔊 تُنطق الكلمة..." : "🔊 اسمع كلمة أسد"}</button>
                  <button type="button" onClick={playLion} className="rounded-xl bg-amber-600 px-4 py-3 font-bold text-white hover:bg-amber-700">{lionPlaying ? "🔊 زئير الأسد..." : "🦁 اسمع زئير الأسد"}</button>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-500">{speaking === "unavailable" ? "تعذر تشغيل النطق. تأكد من تفعيل محرك تحويل النص إلى كلام وتثبيت صوت عربي في إعدادات الهاتف." : speaking === "unsupported" ? "المتصفح لا يدعم النطق الصوتي." : speaking === "loading" ? "جارٍ تجهيز الصوت..." : "النطق الآلي بنبرة مرحة؛ يعتمد توفر الصوت العربي على إعدادات الهاتف."}</p>
              </div>
            </div>
            <p className="px-4 pb-3 text-xs text-slate-500">الصوت: تسجيل أسد من Wikimedia Commons (ملكية عامة).</p>
          </div>}
          <h2 className="mt-7 text-xl font-black leading-9 text-slate-900 sm:text-2xl">{question.prompt}</h2>
          <div className="mt-5 grid gap-3">
            {question.options.map((option, index) => {
              const selected = choice === option;
              const answer = choice !== null && option === question.answer;
              return <button key={option} type="button" disabled={choice !== null}
                onClick={() => { setChoice(option); if (option === question.answer) setScore((v) => v + 10); }}
                className={`rounded-xl border-2 p-4 text-right text-lg font-bold transition disabled:cursor-default ${answer ? "border-green-500 bg-green-50 text-green-900" : selected ? "border-orange-400 bg-orange-50 text-orange-900" : "border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-400"}`}>
                <span className="ml-3 inline-grid h-8 w-8 place-items-center rounded-full bg-white text-sm">{["أ", "ب", "ج"][index]}</span>{option}
              </button>;
            })}
          </div>
          {choice !== null && <div role="status" className={`mt-5 rounded-2xl p-4 leading-7 ${isCorrect ? "bg-green-50 text-green-950" : "bg-amber-50 text-amber-950"}`}>
            <p className="font-black">{isCorrect ? "أحسنت يا بطل! ⭐" : "محاولة جميلة! هيا نتعلم معًا."}</p>
            <p className="mt-1 text-sm">{question.explain}</p>
            <p className="mt-2 text-xs opacity-80">تلميح: {question.hint}</p>
            <button type="button" onClick={next} className="mt-4 rounded-xl bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800">{questionIndex === stage.questions.length - 1 && stageIndex === stages.length - 1 ? "اعرض نتيجتي 🏆" : "التالي ←"}</button>
          </div>}
        </> : <div className="py-7 text-center">
          <div className="text-6xl">🏆</div>
          <h2 className="mt-4 text-2xl font-black text-slate-900">أكملت مغامرة أبطال العربية!</h2>
          <p className="mt-3 text-lg text-slate-700">جمعت <strong className="text-blue-700">{score}</strong> نقطة من {total * 10}.</p>
          <p className="mt-2 text-sm text-slate-600">كل مرة تتدرب فيها تصبح قارئًا أفضل.</p>
          <button type="button" onClick={restart} className="mt-6 rounded-xl bg-blue-700 px-6 py-3 font-bold text-white">العب من جديد</button>
        </div>}
      </section>
      <p className="text-center text-sm text-slate-500">ABASS ACADEMY · الأستاذ أسامة عباس</p>
    </div>
  );
}
