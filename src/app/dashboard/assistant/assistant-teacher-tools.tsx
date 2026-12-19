'use client';

import { useState } from 'react';
import { GRADES } from '@/lib/ar';

type Tool = 'infographic' | 'activities' | 'differentiate' | 'formative';
const tools: Array<{ id: Tool; title: string; description: string; icon: string }> = [
  { id: 'infographic', title: 'إنفوجرافيك تعليمي', description: 'مخطط محتوى بصري جاهز للتصميم والطباعة', icon: '🎨' },
  { id: 'activities', title: 'أنشطة صفية تفاعلية', description: 'أنشطة تعاونية وعملية بخطوات واضحة', icon: '🧩' },
  { id: 'differentiate', title: 'التمايز التعليمي', description: 'ثلاثة مستويات للدعم والتدريب والإثراء', icon: '📚' },
  { id: 'formative', title: 'التقويم التكويني', description: 'أسئلة وبطاقات خروج وتحليل فجوات التعلم', icon: '🎯' }
];

export default function AssistantTeacherTools() {
  const [tool, setTool] = useState<Tool>('infographic');
  const [grade, setGrade] = useState<string>(GRADES[8]);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [objectives, setObjectives] = useState('');
  const [lessonContent, setLessonContent] = useState('');
  const [count, setCount] = useState(5);
  const [students, setStudents] = useState(30);
  const [duration, setDuration] = useState(15);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ id: string; title: string; preview: string; truncated: boolean } | null>(null);

  async function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setResult(null);
    try {
      const response = await fetch('/api/assistant/tools', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool, grade, title, topic, objectives, lessonContent, count, students, duration, subject: 'اللغة العربية' })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || 'تعذر إنشاء المادة التعليمية.');
      if (!data?.id) throw new Error('لم يصل تأكيد الحفظ من الخادم. راجع المكتبة قبل إعادة المحاولة.');
      setResult({ id: String(data.id), title: String(data.title), preview: String(data.preview), truncated: Boolean(data.truncated) });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally { setBusy(false); }
  }

  const active = tools.find(item => item.id === tool)!;
  return (
    <section dir="rtl" className="overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-sm">
      <div className="bg-gradient-to-l from-slate-950 via-blue-950 to-blue-800 p-5 text-white sm:p-6">
        <p className="text-xs font-bold tracking-widest text-amber-300">ABASS ACADEMY · TEACHER STUDIO</p>
        <h2 className="mt-2 text-xl font-extrabold sm:text-2xl">استوديو إنتاج المحتوى التعليمي</h2>
        <p className="mt-2 text-sm leading-7 text-blue-100">أربع أدوات ذكية لإعداد مواد اللغة العربية وحفظها في المكتبة كمسودات للمراجعة.</p>
      </div>
      <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 sm:p-4">
        {tools.map(item => (
          <button key={item.id} type="button" onClick={() => { setTool(item.id); setResult(null); setError(''); }}
            aria-pressed={tool === item.id}
            className={tool === item.id ? 'rounded-2xl border-2 border-blue-700 bg-blue-50 p-3 text-right shadow-sm' : 'rounded-2xl border border-slate-200 bg-white p-3 text-right transition hover:border-blue-300 hover:bg-slate-50'}>
            <span className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><span className="text-xl">{item.icon}</span>{item.title}</span>
            <span className="mt-1 block text-xs leading-6 text-slate-600">{item.description}</span>
          </button>
        ))}
      </div>
      <form onSubmit={generate} className="grid gap-4 border-t border-slate-100 p-4 sm:grid-cols-2 sm:p-5">
        <div className="sm:col-span-2"><p className="text-sm font-extrabold text-blue-950">{active.title}</p><p className="mt-1 text-xs leading-6 text-slate-500">{active.description}</p></div>
        <label className="space-y-2 text-sm font-bold text-slate-700">الصف الدراسي
          <select value={grade} onChange={e => setGrade(e.target.value)} className="input w-full">{GRADES.map(item => <option key={item} value={item}>{item}</option>)}</select>
        </label>
        <label className="space-y-2 text-sm font-bold text-slate-700">عنوان المادة
          <input value={title} onChange={e => setTitle(e.target.value)} maxLength={150} className="input w-full" placeholder="مثال: الفاعل ونائب الفاعل" />
        </label>
        <label className="space-y-2 text-sm font-bold text-slate-700 sm:col-span-2">الموضوع أو الدرس
          <textarea required minLength={2} maxLength={240} value={topic} onChange={e => setTopic(e.target.value)} rows={2} className="input w-full" placeholder="اكتب موضوع المادة التعليمية بدقة..." />
        </label>
        <label className="space-y-2 text-sm font-bold text-slate-700 sm:col-span-2">أهداف التعلم (اختياري)
          <textarea value={objectives} onChange={e => setObjectives(e.target.value)} maxLength={1200} rows={2} className="input w-full" placeholder="مثال: أن يحدد الطالب الفاعل ويعربه..." />
        </label>
        <label className="space-y-2 text-sm font-bold text-slate-700 sm:col-span-2">محتوى الدرس المرجعي (اختياري ويساعد على الدقة)
          <textarea value={lessonContent} onChange={e => setLessonContent(e.target.value)} maxLength={12000} rows={4} className="input w-full" placeholder="الصق هنا نص الدرس أو أهم نقاطه حتى تُبنى المادة عليه..." />
        </label>
        <label className="space-y-2 text-sm font-bold text-slate-700">{tool === 'infographic' ? 'عدد العناصر الرئيسية' : 'عدد المهام أو الأنشطة'}
          <select value={count} onChange={e => setCount(Number(e.target.value))} className="input w-full">{[3,4,5,6,8,10,12,15,20].map(n => <option key={n} value={n}>{n}</option>)}</select>
        </label>
        <label className="space-y-2 text-sm font-bold text-slate-700">عدد الطلاب في الفصل
          <input type="number" min={1} max={100} value={students} onChange={e => setStudents(Number(e.target.value))} className="input w-full" />
        </label>
        <label className="space-y-2 text-sm font-bold text-slate-700">الزمن المتاح بالدقائق
          <input type="number" min={5} max={180} value={duration} onChange={e => setDuration(Number(e.target.value))} className="input w-full" />
        </label>
        <div className="flex items-end sm:col-span-2"><button type="submit" disabled={busy || topic.trim().length < 2} aria-busy={busy} className="btn w-full disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'جارٍ الإنشاء والحفظ...' : 'إنشاء المحتوى وحفظه في المكتبة'}</button></div>
      </form>
      {error && <div role="alert" className="mx-4 mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-7 text-amber-900 sm:mx-5">{error}</div>}
      {result && (
        <div className="border-t border-emerald-100 bg-emerald-50 p-4 sm:p-5">
          <p className="font-extrabold text-emerald-950">تم إنشاء المسودة وحفظها في المكتبة</p>
          <p className="mt-1 text-sm text-emerald-900">{result.title}</p>
          <a href={'/dashboard/library/' + result.id} className="mt-3 inline-flex rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800">فتح المادة المحفوظة</a>
          {result.truncated && <p role="status" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-900">الناتج وصل للحد الأقصى للطول وقد يكون غير مكتمل. أعد التوليد بعدد عناصر أقل.</p>}
          <details className="mt-4 rounded-xl border border-emerald-200 bg-white p-3"><summary className="cursor-pointer text-sm font-bold text-slate-800">معاينة المحتوى الناتج</summary><pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap text-sm leading-7 text-slate-700">{result.preview}</pre></details>
          <p className="mt-3 text-xs leading-6 text-emerald-900">المادة محفوظة كمسودة ولا تظهر للطلاب قبل مراجعتها واعتمادها من الإدارة.</p>
        </div>
      )}
    </section>
  );
}
