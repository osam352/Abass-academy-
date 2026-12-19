'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';

const MAX_BYTES = 30 * 1024 * 1024;
const MIME_BY_EXT: Record<string, string> = { mp3: 'audio/mpeg', wav: 'audio/wav' };

type Props = {
  lessonId: string;
  audioUrl: string | null;
  narration: string;
};

type MessageKind = '' | 'ok' | 'error';

/**
 * استوديو الصوت: رفع ملف MP3/WAV، استيراد رابط HeyGen، معاينة قبل الحفظ،
 * استبدال، حذف بعد تأكيد، وعرض حالة الصوت ورابطه.
 */
export default function AudioUploader({ lessonId, audioUrl, narration }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [messageKind, setMessageKind] = useState<MessageKind>('');

  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreview, setPendingPreview] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);

  // رابط HeyGen المؤقت مش من تخزين الأكاديمية الدائم — لازم يتحول باستيراد.
  const isTemporaryLink = Boolean(audioUrl) && !String(audioUrl).includes('/object/public/lesson-audio/');

  useEffect(() => {
    return () => {
      if (pendingPreview) URL.revokeObjectURL(pendingPreview);
    };
  }, [pendingPreview]);

  function say(text: string, kind: MessageKind) {
    setMessage(text);
    setMessageKind(kind);
  }

  function clearPending() {
    if (pendingPreview) URL.revokeObjectURL(pendingPreview);
    setPendingFile(null);
    setPendingPreview('');
    if (inputRef.current) inputRef.current.value = '';
  }

  function pickFile(file?: File) {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const expected = MIME_BY_EXT[ext];
    if (!expected) {
      say('اختر ملفًا بصيغة MP3 أو WAV.', 'error');
      return;
    }
    if (file.type && ![expected, 'audio/mp3', 'audio/x-wav', 'audio/wave'].includes(file.type)) {
      say('نوع الملف لا يطابق امتداده. اختر ملف MP3 أو WAV صحيح.', 'error');
      return;
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      say('حجم الملف الصوتي يجب ألا يتجاوز 30 ميجابايت.', 'error');
      return;
    }
    if (pendingPreview) URL.revokeObjectURL(pendingPreview);
    setPendingFile(file);
    setPendingPreview(URL.createObjectURL(file));
    setConfirmDelete(false);
    say('تم اختيار الملف. استمع للمعاينة ثم اضغط «رفع وحفظ التسجيل».', 'ok');
  }

  async function uploadPending() {
    const file = pendingFile;
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const contentType = MIME_BY_EXT[ext];
    setBusy(true);
    say('جارٍ تجهيز رفع الصوت…', '');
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
      say('جارٍ رفع الملف الصوتي، لا تغلق الصفحة…', '');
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
      clearPending();
      say('تم رفع الصوت وحفظه بصورة دائمة وربطه بالدرس. الطالب هيشوفه فورًا.', 'ok');
      router.refresh();
    } catch (error) {
      say(error instanceof Error ? error.message : 'فشل رفع الملف الصوتي.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function importFromHeyGen() {
    if (!sourceUrl.trim()) {
      say('الصق رابط تسجيل HeyGen أولًا.', 'error');
      return;
    }
    setBusy(true);
    setConfirmDelete(false);
    say('جارٍ تنزيل التسجيل من HeyGen وحفظه في مكتبة الأكاديمية…', '');
    try {
      const response = await fetch('/api/admin/lesson-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'import-url', lessonId, sourceUrl: sourceUrl.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'تعذّر استيراد التسجيل.');
      setSourceUrl('');
      say('تم تنزيل التسجيل من HeyGen وحفظه في الأكاديمية بصورة دائمة وربطه بالدرس.', 'ok');
      router.refresh();
    } catch (error) {
      say(error instanceof Error ? error.message : 'فشل استيراد التسجيل.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function removeAudio() {
    setBusy(true);
    say('جارٍ حذف التسجيل من الدرس…', '');
    try {
      const response = await fetch('/api/admin/lesson-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', lessonId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'تعذّر حذف التسجيل.');
      setConfirmDelete(false);
      say('تم حذف التسجيل من الدرس. مفيش صوت مرتبط بالدرس الآن.', 'ok');
      router.refresh();
    } catch (error) {
      say(error instanceof Error ? error.message : 'فشل حذف التسجيل.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function copyNarration() {
    try {
      await navigator.clipboard.writeText(narration);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      say('تعذّر النسخ تلقائيًا. حدّد النص وانسخه يدويًا.', 'error');
    }
  }

  return (
    <div className="audio-studio">
      <div className="audio-studio-row">
        <span className={'audio-studio-badge ' + (audioUrl ? 'is-ready' : 'is-missing')}>
          {audioUrl ? '✓ الصوت متاح للطلاب' : '• لا يوجد صوت مرتبط بالدرس'}
        </span>
        {audioUrl && (
          <a href={audioUrl} target="_blank" rel="noopener noreferrer" className="audio-studio-link">
            فتح رابط التسجيل
          </a>
        )}
      </div>

      {isTemporaryLink && (
        <p className="audio-studio-msg is-error" role="status">
          الصوت الحالي مربوط برابط مؤقت من HeyGen، مش من تخزين الأكاديمية. الصق نفس الرابط في خانة الاستيراد تحت علشان يتحفظ بصورة دائمة وميتوقفش بعد انتهاء صلاحيته.
        </p>
      )}

      {audioUrl && (
        <div className="audio-studio-preview">
          <span className="text-xs font-bold text-slate-600">معاينة التسجيل المحفوظ</span>
          <audio src={audioUrl} controls preload="metadata" />
        </div>
      )}

      <div className="audio-studio-row">
        <input
          ref={inputRef}
          type="file"
          accept="audio/mpeg,audio/wav,audio/mp3,audio/x-wav,.mp3,.wav"
          className="hidden"
          disabled={busy}
          onChange={(event) => pickFile(event.target.files?.[0])}
        />
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => inputRef.current?.click()}>
          {audioUrl ? 'استبدال الصوت: اختر ملف MP3/WAV' : 'رفع ملف صوتي من الهاتف (MP3/WAV)'}
        </button>
        {pendingFile && (
          <button type="button" className="btn" disabled={busy} onClick={uploadPending}>
            {busy ? 'جارٍ الرفع…' : 'رفع وحفظ التسجيل'}
          </button>
        )}
        {pendingFile && !busy && (
          <button type="button" className="btn-ghost" onClick={clearPending}>إلغاء</button>
        )}
      </div>

      {pendingFile && (
        <div className="audio-studio-preview">
          <span className="text-xs font-bold text-slate-600">معاينة الملف المختار قبل الحفظ: {pendingFile.name}</span>
          <audio src={pendingPreview} controls preload="metadata" />
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <input
          type="url"
          dir="ltr"
          value={sourceUrl}
          onChange={(event) => setSourceUrl(event.target.value)}
          placeholder="الصق رابط تسجيل HeyGen (لو لسه صالح)"
          className="input text-sm"
          disabled={busy}
        />
        <button type="button" className="btn" disabled={busy || !sourceUrl.trim()} onClick={importFromHeyGen}>
          {busy ? 'جارٍ الحفظ…' : 'استيراد صوت HeyGen'}
        </button>
      </div>

      {audioUrl && (
        <div className="audio-studio-row">
          {!confirmDelete ? (
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => setConfirmDelete(true)}>
              حذف الصوت
            </button>
          ) : (
            <>
              <span className="text-sm font-bold text-red-700">تأكيد حذف التسجيل من الدرس؟</span>
              <button type="button" className="btn" style={{ background: '#b91c1c' }} disabled={busy} onClick={removeAudio}>
                {busy ? 'جارٍ الحذف…' : 'نعم، احذف التسجيل'}
              </button>
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => setConfirmDelete(false)}>تراجع</button>
            </>
          )}
        </div>
      )}

      {message && <p className={'audio-studio-msg ' + (messageKind ? 'is-' + messageKind : '')} role="status">{message}</p>}

      <div className="space-y-2 border-t border-emerald-200 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-extrabold text-emerald-950">النص الجاهز للقراءة (عربي فقط)</span>
          <button type="button" className="btn-ghost" onClick={copyNarration}>{copied ? '✓ تم النسخ' : 'نسخ النص'}</button>
        </div>
        <p className="text-xs leading-6 text-slate-600">
          هذا هو النص الذي يُقرأ في التسجيل: عنوان الدرس والشرح والقاعدة، بعد حذف الأكواد والروابط والكلمات الإنجليزية.
          انسخه والصقه في HeyGen بصوت «Mahmoud - Deep & Measured» (Voice ID: c608a49ede95433cbba6209bc8cf3f4b) ثم استورد الرابط هنا.
        </p>
        <textarea readOnly value={narration} className="audio-studio-narration" dir="rtl" />
      </div>
    </div>
  );
}
