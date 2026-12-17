"use client";

import { useMemo, useState } from "react";

type Question = {
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
};

const practice: Record<string, Question[]> = {
  "اسم الفاعل": [
    { prompt: "استخرج اسم الفاعل من الجملة: «الطالب كاتبٌ الدرسَ».", options: ["الطالب", "كاتب", "الدرس"], answer: 1, explanation: "«كاتب» اسم فاعل من الفعل «كتب»، ويدل على من قام بالكتابة." },
    { prompt: "اسم الفاعل من الفعل الثلاثي (قَرَأَ) هو:", options: ["مَقْروء", "قارئ", "قِراءة"], answer: 1, explanation: "نصوغ اسم الفاعل من الفعل الثلاثي على وزن فاعل: قرأ ← قارئ." },
    { prompt: "اختر اسم الفاعل من الفعل (استخرج):", options: ["مُسْتَخْرَج", "مُسْتَخْرِج", "استخراج"], answer: 1, explanation: "من غير الثلاثي نصوغ اسم الفاعل من المضارع مع إبدال حرف المضارعة ميمًا مضمومة وكسر ما قبل الآخر." }
  ],
  "نص الاستماع: سيدة المقاومة المصرية – آمنة دهشان": [
    { prompt: "ما الفكرة الرئيسة للدرس؟", options: ["دور آمنة دهشان في مساندة أبناء وطنها", "وصف مدينة سياحية", "شرح قواعد النحو"], answer: 0, explanation: "يركز الدرس على دور آمنة دهشان في مساندة أبناء وطنها وقيمة العمل النافع." },
    { prompt: "أي قيمة يبرزها الدرس؟", options: ["الأنانية", "الإخلاص والتعاون", "إهمال المسؤولية"], answer: 1, explanation: "يعرض الدرس قيم الإخلاص والتعاون وتحمل المسؤولية والانتماء." },
    { prompt: "ما معنى كلمة «انخرطت» كما وردت في المفردات؟", options: ["ابتعدت", "شاركت واندَمَجت في العمل", "ترددت"], answer: 1, explanation: "انخرطت تعني شاركت واندَمَجت في العمل." },
    { prompt: "ما المقصود بـ«الإسعافات الأولية»؟", options: ["مساعدة عاجلة قبل الرعاية الطبية المتخصصة", "برنامج إذاعي", "تدريب رياضي"], answer: 0, explanation: "هي مساعدة عاجلة تقدم للمحتاج قبل وصوله إلى الرعاية الطبية المتخصصة." },
    { prompt: "أي مهارة تساعد على فهم نص الاستماع؟", options: ["تجاهل ترتيب الأحداث", "تمييز الفكرة الرئيسة عن التفاصيل الداعمة", "حفظ الكلمات دون فهم"], answer: 1, explanation: "من مهارات الاستماع تحديد الفكرة الرئيسة وتمييزها عن التفاصيل الداعمة." }
  ],
  "اسم الزمان": [
    { prompt: "ما اسم الزمان من الفعل (وَعَدَ – يَعِدُ)؟", options: ["مَوْعِد", "واعِد", "مَوْعود"], answer: 0, explanation: "مَوْعِد يدل على وقت الوعد، وهو اسم زمان." },
    { prompt: "في جملة «موعدُ المباراة مساءً» كلمة موعد تدل على:", options: ["من قام بالفعل", "زمن وقوع الحدث", "أداة الفعل"], answer: 1, explanation: "نسأل: متى المباراة؟ مساءً؛ لذلك موعد اسم زمان." },
    { prompt: "اسم الزمان من (طَلَعَ – يَطْلُعُ) هو:", options: ["مَطْلَع", "طالِع", "مَطْلوع"], answer: 0, explanation: "مَطْلَع على وزن مَفْعَل، ويدل على وقت الطلوع في سياق مثل مطلع الفجر." },
    { prompt: "أي الجملتين تتضمن اسم زمان؟", options: ["الملعب واسع", "موعد السفر صباحًا", "المفتاح جديد"], answer: 1, explanation: "موعد السفر يحدد وقت السفر، فهو اسم زمان." }
  ],
  "اسم المكان": [
    { prompt: "اسم المكان يدل على:", options: ["وقت وقوع الفعل", "موضع وقوع الفعل", "من قام بالفعل"], answer: 1, explanation: "اسم المكان يجيب عن سؤال: أين وقع الفعل؟" },
    { prompt: "في جملة «يلعب التلاميذ في الملعب» كلمة الملعب:", options: ["اسم مكان", "اسم زمان", "اسم فاعل"], answer: 0, explanation: "الملعب هو الموضع الذي يحدث فيه اللعب." },
    { prompt: "اسم المكان من (دَخَلَ – يَدْخُلُ) هو:", options: ["داخِل", "مَدْخَل", "مَدْخول"], answer: 1, explanation: "مَدْخَل يدل على موضع الدخول." },
    { prompt: "أي الكلمات الآتية تدل على مكان؟", options: ["مَغْرِب الشمس", "مَلْعَب المدرسة", "موعد اللقاء"], answer: 1, explanation: "ملعب المدرسة موضع اللعب، أما موعد اللقاء فيدل على الزمن." }
  ],
  "اسم المفعول": [
    { prompt: "اسم المفعول من الفعل الثلاثي (كَتَبَ) هو:", options: ["كاتِب", "مَكْتوب", "مَكْتَب"], answer: 1, explanation: "اسم المفعول من كتب هو مكتوب على وزن مفعول." },
    { prompt: "كلمة «مُكْرَم» تدل على:", options: ["من قام بالإكرام", "من وقع عليه الإكرام", "زمن الإكرام"], answer: 1, explanation: "فتح ما قبل الآخر في مُكرَم يميز اسم المفعول من مُكرِم اسم الفاعل." },
    { prompt: "اختر اسم المفعول من (استخرج):", options: ["مُسْتَخْرِج", "مُسْتَخْرَج", "مُسْتَخْرِجَة"], answer: 1, explanation: "من غير الثلاثي يصاغ اسم المفعول من المضارع المبني للمجهول مع فتح ما قبل الآخر." },
    { prompt: "في «هذا واجب مكتوب» إعراب مكتوب:", options: ["نعت مرفوع", "فاعل مرفوع", "مفعول به منصوب"], answer: 0, explanation: "مكتوب وصف للواجب، فهو نعت مرفوع وعلامة رفعه الضمة." }
  ],
  "اسم الآلة": [
    { prompt: "اسم الآلة هو ما دل على:", options: ["الأداة التي يؤدى بها الفعل", "مكان الفعل", "زمن الفعل"], answer: 0, explanation: "المفتاح أداة نفتح بها، لذلك هو اسم آلة." },
    { prompt: "وزن كلمة «مفتاح» هو:", options: ["مِفْعَل", "مِفْعَال", "مِفْعَلَة"], answer: 1, explanation: "مفتاح على وزن مِفْعَال." },
    { prompt: "أي الكلمات الآتية اسم آلة؟", options: ["مَلْعَب", "مِكْنَسَة", "مَوْعِد"], answer: 1, explanation: "المكنسة أداة التنظيف، فهي اسم آلة على وزن مِفْعَلَة." },
    { prompt: "كلمة «مِبْرَد» على وزن:", options: ["مِفْعَل", "مِفْعَال", "مِفْعَلَة"], answer: 0, explanation: "مِبْرَد على وزن مِفْعَل." }
  ],
  "صيغ المبالغة": [
    { prompt: "صيغ المبالغة تدل على:", options: ["حدوث الفعل مرة واحدة", "كثرة الفعل أو قوة الصفة", "مكان وقوع الفعل"], answer: 1, explanation: "صيغة المبالغة تقوي معنى الصفة أو تدل على كثرة حدوث الفعل." },
    { prompt: "كلمة «صبور» على وزن:", options: ["فعّال", "فعول", "فعيل"], answer: 1, explanation: "صبور على وزن فعول، وتدل على كثرة الصبر." },
    { prompt: "أي الكلمات الآتية صيغة مبالغة؟", options: ["مكتوب", "غفّار", "كاتب"], answer: 1, explanation: "غفّار على وزن فعّال، وتدل على كثرة المغفرة." },
    { prompt: "كلمة «رحيم» على وزن:", options: ["فعيل", "مِفعال", "فَعِل"], answer: 0, explanation: "رحيم على وزن فعيل، وهو من أوزان صيغ المبالغة المشهورة." }
  ]
};

