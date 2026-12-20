"use client";

import { useMemo, useState } from 'react';
import Link from 'next/link';

type Question = { section: string; text: string; options: string[]; answer: number; explanation: string };
type SaveState = { status: 'idle' | 'saving' | 'saved' | 'auth' | 'blocked' | 'error' };

const questions: Question[] = [
  { section: 'الجملة الاسمية', text: '«العلمُ نورٌ»؛ إعراب كلمة «نورٌ» هو:', options: ['مبتدأ مرفوع', 'خبر مرفوع', 'فاعل مرفوع', 'مفعول به منصوب'], answer: 1, explanation: 'نورٌ خبر المبتدأ «العلم» مرفوع، وعلامة رفعه الضمة.' },
  { section: 'الجملة الاسمية', text: '«الطالبانِ مجتهدانِ»؛ علامة رفع الخبر هي:', options: ['الضمة', 'الألف', 'الواو', 'الياء'], answer: 1, explanation: 'الخبر مثنى، وعلامة رفع المثنى الألف.' },
  { section: 'النواسخ', text: '«أصبح الجوُّ معتدلًا»؛ كلمة «معتدلًا» تعرب:', options: ['اسم أصبح', 'خبر أصبح منصوب', 'حال منصوب', 'نعت مرفوع'], answer: 1, explanation: 'أصبح من أخوات كان؛ ترفع الاسم وتنصب الخبر.' },
  { section: 'النواسخ', text: '«إنَّ الصدقَ منجاةٌ»؛ اسم إنَّ هو:', options: ['الصدقَ', 'إنَّ', 'منجاةٌ', 'ضمير مستتر'], answer: 0, explanation: 'اسم إنَّ منصوب، وهنا هو «الصدقَ» وعلامة نصبه الفتحة.' },
  { section: 'النواسخ', text: 'أي الجمل الآتية ضُبطت ضبطًا صحيحًا؟', options: ['كان الجوُّ جميلٌ', 'ليت الشبابَ عائدٌ', 'إنَّ الطالبَ متفوقٌ', 'أصبح العاملُ نشيطٌ'], answer: 2, explanation: 'إنَّ تنصب الاسم «الطالبَ» وترفع الخبر «متفوقٌ».' },
  { section: 'النواسخ', text: '«ما زال المجتهدُ ناجحًا»؛ نوع «ما زال» هو:', options: ['حرف ناسخ', 'فعل ناسخ ناقص', 'فعل تام', 'حرف جر'], answer: 1, explanation: 'ما زال من أخوات كان، وهو فعل ماضٍ ناقص يفيد الاستمرار.' },
  { section: 'المفاعيل', text: '«قرأ التلميذُ الدرسَ قراءةً متأنيةً»؛ كلمة «قراءةً» مفعول:', options: ['به', 'فيه', 'مطلق', 'لأجله'], answer: 2, explanation: 'قراءةً مصدر من لفظ الفعل «قرأ»، ولذلك فهي مفعول مطلق.' },
  { section: 'المفاعيل', text: '«سافرتُ طلبًا للعلم»؛ كلمة «طلبًا» تعرب:', options: ['مفعولًا به', 'مفعولًا لأجله', 'مفعولًا فيه', 'تمييزًا'], answer: 1, explanation: 'توضح سبب السفر، ولذلك تعرب مفعولًا لأجله.' },
  { section: 'المفاعيل', text: '«وضعتُ الكتابَ فوقَ المكتب»؛ كلمة «فوقَ» ظرف:', options: ['زمان', 'مكان', 'مصدر', 'حال'], answer: 1, explanation: 'فوقَ تدل على مكان حدوث الفعل، فهي مفعول فيه ظرف مكان.' },
  { section: 'المفاعيل', text: '«احترمتُ المعلمَ احترامًا»؛ إعراب «المعلمَ» هو:', options: ['فاعل', 'مفعول به', 'مفعول مطلق', 'مضاف إليه'], answer: 1, explanation: 'المعلمَ وقع عليه فعل الاحترام، فهو مفعول به منصوب.' },
  { section: 'التوابع', text: '«جاء الطالبُ المجتهدُ»؛ كلمة «المجتهد» هي:', options: ['بدل', 'نعت', 'توكيد', 'معطوف'], answer: 1, explanation: 'المجتهد وصف للطالب، ويتبعه في الإعراب؛ فهو نعت.' },
  { section: 'التوابع', text: '«حضر المديرُ نفسُه»؛ كلمة «نفسه» توكيد:', options: ['لفظي', 'معنوي', 'بدل', 'نعت'], answer: 1, explanation: 'نفس من ألفاظ التوكيد المعنوي، وتتبع المؤكَّد في إعرابه.' },
  { section: 'التوابع', text: '«قرأتُ الكتابَ والمجلةَ»؛ الواو تفيد:', options: ['التخيير', 'العطف', 'الاستدراك', 'التعليل'], answer: 1, explanation: 'الواو حرف عطف، والمجلة معطوفة على الكتاب.' },
  { section: 'التوابع', text: '«أعجبني الخليفةُ عمرُ»؛ كلمة «عمر» تعرب:', options: ['نعتًا', 'بدلًا مطابقًا', 'مفعولًا به', 'حالًا'], answer: 1, explanation: 'عمر هو نفسه الخليفة المقصود، فهو بدل مطابق مرفوع.' },
  { section: 'التوابع', text: 'أي الكلمات الآتية تصلح نعتًا في «اشتريتُ قلمًا ....»؟', options: ['جديدًا', 'جديدٌ', 'الجديدُ', 'جديدةً'], answer: 0, explanation: 'النعت يتبع المنعوت في الإعراب والتنكير والتذكير؛ قلمًا مذكر نكرة منصوب.' },
  { section: 'المجرورات', text: '«ذهبتُ إلى المدرسةِ»؛ علامة جر «المدرسة» هي:', options: ['الفتحة', 'الكسرة', 'الياء', 'الألف'], answer: 1, explanation: 'المدرسة اسم مفرد مجرور بحرف الجر إلى، وعلامة جره الكسرة.' },
  { section: 'المجرورات', text: '«كتابُ الطالبِ مفيدٌ»؛ كلمة «الطالب» تعرب:', options: ['نعتًا', 'مضافًا إليه مجرورًا', 'فاعلًا', 'خبرًا'], answer: 1, explanation: 'الطالب مضاف إليه مجرور؛ لأن كلمة كتاب أضيفت إليه.' },
  { section: 'المجرورات', text: 'أي حرف من الآتي يفيد الاستعانة غالبًا؟', options: ['من', 'إلى', 'الباء', 'عن'], answer: 2, explanation: 'تأتي الباء للاستعانة، مثل: كتبت بالقلم.' },
  { section: 'المنادى', text: '«يا طالبُ، اجتهد»؛ نوع المنادى هو:', options: ['مضاف', 'شبيه بالمضاف', 'نكرة مقصودة', 'نكرة غير مقصودة'], answer: 2, explanation: 'طالب مقصود بالنداء، مفرد غير مضاف؛ فهو نكرة مقصودة مبني على الضم.' },
  { section: 'المنادى', text: '«يا طالبَ العلمِ، اجتهد»؛ نوع المنادى:', options: ['علم مفرد', 'مضاف', 'نكرة مقصودة', 'نكرة غير مقصودة'], answer: 1, explanation: 'طالب أضيف إلى العلم، والمنادى المضاف منصوب.' },
  { section: 'الأساليب', text: '«لا تهملْ واجبك»؛ الأسلوب هو:', options: ['أمر', 'نهي', 'استفهام', 'تعجب'], answer: 1, explanation: 'لا الناهية تجزم المضارع، والجملة تفيد طلب الكف عن الإهمال.' },
  { section: 'الأساليب', text: '«ما أجملَ السماءَ!»؛ الأسلوب هو:', options: ['نداء', 'تعجب', 'شرط', 'قصر'], answer: 1, explanation: 'ما أفعلَه صيغة قياسية من صيغ التعجب.' },
  { section: 'الأساليب', text: '«متى تذاكرْ تتفوقْ»؛ «متى» اسم شرط:', options: ['للمكان', 'للزمان', 'للعاقل', 'لغير العاقل'], answer: 1, explanation: 'متى اسم شرط جازم يدل على الزمان.' },
  { section: 'الأساليب', text: '«إن تجتهدْ تنجحْ»؛ علامة جزم «تنجح» هي:', options: ['السكون', 'حذف حرف العلة', 'حذف النون', 'الفتحة'], answer: 0, explanation: 'تنجح فعل مضارع صحيح الآخر مجزوم، وعلامة جزمه السكون.' },
  { section: 'الأفعال', text: 'الفعل المضارع في «لن يتأخرَ المجتهد» منصوب بـ:', options: ['أن المضمرة', 'لن', 'كي', 'حتى'], answer: 1, explanation: 'لن حرف نصب ونفي واستقبال، وينصب الفعل المضارع بعده.' },
  { section: 'الأفعال', text: '«لم يسعَ الطالبُ إلى الشر»؛ علامة جزم «يسع» هي:', options: ['السكون', 'حذف حرف العلة', 'حذف النون', 'الكسرة'], answer: 1, explanation: 'يسعى فعل معتل الآخر بالألف، ويجزم بحذف حرف العلة.' },
  { section: 'الأفعال', text: 'أي الأفعال الآتية من الأفعال الخمسة؟', options: ['يكتبون', 'يكتبُ', 'اكتبْ', 'كتبوا'], answer: 0, explanation: 'يكتبون مضارع اتصلت به واو الجماعة، وهو من الأفعال الخمسة.' },
  { section: 'الإعراب', text: '«المعلمون مخلصون»؛ علامة رفع «المعلمون» هي:', options: ['الضمة', 'الألف', 'الواو', 'الياء'], answer: 2, explanation: 'المعلمون جمع مذكر سالم، وعلامة رفعه الواو.' },
  { section: 'الإعراب', text: '«رأيتُ الطالبينِ»؛ علامة نصب «الطالبين» هي:', options: ['الفتحة', 'الياء', 'الألف', 'الكسرة'], answer: 1, explanation: 'الطالبين مثنى، وعلامة نصبه الياء.' },
  { section: 'الإعراب', text: '«المعلماتُ نشيطاتٌ»؛ علامة رفع «المعلمات» هي:', options: ['الضمة', 'الواو', 'الألف', 'الكسرة'], answer: 0, explanation: 'المعلمات جمع مؤنث سالم مرفوع، وعلامة رفعه الضمة.' },
];

