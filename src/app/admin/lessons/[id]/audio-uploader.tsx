'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';

const MAX_BYTES = 30 * 1024 * 1024;
const MIME_BY_EXT: Record<string, string> = { mp3: 'audio/mpeg', wav: 'audio/wav' };

export default function AudioUploader({ lessonId, hasAudio }: { lessonId: string; hasAudio: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function upload(file?: File) {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const contentType = MIME_BY_EXT[ext];
    if (!contentType || (file.type && ![contentType, 'audio/mp3', 'audio/x-wav'].includes(file.type))) {
      setMessage('اختر ملفًا صوتيًا بصيغة MP3 أو WAV.');
      return;
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      setMessage('حجم الملف الصوتي يجب ألا يتجاوز 30 ميجابايت.');
      return;
    }

    setBusy(true);
    setMessage('جارٍ تجهيز رفع الصوت...');
    try {
      const signResponse = await fetch('/api/admin/lesson-audio', {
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
      setMessage('جارٍ رفع الملف الصوتي، لا تغلق الصفحة...');
      const { error: uploadError } = await supabase.storage
        .from('lesson-audio')
        .uploadToSignedUrl(signed.path, signed.token, file, { contentType, upsert: false });
      if (uploadError) throw uploadError;

      const finishResponse = await fetch('/api/admin/lesson-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'finish', lessonId, path: signed.path }),
      });
      const finished = await finishResponse.json();
      if (!finishResponse.ok) throw new Error(finished.error || 'تم رفع الملف لكن لم يتم ربطه بالدرس.');
      setMessage('تم رفع الصوت وربطه بالدرس بنجاح.');
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'فشل رفع الملف الصوتي.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input ref={inputRef} type="file" accept="audio/mpeg,audio/wav,audio/mp3,audio/x-wav,.mp3,.wav" className="hidden"
        disabled={busy} onChange={(event) => upload(event.target.files?.[0])} />
      <button type="button" className="btn-ghost" disabled={busy} onClick={() => inputRef.current?.click()}>
        {busy ? 'جارٍ الرفع...' : hasAudio ? 'استبدال الملف الصوتي' : 'رفع ملف صوتي من الهاتف'}
      </button>
      <span className="text-xs text-navy/70">{message || (hasAudio ? 'يوجد صوت مرتبط بالدرس' : 'لا يوجد صوت')}</span>
    </div>
  );
}