export function InteractivePractice({ topic }: { topic: string }) {
  const questions = useMemo(() => practice[topic] ?? [], [topic]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  if (!questions.length) return null;
  const completed = Object.keys(answers).length === questions.length;
  const score = questions.reduce((sum, q, i) => sum + (answers[i] === q.answer ? 1 : 0), 0);

  function choose(questionIndex: number, optionIndex: number) {
    setAnswers(current => current[questionIndex] === undefined ? { ...current, [questionIndex]: optionIndex } : current);
  }

  return (
    <section className="rounded-3xl border-2 border-sky-200 bg-gradient-to-br from-sky-50 via-white to-emerald-50 p-4 shadow-sm sm:p-6" dir="rtl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-extrabold text-sky-800">ABASS ACADEMY · تدريب تفاعلي</p>
          <h2 className="mt-1 text-xl font-black text-slate-900">اختبر فهمك: {topic}</h2>
        </div>
        <span className="rounded-full bg-white px-3 py-2 text-sm font-bold text-sky-900 shadow-sm">{Object.keys(answers).length} / {questions.length} إجابات</span>
      </div>
      <div className="space-y-4">
        {questions.map((q, i) => {
          const selected = answers[i];
          const checked = selected !== undefined;
          const correct = selected === q.answer;
          return (
            <article key={i} className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="font-extrabold leading-7 text-slate-900">{i + 1}. {q.prompt}</h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {q.options.map((option, j) => {
                  const isRight = checked && j === q.answer;
                  const isWrong = checked && selected === j && !correct;
                  return (
                    <button key={j} type="button" disabled={checked} onClick={() => choose(i, j)}
                      className={`rounded-xl border px-3 py-3 text-right font-bold transition ${isRight ? "border-emerald-500 bg-emerald-50 text-emerald-900" : isWrong ? "border-rose-400 bg-rose-50 text-rose-900" : "border-slate-200 bg-slate-50 text-slate-800 hover:border-sky-400 hover:bg-sky-50"} disabled:cursor-default`}>
                      {["أ", "ب", "ج"][j]}. {option}
                    </button>
                  );
                })}
              </div>
              {checked && <div className={`mt-3 rounded-xl p-3 text-sm leading-7 ${correct ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"}`}>
                <strong>{correct ? "✓ إجابة صحيحة!" : "✗ ليست الإجابة الصحيحة."}</strong> {q.explanation}
              </div>}
            </article>
          );
        })}
      </div>
      {completed && <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center">
        <p className="text-lg font-black text-amber-950">نتيجتك: {score} من {questions.length}</p>
        <p className="mt-1 font-bold text-amber-900">{score === questions.length ? "ممتاز! أتقنت الدرس." : score >= 2 ? "أحسنت، راجع التغذية الراجعة وحاول مرة أخرى." : "راجع الشرح ثم أعد التدريب."}</p>
        <button type="button" onClick={() => setAnswers({})} className="mt-3 rounded-xl bg-sky-700 px-5 py-3 font-extrabold text-white hover:bg-sky-800">إعادة التدريب</button>
      </div>}
    </section>
  );
}
