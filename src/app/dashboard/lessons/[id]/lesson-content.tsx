import { InteractivePractice } from './interactive-practice';
import { readBodyBlocks, type BodyBlock } from '@/lib/lesson-body';

const sectionStyles = ['border-sky-200 bg-sky-50','border-emerald-200 bg-emerald-50','border-violet-200 bg-violet-50','border-amber-200 bg-amber-50','border-rose-200 bg-rose-50'];
const headingIcons = ['🎯','💡','📖','🔎','🧠','📝','🌟','🏠'];
function isHeading(line: string) {
  return /^(?:[📌🎯💡📖🔎🧠📝🌟🏠⭐]\s*)?(?:الفكرة|أهداف|الهدف|تمهيد|أولًا|ثانيًا|ثالثًا|رابعًا|خامسًا|شرح|معاني|مفردات|قيم|أسئلة|نشاط|تدريب|تقويم|واجب|الخلاصة|ملخص|تذكّر|تذكر|الإجابة|إجابات)/.test(line.trim()) || /^.{2,55}:$/.test(line.trim());
}
function IsmFaelDiagram() {
  return <section className="lesson-diagram" aria-label="مخطط تكوين اسم الفاعل">
    <div className="mb-4 text-center"><span className="rounded-full bg-indigo-100 px-4 py-2 text-sm font-extrabold text-indigo-900">كيف نصوغ اسم الفاعل؟</span></div>
    <div className="grid gap-4 md:grid-cols-2">
      <div className="lesson-formula-card border-sky-200 bg-sky-50">
        <div className="font-extrabold text-sky-900">١. من الفعل الثلاثي</div>
        <div className="my-3 text-center text-3xl font-black text-sky-950">فَاعِل</div>
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-bold">
          <span className="rounded-lg bg-white px-3 py-2">كَتَبَ</span><span>←</span><span className="rounded-lg bg-white px-3 py-2 text-sky-800">كَاتِب</span>
        </div>
        <p className="mt-3 text-center text-sm leading-6 text-sky-900">نصوغه غالبًا على وزن «فاعِل».</p>
      </div>
      <div className="lesson-formula-card border-violet-200 bg-violet-50">
        <div className="font-extrabold text-violet-900">٢. من غير الثلاثي</div>
        <div className="my-3 text-center text-lg font-black text-violet-950">مُـ + كسر ما قبل الآخر</div>
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-bold">
          <span className="rounded-lg bg-white px-3 py-2">يَسْتَخْرِجُ</span><span>←</span><span className="rounded-lg bg-white px-3 py-2 text-violet-800">مُسْتَخْرِج</span>
        </div>
        <p className="mt-3 text-center text-sm leading-6 text-violet-900">نأتي بالمضارع، ونبدل حرف المضارعة ميمًا مضمومة، ونكسر ما قبل الآخر.</p>
      </div>
    </div>
    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-center font-bold leading-7 text-amber-950">تذكّر: اسم الفاعل يدل على مَن قام بالفعل.</div>
  </section>;
}
export function LessonContent({ body, title }: { body: string; title: string }) {
  const groups: { heading: string; blocks: BodyBlock[] }[] = [];
  for (const block of readBodyBlocks(body)) {
    if (block.kind === 'line') {
      const heading = block.heading || isHeading(block.text);
      if (heading || groups.length === 0) groups.push({ heading: heading ? block.text.replace(/:$/, '') : 'محتوى الدرس', blocks: heading ? [] : [block] });
      else groups[groups.length - 1].blocks.push(block);
    } else {
      if (groups.length === 0) groups.push({ heading: 'محتوى الدرس', blocks: [] });
      groups[groups.length - 1].blocks.push(block);
    }
  }
  const isFael = title.includes('اسم الفاعل');
  const practiceTopic = ['اسم الفاعل', 'اسم الزمان', 'اسم المكان', 'اسم المفعول', 'اسم الآلة', 'صيغ المبالغة'].find(topic => title.includes(topic));
  return <div className="space-y-4">
    {isFael && <IsmFaelDiagram />}
    {title.includes('أغلى من الذهب') && <div className="lesson-illustration">
      <div className="lesson-medal" aria-hidden="true">🏅</div>
      <div><div className="text-lg font-extrabold text-amber-950">القيمة الحقيقية</div><p className="mt-1 leading-7 text-amber-900">الأخلاق والروح الرياضية أغلى من أي ميدالية.</p></div>
      <div className="text-4xl" aria-hidden="true">🤝</div>
    </div>}
    {groups.map((group, i) => <section key={i} className={`lesson-section border ${sectionStyles[i % sectionStyles.length]}`}>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-slate-900"><span>{headingIcons[i % headingIcons.length]}</span>{group.heading}</h2>
      <div className="space-y-2 leading-8 text-slate-800">
        {group.blocks.map((block, j) => block.kind === 'table'
          ? <div key={j} className="my-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full min-w-[22rem] border-collapse text-sm">
                <thead><tr>{block.head.map((cell, k) => <th key={k} className="border-b border-slate-200 bg-slate-100 px-3 py-2 text-right font-extrabold text-navy">{cell}</th>)}</tr></thead>
                <tbody>{block.rows.map((row, r) => <tr key={r} className="odd:bg-white even:bg-slate-50/60">{row.map((cell, k) => <td key={k} className="border-b border-slate-100 px-3 py-2 text-right leading-7 text-slate-800">{cell}</td>)}</tr>)}</tbody>
              </table>
            </div>
          : /^[-•✓✔]/.test(block.text)
            ? <div key={j} className="flex gap-2 rounded-xl bg-white/75 px-3 py-2"><span className="font-black text-emerald-700">✓</span><span>{block.text.replace(/^[-•✓✔]\s*/, '')}</span></div>
            : <p key={j}>{block.text}</p>)}
      </div>
    </section>)}
    {!body.trim() && <div className="lesson-section">سيتم إضافة محتوى هذا الدرس قريبًا.</div>}
    {practiceTopic && <InteractivePractice topic={practiceTopic} />}
  </div>;
}