const letters = ['أ', 'ب', 'ج', 'د'];

export default function SecondPrepGrammarExam() {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [started, setStarted] = useState(false);
  const [save, setSave] = useState<SaveState>({ status: 'idle' });
  const score = useMemo(() => questions.reduce((total, q, i) => total + (answers[i] === q.answer ? 1 : 0), 0), [answers]);
  const sections = [...new Set(questions.map(q => q.section))];
  const answered = Object.keys(answers).length;
  const percent = Math.round((score / questions.length) * 100);

  async function saveAttempt() {
    setSave({ status: 'saving' });
    try {
      const res = await fetch('/api/exam-attempts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      if (res.ok) { setSave({ status: 'saved' }); return; }
      if (res.status === 401) { setSave({ status: 'auth' }); return; }
      if (res.status === 403) { setSave({ status: 'blocked' }); return; }
      setSave({ status: 'error' });
    } catch { setSave({ status: 'error' }); }
  }

  function finish() {
    setSubmitted(true);
    setStarted(false);
    void saveAttempt();
  }

  function restart() { setAnswers({}); setSubmitted(false); setShowReview(false); setStarted(false); setSave({ status: 'idle' }); }

  return (
    <div className="mx-auto max-w-4xl space-y-6" dir="rtl">
      <div className="rounded-3xl bg-gradient-to-l from-[#0d2856] via-[#17447c] to-[#27618d] p-6 text-white shadow-xl sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="rounded-full border border-[#e8c66e]/60 bg-white/10 px-4 py-2 text-sm font-bold text-[#ffe6a1]">اختبار تفاعلي شامل</span>
          <span className="text-sm font-bold text-white/80">الترم الأول · 2026 / 2027</span>
        </div>
        <h1 className="mt-5 text-3xl font-black leading-relaxed sm:text-4xl">الشامل في النحو</h1>
        <p className="mt-2 text-lg font-bold text-[#ffe6a1]">الصف الثاني الإعدادي</p>
        <p className="mt-4 max-w-2xl leading-8 text-white/90">تدريب شامل من إعداد ABASS ACADEMY، بأسئلة اختيار من متعدد وتصحيح فوري مع تفسير الإجابات.</p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[['عدد الأسئلة','30'],['الدرجة النهائية','30'],['الزمن المقترح','45 دقيقة'],['الأقسام',String(sections.length)]].map(([label,value]) => <div key={label} className="rounded-2xl border border-white/15 bg-white/10 p-3"><div className="text-xs text-white/70">{label}</div><div className="mt-1 text-xl font-black">{value}</div></div>)}
        </div>
      </div>

      {!started && !submitted && <section className="card space-y-4 text-center">
        <div className="text-5xl">📝</div><h2 className="text-2xl font-black text-navy">استعد لقياس مستواك</h2>
        <p className="leading-8 text-navy/70">سجّل الدخول بحساب الطالب النشط حتى تُحفظ نتيجتك في ملفك الدراسي. أجب عن الأسئلة الثلاثين واختر إجابة واحدة لكل سؤال.</p>
        <button className="btn-gold w-full sm:w-auto" onClick={() => setStarted(true)}>ابدأ الاختبار</button>
      </section>}

      {started && !submitted && <>
        <div className="sticky top-2 z-10 rounded-2xl border border-gold/40 bg-white/95 p-3 shadow-md backdrop-blur">
          <div className="flex items-center justify-between gap-3 text-sm font-bold"><span>التقدم: {answered} من {questions.length}</span><span>{Math.round(answered/questions.length*100)}٪</span></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{width: (answered/questions.length*100)+'%'}} /></div>
        </div>
        {sections.map(section => <section key={section} className="space-y-3">
          <h2 className="flex items-center gap-3 text-xl font-black text-navy"><span className="h-7 w-1.5 rounded-full bg-gold" />{section}</h2>
          {questions.map((q,i) => q.section === section ? <article key={i} className="card space-y-4">
            <div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-navy text-sm font-black text-white">{i+1}</span><h3 className="pt-1 font-extrabold leading-8">{q.text}</h3></div>
            <div className="grid gap-2 sm:grid-cols-2">
              {q.options.map((option,j) => <button key={j} type="button" onClick={() => setAnswers(old => ({...old,[i]:j}))} className={`min-h-12 rounded-xl border px-4 py-3 text-right font-semibold transition ${answers[i] === j ? 'border-gold bg-amber-50 text-navy ring-2 ring-gold/30' : 'border-slate-200 bg-white hover:border-gold/70 hover:bg-amber-50/40'}`}><span className="ml-2 inline-grid h-7 w-7 place-items-center rounded-lg bg-slate-100 text-sm">{letters[j]}</span>{option}</button>)}
            </div>
          </article> : null)}
        </section>)}
        <div className="card flex flex-col items-center gap-3 text-center">
          <p className="font-bold">أجبت عن {answered} سؤالًا من أصل {questions.length}.</p>
          <button disabled={answered !== questions.length} onClick={finish} className="btn w-full sm:w-auto">{answered === questions.length ? 'إنهاء الاختبار وعرض النتيجة' : 'أجب عن جميع الأسئلة للإنهاء'}</button>
          <p className="text-xs text-slate-500">لن تظهر النتيجة إلا بعد الإجابة عن جميع الأسئلة.</p>
        </div>
      </>}

      {submitted && <>
        <section className="card text-center">
          <div className="text-5xl">{percent >= 85 ? '🏆' : percent >= 65 ? '⭐' : '📚'}</div>
          <p className="mt-3 text-sm font-bold text-gold-700">نتيجتك في اختبار النحو</p>
          <div className="my-2 text-5xl font-black text-navy">{score}<span className="text-2xl text-slate-400"> / {questions.length}</span></div>
          <p className="text-lg font-extrabold">{percent >= 85 ? 'ممتاز! أداء رائع' : percent >= 65 ? 'جيد جدًا، واصل التقدم' : 'بداية جيدة؛ راجع الشرح وحاول مرة أخرى'}</p>
          <p className="mt-2 text-slate-600">النسبة المئوية: {percent}٪ · الإجابات الصحيحة: {score} · تحتاج إلى مراجعة: {questions.length-score}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3"><button className="btn" onClick={() => setShowReview(v=>!v)}>{showReview ? 'إخفاء المراجعة' : 'مراجعة الإجابات والتفسيرات'}</button><button className="btn-gold" onClick={restart}>إعادة الاختبار</button></div>
          {save.status !== 'idle' && <div className={`mt-4 rounded-xl border p-3 text-sm leading-7 ${save.status === 'saved' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : save.status === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
            {save.status === 'saving' && 'جارٍ حفظ نتيجتك في سجلك الدراسي…'}
            {save.status === 'saved' && <>تم حفظ النتيجة في سجلك الدراسي. <Link href="/dashboard/exam-results" className="font-bold underline">شاهد سجل نتائجي</Link></>}
            {save.status === 'auth' && <>النتيجة ظاهرة هنا، لكنها لم تُحفظ لأنك غير مسجل الدخول. <Link href="/login" className="font-bold underline">سجّل الدخول بحساب الطالب</Link> ثم أعد الاختبار لحفظها في سجلك.</>}
            {save.status === 'blocked' && <>النتيجة لم تُحفظ: الحساب غير نشط أو ليس حساب طالب. تواصل مع إدارة الأكاديمية.</>}
            {save.status === 'error' && <span>تعذر حفظ النتيجة الآن. <button type="button" onClick={saveAttempt} className="font-bold underline">إعادة المحاولة</button></span>}
          </div>}
        </section>
        {showReview && <section className="space-y-3">
          <h2 className="text-xl font-black text-navy">مراجعة الإجابات</h2>
          {questions.map((q,i) => <article key={i} className={`card border-r-4 ${answers[i]===q.answer ? 'border-r-emerald-500' : 'border-r-rose-500'} space-y-2`}>
            <div className="font-extrabold">{i+1}. {q.text}</div>
            <p className={answers[i]===q.answer ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>إجابتك: {q.options[answers[i]]}</p>
            {answers[i]!==q.answer && <p className="font-bold text-emerald-700">الإجابة الصحيحة: {q.options[q.answer]}</p>}
            <p className="rounded-xl bg-slate-50 p-3 leading-7 text-slate-700">💡 {q.explanation}</p>
          </article>)}
        </section>}
      </>}

      <footer className="rounded-2xl border border-gold/40 bg-[#fffaf0] p-5 text-center">
        <div className="font-black text-navy">ABASS ACADEMY</div><div className="mt-1 text-sm font-bold text-slate-600">الأستاذ أسامة عباس · معلم خبير لغة عربية</div>
        <div className="mt-3 flex flex-wrap justify-center gap-4 text-sm"><Link href="/dashboard/exam-results" className="font-bold text-navy underline">سجل نتائجي</Link><Link href="/courses" className="font-bold text-navy underline">العودة إلى الكورسات</Link><Link href="/" className="font-bold text-navy underline">الصفحة الرئيسية</Link></div>
      </footer>
    </div>
  );
}
