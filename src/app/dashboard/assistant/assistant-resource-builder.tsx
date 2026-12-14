'use client';

import { useState } from 'react';
import { GRADES } from '@/lib/ar';

export default function AssistantResourceBuilder() {
  const [grade, setGrade] = useState<string>(GRADES[8]);
  const [kind, setKind] = useState<'worksheet' | 'exam'>('worksheet');
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [resourceId, setResourceId] = useState('');
  const [answerKeyId, setAnswerKeyId] = useState('');
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const response = await fetch('/api/assistant/create-resource', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grade, kind, title, topic, count })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || 'تعذر إنشاء الملف.');
      setMessage(`تم إنشاء "${data.title}". حُفظت نسخة الطالب ونموذج الإجابة كمسودتين للمراجعة. لن تظهر نسخة الطالب إلا بعد اعتمادها من إدارة المكتبة.`);
      setResourceId(String(data.id || ''));
      setAnswerKeyId(String(data.teacherResourceId || ''));
      setTitle('');
      setTopic('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'حدث خطأ غير متوقع.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section dir="rtl" className="mx-auto max-w-3xl space-y-5">
      <div className="rounded-3xl bg-gradient-to-l from-slate-950 via-blue-950 to-blue-800 p-6 text-white">
        <p className="text-xs font-bold tracking-widest text-amber-300">ABASS ACADEMY · AI TOOLS</p>
        <h1 className="mt-3 text-2xl font-extrabold">إنشاء ورقة عمل أو امتحان</h1>
        <p className="mt-2 text-sm leading-7 text-blue-100">حدد الصف والموضوع، وسيختار النظام أسئلة منشورة من بنك الأكاديمية ويُنشئ نسخة للطالب ونموذج إجابة للمعلم كمسودتين للمراجعة.</p>
      </div>

      <form onSubmit={submit} className="card grid gap-4 sm:grid-cols-2">
        <label className="space-y-2 text-sm font-bold text-slate-700">
          نوع الملف
          <select value={kind} onChange={e => setKind(e.target.value as 'worksheet' | 'exam')} className="input w-full">
            <option value="worksheet">ورقة عمل</option>
            <option value="exam">امتحان</option>
          </select>
        </label>
        <label className="space-y-2 text-sm font-bold text-slate-700">
          الصف الدراسي
          <select value={grade} onChange={e => setGrade(e.target.value)} className="input w-full">
            {GRADES.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
        <label className="space-y-2 text-sm font-bold text-slate-700 sm:col-span-2">
          عنوان الملف
          <input required minLength={2} maxLength={150} value={title} onChange={e => setTitle(e.target.value)} className="input w-full" placeholder="مثال: تدريبات شاملة على الفاعل ونائب الفاعل" />
        </label>
        <label className="space-y-2 text-sm font-bold text-slate-700 sm:col-span-2">
          موضوع الدرس أو المهارة
          <textarea required minLength={2} maxLength={180} rows={3} value={topic} onChange={e => setTopic(e.target.value)} className="input w-full" placeholder="اكتب الموضوع بالتحديد، ويمكنك ذكر أجزاء الدرس المطلوبة..." />
        </label>
        <label className="space-y-2 text-sm font-bold text-slate-700">
          عدد الأسئلة أو التدريبات
          <select value={count} onChange={e => setCount(Number(e.target.value))} className="input w-full">
            {[5, 8, 10, 12, 15, 20].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <div className="flex items-end sm:col-span-2">
          <button type="submit" disabled={busy || title.trim().length < 2 || topic.trim().length < 2} className="btn w-full disabled:cursor-not-allowed disabled:opacity-50">
            {busy ? 'جاري إنشاء الملف وحفظه...' : 'إنشاء وحفظ في المكتبة'}
          </button>
        </div>
      </form>

      {message && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-7 text-emerald-900">{message}<div className="mt-3 flex flex-wrap gap-3"><a href={resourceId ? `/dashboard/library/${resourceId}` : '/dashboard/library'} className="font-bold underline">مراجعة نسخة الطالب</a>{answerKeyId ? <a href={`/dashboard/library/${answerKeyId}`} className="font-bold underline">فتح نموذج الإجابة الخاص بالمعلم</a> : <a href="/admin/library" className="font-bold underline">فتح مكتبة المعلم ونموذج الإجابة</a>}</div></div>}
      {error && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-900">{error}</div>}
      <p className="text-xs leading-6 text-slate-500">يُنشأ الملف محليًا من الأسئلة المعتمدة الموجودة بالفعل في بنك الأسئلة، دون API مدفوع. راجع المحتوى قبل استخدامه في التقييم الرسمي.</p>
    </section>
  );
}
