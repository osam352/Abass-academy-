'use client';

import { useState } from 'react';

export default function LibraryResourceEditor({ id, initialTitle, initialDescription, initialContent }: {
  id: string; initialTitle: string; initialDescription: string; initialContent: string;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [content, setContent] = useState(initialContent);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(''); setError('');
    try {
      const response = await fetch(`/api/admin/library/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, content })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'تعذر حفظ التعديلات.');
      setMessage('تم حفظ التعديلات بنجاح.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'حدث خطأ غير متوقع.');
    } finally { setBusy(false); }
  }

  return <form onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
    <label className="block space-y-2"><span className="font-bold">عنوان الملف</span><input className="input w-full" value={title} onChange={e => setTitle(e.target.value)} maxLength={160} required /></label>
    <label className="block space-y-2"><span className="font-bold">وصف الملف</span><input className="input w-full" value={description} onChange={e => setDescription(e.target.value)} maxLength={1000} /></label>
    <label className="block space-y-2"><span className="font-bold">محتوى الورقة أو الامتحان</span><textarea className="input min-h-[420px] w-full font-mono text-sm leading-7" value={content} onChange={e => setContent(e.target.value)} required /></label>
    {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-emerald-800">{message}</p>}
    {error && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-800">{error}</p>}
    <div className="flex flex-wrap gap-3"><button className="btn" disabled={busy || title.trim().length < 2 || content.trim().length < 30}>{busy ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}</button><a className="rounded-lg border border-slate-300 px-4 py-2 font-bold" href={`/dashboard/library/${id}`}>معاينة الملف</a></div>
  </form>;
}
