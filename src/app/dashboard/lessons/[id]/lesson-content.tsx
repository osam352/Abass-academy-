const sectionStyles = ['border-sky-200 bg-sky-50','border-emerald-200 bg-emerald-50','border-violet-200 bg-violet-50','border-amber-200 bg-amber-50','border-rose-200 bg-rose-50'];
const headingIcons = ['🎯','💡','📖','🔎','🧠','📝','🌟','🏠'];
function isHeading(line: string) {
  return /^(?:[📌🎯💡📖🔎🧠📝🌟🏠⭐]\s*)?(?:الفكرة|أهداف|الهدف|تمهيد|أولًا|ثانيًا|ثالثًا|رابعًا|خامسًا|شرح|معاني|مفردات|قيم|أسئلة|نشاط|تدريب|تقويم|واجب|الخلاصة|ملخص|تذكّر|تذكر|الإجابة|إجابات)/.test(line.trim()) || /^.{2,55}:$/.test(line.trim());
}
export function LessonContent({ body, title }: { body: string; title: string }) {
  const lines = body.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const groups: { heading: string; lines: string[] }[] = [];
  for (const line of lines) {
    if (isHeading(line) || groups.length === 0) groups.push({ heading: isHeading(line) ? line.replace(/:$/, '') : 'محتوى الدرس', lines: isHeading(line) ? [] : [line] });
    else groups[groups.length - 1].lines.push(line);
  }
  return <div className="space-y-4">
    {title.includes('أغلى من الذهب') && <div className="lesson-illustration">
      <div className="lesson-medal" aria-hidden="true">🏅</div>
      <div><div className="text-lg font-extrabold text-amber-950">القيمة الحقيقية</div><p className="mt-1 leading-7 text-amber-900">الأخلاق والروح الرياضية أغلى من أي ميدالية.</p></div>
      <div className="text-4xl" aria-hidden="true">🤝</div>
    </div>}
    {groups.map((group, i) => <section key={i} className={`lesson-section border ${sectionStyles[i % sectionStyles.length]}`}>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-slate-900"><span>{headingIcons[i % headingIcons.length]}</span>{group.heading}</h2>
      <div className="space-y-2 leading-8 text-slate-800">
        {group.lines.map((line, j) => /^[-•✓✔]/.test(line) ? <div key={j} className="flex gap-2 rounded-xl bg-white/75 px-3 py-2"><span className="font-black text-emerald-700">✓</span><span>{line.replace(/^[-•✓✔]\s*/, '')}</span></div> : <p key={j}>{line}</p>)}
      </div>
    </section>)}
    {!body.trim() && <div className="lesson-section">سيتم إضافة محتوى هذا الدرس قريبًا.</div>}
  </div>;
}
