'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';

const MAX_BYTES = 100 * 1024 * 1024;
const MIME_BY_EXT: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
};

export default function VideoUploader({ lessonId, hasVideo }: { lessonId: string; hasVideo: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function upload(file?: File) {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const contentType = MIME_BY_EXT[ext];
    if (!contentType || (file.type && file.type !== contentType)) {
      setMessage('اختر فيديو بصيغة MP4 أو WebM أو MOV.');
      return;
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      setMessage('حجم الفيديو يجب ألا يتجاوز 100 ميجابايت.');
      return;
    }

    setBusy(true);
    setMessage('جارٍ تجهيز رفع الفيديو...');
    try {
      const signResponse = await fetch('/api/admin/lesson-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sign', lessonId, fileName: file.name, contentType, size: file.size }),
      });
      const signed = await signResponse.json();
      if (!signResponse.ok) throw new Error(signed.error || 'تعذّر تجهيز الرفع.');

      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
      );
      setMessage('جارٍ رفع الفيديو، لا تغلق الصفحة...');
      const { error: uploadError } = await supabase.storage
        .from('lesson-media')
        .uploadToSignedUrl(signed.path, signed.token, file, { contentType, upsert: false });
      if (uploadError) throw uploadError;

      const finishResponse = await fetch('/api/admin/lesson-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'finish', lessonId, path: signed.path }),
      });
      const finished = await finishResponse.json();
      if (!finishResponse.ok) throw new Error(finished.error || 'تم رفع الملف لكن لم يتم ربطه بالدرس.');
      setMessage('تم رفع الفيديو وربطه بالدرس بنجاح.');
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'فشل رفع الفيديو.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  const [deleting, setDeleting] = useState(false);
  async function deleteStorage() {
    if (!confirm('حذف ملف الفيديو من التخزين نهائيًا؟ لازم يكون الدرس شغال من يوتيوب الأول.')) return;
    setDeleting(true);
    setMessage('جارٍ حذف ملف الفيديو من التخزين...');
    try {
      const res = await fetch('/api/admin/lesson-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete-storage', lessonId }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'تعذّر حذف الملف من التخزين.');
      setMessage(result.removed ? 'تم حذف ملف الفيديو من التخزين.' : 'مفيش ملف في التخزين أصلًا.');
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'تعذّر حذف الملف من التخزين.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input ref={inputRef} type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" className="hidden"
        disabled={busy} onChange={(event) => upload(event.target.files?.[0])} />
      <button type="button" className="btn-ghost" disabled={busy} onClick={() => inputRef.current?.click()}>
        {busy ? 'جارٍ الرفع...' : hasVideo ? 'استبدال الفيديو' : 'رفع فيديو من الهاتف'}
      </button>
      {hasVideo ? (
        <button type="button" className="btn-ghost text-red-700" disabled={busy || deleting} onClick={deleteStorage}>
          {deleting ? 'جارٍ الحذف...' : 'احذف ملف الفيديو من التخزين'}
        </button>
      ) : null}
      <span className="text-xs text-navy/70">{message || (hasVideo ? 'يوجد فيديو مرتبط' : 'لا يوجد فيديو')}</span>
    </div>
  );
}
