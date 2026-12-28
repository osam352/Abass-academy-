'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import WorksheetPrint from '@/components/worksheet-print';
import { GRADES, ARABIC_BRANCHES } from '@/lib/ar';
import { extractFromFiles, type ExtractedSource } from '@/lib/worksheets/client-extract';
import {
  ANSWER_SPACES,
  DIFFICULTIES,
  QUESTION_KINDS,
  WORKSHEET_TYPES,
  defaultMeta,
  defaultSettings,
  type Difficulty,
  type QuestionKind,
  type Worksheet,
  type WorksheetMeta,
  type WorksheetQuestion,
  type WorksheetSettings,
} from '@/lib/worksheets/types';

type Props = { initial?: Worksheet | null; initialResource?: { id: string; status: string; title: string } | null; aiEnabled?: boolean };

const marksLabel = (value: number) => {
  const rounded = Math.round(value * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};

const uid = () => `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export default function WorksheetBuilder({ initial = null, initialResource = null, aiEnabled = false }: Props) {
  const [meta, setMeta] = useState<WorksheetMeta>(initial?.meta ?? defaultMeta());
  const [settings, setSettings] = useState<WorksheetSettings>(initial?.settings ?? defaultSettings());
  const [sourceText, setSourceText] = useState(initial ? '' : '');
  const [extracted, setExtracted] = useState<ExtractedSource | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState<'' | 'reading' | 'generating' | 'saving' | 'loading' | 'pdf-student' | 'pdf-key' | 'word'>('');
  const [message, setMessage] = useState<{ kind: 'error' | 'ok' | 'warn'; text: string } | null>(null);
  const [worksheet, setWorksheet] = useState<Worksheet | null>(initial);
  const [savedId, setSavedId] = useState<string | null>(initialResource?.id ?? null);
  const [savedStatus, setSavedStatus] = useState<string>(initialResource?.status ?? 'draft');
  const [editing, setEditing] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState<string | null>(null);
  const [printVariant, setPrintVariant] = useState<'student' | 'key' | null>(null);
  const [preview, setPreview] = useState<'off' | 'student' | 'key'>('off');
  const [aiOn, setAiOn] = useState<boolean>(aiEnabled);
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [aiModel, setAiModel] = useState('');
  const [aiProvider, setAiProvider] = useState('');

  useEffect(() => {
    fetch('/api/worksheets/generate', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => { setAiReady(Boolean(data?.ready)); setAiOn(Boolean(data?.aiEnabled)); setAiModel(String(data?.model ?? '')); setAiProvider(String(data?.provider ?? '')); })
      .catch(() => setAiReady(null));
  }, []);

  useEffect(() => {
    const after = () => { document.body.classList.remove('printing-ws'); setPrintVariant(null); };
    window.addEventListener('afterprint', after);
    return () => window.removeEventListener('afterprint', after);
  }, []);

  const totalMarks = useMemo(() => (worksheet?.questions ?? []).reduce((sum, question) => sum + question.marks, 0), [worksheet]);
  const reviewStats = useMemo(() => {
    const questions = worksheet?.questions ?? [];
    const needsReview = questions.filter((question) => question.verification !== 'verified').length;
    return { total: questions.length, needsReview, verified: questions.length - needsReview };
  }, [worksheet]);

  const patchMeta = (patch: Partial<WorksheetMeta>) => setMeta((current) => ({ ...current, ...patch }));
  const patchSettings = (patch: Partial<WorksheetSettings>) => setSettings((current) => ({ ...current, ...patch }));

  const toggleKind = (kind: QuestionKind) => {
    setSettings((current) => {
      const has = current.kinds.includes(kind);
      const next = has ? current.kinds.filter((item) => item !== kind) : [...current.kinds, kind];
      return { ...current, kinds: next.length ? next : [kind] };
    });
  };

  const readFiles = useCallback(async (incoming: File[]) => {
    if (!incoming.length) return;
    setBusy('reading');
    setMessage(null);
    try {
      const result = await extractFromFiles(incoming, (note) => setMessage({ kind: 'ok', text: note }));
      setExtracted(result);
      setFiles(incoming);
      if (result.text) setSourceText((current) => (current ? `${current}\n\n${result.text}` : result.text));
      setMessage({
        kind: result.notes.length && !result.text && !result.images.length ? 'error' : 'ok',
        text: [
          result.text ? `تم استخراج ${result.text.length} حرف من الملفات.` : '',
          result.images.length ? `${result.images.length} صورة جاهزة للقراءة البصرية.` : '',
          ...result.notes,
        ].filter(Boolean).join(' '),
      });
    } catch (error) {
      setMessage({ kind: 'error', text: `تعذر قراءة الملفات: ${error instanceof Error ? error.message : 'خطأ'}` });
    } finally {
      setBusy('');
    }
  }, []);

  const sourcePayload = useCallback(() => ({
    text: sourceText.trim(),
    images: (extracted?.images ?? []).map((image) => ({ mime: image.mime, dataUrl: image.dataUrl })),
    files: extracted?.files ?? [],
    pages: extracted?.pages ?? 0,
  }), [sourceText, extracted]);

  const startManual = () => {
    setWorksheet({
      meta, settings, questions: [],
      source: { mode: 'text', excerpt: '', files: [], pages: 0, chars: sourceText.trim().length },
      generatedAt: new Date().toISOString(), model: 'manual', notes: [],
    });
    setSavedId(null);
    setSavedStatus('draft');
    setMessage({ kind: 'ok', text: 'ورقة يدوية جاهزة. أضف الأسئلة بنفسك من قسم «إضافة سؤال»، وكل حاجة تانية (الطباعة والحفظ) شغالة عادي.' });
  };

  const addBlankQuestion = (kind: QuestionKind) => {
    const id = uid();
    const blank: WorksheetQuestion = {
      id, kind, prompt: '', options: kind === 'mcq' ? ['', '', '', ''] : [], answer: '', accepted: [],
      explanation: '', marks: 2, difficulty: 'medium', topic: '', answerLines: kind === 'essay' || kind === 'application' ? 4 : 2,
    };
    setWorksheet((current) => current
      ? { ...current, questions: [...current.questions, blank] }
      : {
          meta, settings, questions: [blank],
          source: { mode: 'text', excerpt: '', files: [], pages: 0, chars: sourceText.trim().length },
          generatedAt: new Date().toISOString(), model: 'manual', notes: [],
        });
    setEditing(id);
    setMessage(null);
  };

  const generate = async () => {
    if (!sourcePayload().text && !(extracted?.images?.length)) {
      setMessage({ kind: 'error', text: 'ارفع صورة أو ملفًا من المنهج، أو اكتب النص التعليمي أولًا.' });
      return;
    }
    setBusy('generating');
    setMessage(null);
    try {
      const response = await fetch('/api/worksheets/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meta, settings, source: sourcePayload(), hint, mode: 'full' }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.worksheet) {
        setMessage({ kind: 'error', text: String(data?.error ?? 'تعذر توليد الورقة.') });
        return;
      }
      setWorksheet(data.worksheet);
      setSavedId(null);
      setSavedStatus('draft');
      setMessage({ kind: data.warnings?.length ? 'warn' : 'ok', text: data.warnings?.length ? data.warnings.join(' ') : `تم توليد ${data.worksheet.questions.length} سؤالًا.` });
    } catch (error) {
      setMessage({ kind: 'error', text: `تعذر الاتصال بالسيرفر: ${error instanceof Error ? error.message : 'خطأ'}` });
    } finally {
      setBusy('');
    }
  };

  const loadFromBank = async () => {
    setBusy('generating');
    setMessage(null);
    try {
      const response = await fetch('/api/worksheets/from-bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meta, settings }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.worksheet) {
        setMessage({ kind: 'error', text: String(data?.error ?? 'تعذر جلب الأسئلة من البنك.') });
        return;
      }
      setWorksheet(data.worksheet);
      setSavedId(null);
      setSavedStatus('draft');
      const notes = Array.isArray(data.worksheet.notes) ? data.worksheet.notes.join(' ') : '';
      setMessage({ kind: notes ? 'warn' : 'ok', text: notes || `تم جلب ${data.worksheet.questions.length} سؤالًا معتمدًا من البنك.` });
    } catch (error) {
      setMessage({ kind: 'error', text: `تعذر الاتصال بالسيرفر: ${error instanceof Error ? error.message : 'خطأ'}` });
    } finally {
      setBusy('');
    }
  };

  const regenerateOne = async (question: WorksheetQuestion) => {
    if (!worksheet) return;
    setRegenerating(question.id);
    setMessage(null);
    try {
      const response = await fetch('/api/worksheets/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meta: worksheet.meta,
          settings: worksheet.settings,
          source: { text: sourceText.trim() || worksheet.source.excerpt, images: extracted?.images ?? [], files: worksheet.source.files },
          hint,
          mode: 'single',
          singleKind: question.kind,
          existing: worksheet.questions.filter((item) => item.id !== question.id).map((item) => ({ kind: item.kind, prompt: item.prompt })),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.question) {
        setMessage({ kind: 'error', text: String(data?.error ?? 'تعذر توليد سؤال بديل.') });
        return;
      }
      setWorksheet((current) => current ? {
        ...current,
        questions: current.questions.map((item) => item.id === question.id ? { ...data.question, marks: item.marks, id: item.id } : item),
      } : current);
      setMessage({ kind: 'ok', text: 'تم استبدال السؤال بسؤال جديد.' });
    } catch (error) {
      setMessage({ kind: 'error', text: `تعذر الاتصال بالسيرفر: ${error instanceof Error ? error.message : 'خطأ'}` });
    } finally {
      setRegenerating(null);
    }
  };

  const addQuestion = async (kind: QuestionKind) => {
    if (!worksheet) return;
    setRegenerating('new');
    setMessage(null);
    try {
      const response = await fetch('/api/worksheets/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meta: worksheet.meta,
          settings: worksheet.settings,
          source: { text: sourceText.trim() || worksheet.source.excerpt, images: extracted?.images ?? [], files: worksheet.source.files },
          hint,
          mode: 'single',
          singleKind: kind,
          existing: worksheet.questions.map((item) => ({ kind: item.kind, prompt: item.prompt })),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.question) {
        setMessage({ kind: 'error', text: String(data?.error ?? 'تعذر إضافة سؤال.') });
        return;
      }
      setWorksheet((current) => current ? { ...current, questions: [...current.questions, { ...data.question, id: uid() }] } : current);
      setMessage({ kind: 'ok', text: 'تمت إضافة سؤال جديد.' });
    } catch (error) {
      setMessage({ kind: 'error', text: `تعذر الاتصال بالسيرفر: ${error instanceof Error ? error.message : 'خطأ'}` });
    } finally {
      setRegenerating(null);
    }
  };

  const updateQuestion = (id: string, patch: Partial<WorksheetQuestion>) => {
    setWorksheet((current) => current ? {
      ...current,
      questions: current.questions.map((question) => {
        if (question.id !== id) return question;
        const next = { ...question, ...patch };
        // تعديل المعلم للإجابة يعتبر مراجعة بشرية معتمدة.
        if (patch.answer !== undefined && patch.answer !== question.answer) {
          next.verification = 'verified';
          next.verificationNote = 'راجعها المعلم وعدّلها.';
        }
        return next;
      }),
    } : current);
  };

  const markReviewed = (id: string) => updateQuestion(id, { verification: 'verified', verificationNote: 'راجعها المعلم.' });

  const removeQuestion = (id: string) => {
    setWorksheet((current) => current ? { ...current, questions: current.questions.filter((question) => question.id !== id) } : current);
  };

  const downloadPdf = async (variant: 'student' | 'key') => {
    if (!worksheet) return;
    setBusy(variant === 'key' ? 'pdf-key' : 'pdf-student');
    setMessage(null);
    try {
      const response = await fetch('/api/worksheets/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ worksheet, variant }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || 'تعذر تجهيز ملف PDF.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const label = variant === 'key' ? 'نموذج-الإجابة' : 'ورقة-الطالب';
      const lesson = (worksheet.meta.lesson || worksheet.meta.title || 'ورقة-عمل').replace(/[\\/:*?"<>|]+/g, '-').trim();
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${label}-${lesson || 'ورقة-عمل'}.pdf`;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setMessage({ kind: 'ok', text: variant === 'key' ? 'تم تجهيز نموذج الإجابة PDF — الملف اتحفظ في تنزيلات الجهاز.' : 'تم تجهيز نسخة الطالب PDF — الملف اتحفظ في تنزيلات الجهاز.' });
    } catch (error) {
      setMessage({ kind: 'error', text: (error as Error).message });
    } finally {
      setBusy('');
    }
  };

  const downloadWord = async (variant: 'student' | 'key') => {
    if (!worksheet) return;
    setBusy('word');
    setMessage(null);
    try {
      const response = await fetch('/api/worksheets/docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ worksheet, variant }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || 'تعذر تجهيز ملف Word.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const label = variant === 'key' ? 'نموذج-الإجابة' : 'ورقة-الطالب';
      const lesson = (worksheet.meta.lesson || worksheet.meta.title || 'ورقة-عمل').replace(/[\\/:*?"<>|]+/g, '-').trim();
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${label}-${lesson || 'ورقة-عمل'}.docx`;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setMessage({ kind: 'ok', text: 'تم تجهيز ملف Word — قابل للتعديل في Word أو Google Docs.' });
    } catch (error) {
      setMessage({ kind: 'error', text: (error as Error).message });
    } finally {
      setBusy('');
    }
  };

  const printSheet = (variant: 'student' | 'key') => {
    setPrintVariant(variant);
    setTimeout(() => {
      document.body.classList.add('printing-ws');
      window.print();
    }, 60);
  };

  const save = async (status: 'draft' | 'published') => {
    if (!worksheet) return;
    if (status === 'published' && reviewStats.needsReview > 0) {
      const ok = window.confirm(`فيه ${reviewStats.needsReview} سؤال لسه محتاج مراجعة (من ${reviewStats.total}). تحب تنشر برضه؟`);
      if (!ok) return;
    }
    setBusy('saving');
    setMessage(null);
    try {
      const response = await fetch('/api/worksheets/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ worksheet, status, id: savedId ?? undefined }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage({ kind: 'error', text: String(data?.error ?? 'تعذر الحفظ في المكتبة.') });
        return;
      }
      setSavedId(String(data.id));
      setSavedStatus(status);
      setMessage({
        kind: 'ok',
        text: status === 'published'
          ? 'تم الحفظ والنشر في المكتبة التعليمية. الطلاب هيشوفوا نسخة الأسئلة فقط، ونموذج الإجابة محفوظ للمعلم.'
          : 'تم الحفظ كمسودة في المكتبة التعليمية (الطلاب لا يرونها قبل النشر).',
      });
    } catch (error) {
      setMessage({ kind: 'error', text: `تعذر الاتصال بالسيرفر: ${error instanceof Error ? error.message : 'خطأ'}` });
    } finally {
      setBusy('');
    }
  };

  const alertClass = message?.kind === 'error' ? 'border-red-300 bg-red-50 text-red-800'
    : message?.kind === 'warn' ? 'border-amber-300 bg-amber-50 text-amber-900'
    : 'border-emerald-300 bg-emerald-50 text-emerald-900';

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold tracking-wide text-gold">ABASS ACADEMY</p>
            <h2 className="text-xl font-extrabold text-navy sm:text-2xl">ورقتي جاهزة</h2>
            <p className="mt-1 text-sm text-slate-600">أنشئ ورقة عمل أو تدريبًا أو امتحانًا من محتوى المنهج، واطبعها بهوية الأكاديمية مع نموذج إجابة منفصل.</p>
          </div>
          <div className="rounded-xl border border-navy/10 bg-navy-50 px-3 py-2 text-xs font-bold text-navy">
            {aiOn
              ? (aiReady === false ? '⚠️ مفتاح التوليد غير مضبوط على السيرفر' : `محرك التوليد: ${aiModel || 'جاهز'}${aiProvider === 'google' ? ' (Google مجاني)' : ''}`)
              : 'الوضع اليدوي — التوليد بالذكاء الاصطناعي مقفول'}
          </div>
        </div>
      </div>

      {message && <div className={`rounded-xl border px-4 py-3 text-sm font-bold ${alertClass}`}>{message.text}</div>}

      <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="mb-3 text-lg font-extrabold text-navy">١) بيانات الورقة</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block"><span className="label">الصف</span>
            <select className="input" value={meta.grade} onChange={(event) => patchMeta({ grade: event.target.value })}>
              {GRADES.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
            </select>
          </label>
          <label className="block"><span className="label">المادة</span>
            <input className="input" value={meta.subject} onChange={(event) => patchMeta({ subject: event.target.value })} />
          </label>
          <label className="block"><span className="label">الفرع</span>
            <select className="input" value={meta.branch} onChange={(event) => patchMeta({ branch: event.target.value })}>
              {ARABIC_BRANCHES.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
            </select>
          </label>
          <label className="block"><span className="label">الدرس</span>
            <input className="input" placeholder="مثال: اسم الفاعل" value={meta.lesson} onChange={(event) => patchMeta({ lesson: event.target.value })} />
          </label>
          <label className="block"><span className="label">عنوان الورقة (اختياري)</span>
            <input className="input" placeholder="يتحدد تلقائيًا لو تركته فاضي" value={meta.title} onChange={(event) => patchMeta({ title: event.target.value })} />
          </label>
          <label className="block"><span className="label">اسم المعلم على الورقة</span>
            <input className="input" value={meta.teacherName} onChange={(event) => patchMeta({ teacherName: event.target.value })} />
          </label>
        </div>
      </section>

      <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="mb-3 text-lg font-extrabold text-navy">٢) محتوى المصدر</h3>
        <div className={`mb-3 rounded-xl border p-3 text-sm font-bold leading-7 ${aiOn ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-emerald-300 bg-emerald-50 text-emerald-900'}`}>
          {aiOn ? (
            <span><b>تنبيه خصوصية:</b> الصور والملفات والنص اللي ترفعه هنا بيتبعت لخدمة ذكاء اصطناعي خارجية (Google Gemini — الطبقة المجانية) عشان تولّد الأسئلة. الطبقة المجانية ممكن تستخدم المحتوى لتحسين خدماتها ويراجعه مراجعين بشريين. متحطش بيانات طلاب ولا أوراق عمل خاصة ولا أي محتوى سري — استخدم صفحات المنهج المنشورة أو محتوى عام.</span>
          ) : (
            <span><b>خصوصية:</b> في الوضع اليدوي قراءة الملفات بتحصل جوه المتصفح بس، ومفيش أي محتوى بيتبعت لخدمة خارجية.</span>
          )}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <span className="label">ارفع صورة من كتاب الوزارة أو PDF أو Word</span>
            <input
              type="file"
              multiple
              accept="image/*,.pdf,.docx,.txt,.md"
              className="block w-full rounded-xl border border-dashed border-navy/30 bg-navy-50/40 p-3 text-sm"
              onChange={(event) => { const list = Array.from(event.target.files ?? []); void readFiles(list); }}
            />
            <p className="mt-2 text-xs text-slate-500">حتى ٤ صفحات صور أو ٦ صفحات PDF في المرة. الصور الممسوحة تُقرأ بالقراءة البصرية.</p>
            {extracted?.images?.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {extracted.images.map((image, index) => (
                  <img key={index} src={image.dataUrl} alt={image.name} className="h-20 w-16 rounded-lg border border-navy/10 object-cover" />
                ))}
              </div>
            ) : null}
          </div>
          <div>
            <span className="label">أو اكتب / عدّل النص التعليمي</span>
            <textarea
              className="input min-h-[150px] text-sm leading-7"
              placeholder="الصق نص الدرس هنا، أو عدّل النص المستخرج من الملفات قبل التوليد."
              value={sourceText}
              onChange={(event) => setSourceText(event.target.value)}
            />
            <p className="mt-2 text-xs text-slate-500">{sourceText.trim().length} حرف</p>
          </div>
        </div>
        <label className="mt-3 block"><span className="label">ملاحظة للمولّد (اختياري)</span>
          <input className="input" placeholder="مثال: ركّز على أسئلة الإعراب، واجعل الصعوبة متوسطة" value={hint} onChange={(event) => setHint(event.target.value)} />
        </label>
      </section>

      <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="mb-3 text-lg font-extrabold text-navy">٣) إعدادات الورقة</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block"><span className="label">نوع الورقة</span>
            <select className="input" value={settings.type} onChange={(event) => patchSettings({ type: event.target.value as WorksheetSettings['type'] })}>
              {Object.entries(WORKSHEET_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block"><span className="label">عدد الأسئلة</span>
            <input type="number" min={1} max={40} className="input" value={settings.count} onChange={(event) => patchSettings({ count: Number(event.target.value) })} />
          </label>
          <label className="block"><span className="label">مستوى الصعوبة</span>
            <select className="input" value={settings.difficulty} onChange={(event) => patchSettings({ difficulty: event.target.value as Difficulty })}>
              {Object.entries(DIFFICULTIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block"><span className="label">زمن الحل (دقيقة)</span>
            <input type="number" min={1} max={300} className="input" value={settings.minutes} onChange={(event) => patchSettings({ minutes: Number(event.target.value) })} />
          </label>
          <label className="block"><span className="label">الدرجة النهائية</span>
            <input type="number" min={1} max={300} step={0.5} className="input" value={settings.totalMarks} onChange={(event) => patchSettings({ totalMarks: Number(event.target.value) })} />
          </label>
          <label className="block"><span className="label">مساحة الإجابة</span>
            <select className="input" value={settings.answerSpace} onChange={(event) => patchSettings({ answerSpace: event.target.value as WorksheetSettings['answerSpace'] })}>
              {Object.entries(ANSWER_SPACES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-3">
          <span className="label">أنواع الأسئلة</span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(QUESTION_KINDS).map(([value, label]) => {
              const active = settings.kinds.includes(value as QuestionKind);
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => toggleKind(value as QuestionKind)}
                  className={active ? 'rounded-full bg-navy px-3 py-1.5 text-xs font-bold text-white' : 'rounded-full border border-navy/20 px-3 py-1.5 text-xs font-bold text-navy'}
                >{label}</button>
              );
            })}
          </div>
        </div>
        <label className="mt-3 flex items-start gap-2 text-sm font-bold text-navy">
          <input type="checkbox" className="mt-1" checked={settings.sourceOnly} onChange={(event) => patchSettings({ sourceOnly: event.target.checked })} />
          <span>الأسئلة من المصدر المرفوع فقط (بدون معلومات خارجية)</span>
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          {aiOn && (
            <button type="button" className="btn-gold" disabled={busy !== ''} onClick={generate}>
              {busy === 'generating' ? 'جاري التوليد…' : worksheet ? 'توليد ورقة جديدة' : 'ولّد الورقة'}
            </button>
          )}
          <button type="button" className={aiOn ? 'btn-ghost' : 'btn-gold'} disabled={busy !== ''} onClick={startManual}>
            {worksheet ? 'ابدأ ورقة فاضية يدويًا' : 'إنشاء ورقة يدويًا'}
          </button>
          <button type="button" className="btn-ghost" disabled={busy !== ''} onClick={loadFromBank}>
            {busy === 'generating' ? 'جاري الجلب…' : 'من بنك الأسئلة المعتمد'}
          </button>
          {busy === 'reading' && <span className="self-center text-sm font-bold text-slate-500">جاري قراءة الملفات…</span>}
        </div>
        {!aiOn && <p className="mt-2 text-xs font-bold text-amber-800">التوليد بالذكاء الاصطناعي مقفول في هذه البيئة. الورقة اليدوية والطباعة والحفظ شغالين بالكامل.</p>}
      </section>

      {worksheet && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-navy">٤) الأسئلة ({worksheet.questions.length})</h3>
                <p className="text-sm text-slate-600">المجموع الحالي: {marksLabel(totalMarks)} درجة من {marksLabel(worksheet.settings.totalMarks)} — الزمن {worksheet.settings.minutes} دقيقة</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={preview === 'off' ? 'btn-ghost ring-2 ring-navy/30' : 'btn-ghost'} onClick={() => setPreview(preview === 'off' ? 'student' : 'off')}>
                  {preview === 'off' ? 'معاينة الورقة' : 'إغلاق المعاينة'}
                </button>
                <button type="button" className="btn-gold" onClick={() => downloadPdf('student')} disabled={busy === 'pdf-student'}>
                  {busy === 'pdf-student' ? 'جاري تجهيز الملف…' : 'تحميل PDF للطالب'}
                </button>
                <button type="button" className="btn-gold" onClick={() => downloadPdf('key')} disabled={busy === 'pdf-key'}>
                  {busy === 'pdf-key' ? 'جاري تجهيز الملف…' : 'تحميل PDF للإجابة'}
                </button>
                <button type="button" className="btn-ghost" onClick={() => downloadWord('student')} disabled={busy === 'word'}>
                  {busy === 'word' ? 'جاري تجهيز Word…' : 'تحميل Word للطالب'}
                </button>
                <button type="button" className="btn-ghost" onClick={() => downloadWord('key')} disabled={busy === 'word'}>
                  {busy === 'word' ? 'جاري تجهيز Word…' : 'تحميل Word للإجابة'}
                </button>
                <button type="button" className="btn-ghost" onClick={() => printSheet('student')}>طباعة / PDF للطالب</button>
                <button type="button" className="btn-ghost" onClick={() => printSheet('key')}>طباعة نموذج الإجابة</button>
              </div>
            </div>
            <div className={`mt-3 rounded-xl border px-3 py-2 text-sm font-bold ${reviewStats.needsReview > 0 ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-emerald-300 bg-emerald-50 text-emerald-900'}`}>
              راجع الإجابات قبل النشر — مؤكد على المصدر: {reviewStats.verified} من {reviewStats.total} · محتاج مراجعة: {reviewStats.needsReview}
            </div>
            {worksheet.source.excerpt && (
              <details className="mt-3 rounded-xl border border-navy/10 bg-navy-50/50 p-3 text-sm">
                <summary className="cursor-pointer font-bold text-navy">النص الذي قرأه المولّد من المصدر (للمراجعة)</summary>
                <p className="mt-2 whitespace-pre-wrap leading-7 text-slate-700">{worksheet.source.excerpt}</p>
              </details>
            )}
          </div>

          {preview !== 'off' && (
            <div className="rounded-2xl border border-navy/10 bg-slate-100 p-2 sm:p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-extrabold text-navy">معاينة الطباعة (A4)</p>
                <div className="flex gap-2">
                  <button type="button" className={preview === 'student' ? 'rounded-lg bg-navy px-3 py-1 text-xs font-bold text-white' : 'rounded-lg border border-navy/20 px-3 py-1 text-xs font-bold text-navy'} onClick={() => setPreview('student')}>نسخة الطالب</button>
                  <button type="button" className={preview === 'key' ? 'rounded-lg bg-navy px-3 py-1 text-xs font-bold text-white' : 'rounded-lg border border-navy/20 px-3 py-1 text-xs font-bold text-navy'} onClick={() => setPreview('key')}>نموذج الإجابة</button>
                </div>
              </div>
              <div className="wsp-preview-scroll overflow-x-auto">
                <WorksheetPrint worksheet={worksheet} variant={preview === 'key' ? 'key' : 'student'} />
              </div>
            </div>
          )}

          {worksheet.questions.map((question, index) => (
            <article key={question.id} className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-navy px-2 py-0.5 text-xs font-extrabold text-white">{index + 1}</span>
                <span className="text-xs font-bold text-slate-500">{QUESTION_KINDS[question.kind]}</span>
                <span className="rounded-md border border-navy/15 px-2 py-0.5 text-xs font-bold text-navy">{marksLabel(question.marks)} درجة</span>
                {question.verification === 'verified'
                  ? <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-extrabold text-emerald-800">✔ مؤكد على المصدر</span>
                  : <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-900">⚠ راجع ده</span>}
                <span className="flex-1" />
                {question.verification !== 'verified' && (
                  <button type="button" className="text-xs font-bold text-emerald-700 underline" onClick={() => markReviewed(question.id)}>تمّت المراجعة</button>
                )}
                <button type="button" className="text-xs font-bold text-blue-700 underline" onClick={() => setEditing(editing === question.id ? null : question.id)}>
                  {editing === question.id ? 'إغلاق التعديل' : 'تعديل'}
                </button>
                {aiOn && (
                  <button type="button" className="text-xs font-bold text-amber-700 underline" disabled={regenerating === question.id} onClick={() => void regenerateOne(question)}>
                    {regenerating === question.id ? 'جاري التوليد…' : 'إعادة توليد'}
                  </button>
                )}
                <button type="button" className="text-xs font-bold text-red-700 underline" onClick={() => removeQuestion(question.id)}>حذف</button>
              </div>

              {editing === question.id ? (
                <div className="space-y-2">
                  <textarea className="input min-h-[70px] text-sm" value={question.prompt} onChange={(event) => updateQuestion(question.id, { prompt: event.target.value })} />
                  {question.options.map((option, optionIndex) => (
                    <div key={optionIndex} className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-500">{['أ', 'ب', 'ج', 'د', 'هـ'][optionIndex]}</span>
                      <input className="input text-sm" value={option} onChange={(event) => {
                        const options = [...question.options];
                        options[optionIndex] = event.target.value;
                        updateQuestion(question.id, { options });
                      }} />
                      <button type="button" className="text-xs text-red-700" onClick={() => updateQuestion(question.id, { options: question.options.filter((_, i) => i !== optionIndex) })}>✕</button>
                    </div>
                  ))}
                  {question.kind === 'mcq' && (
                    <button type="button" className="text-xs font-bold text-blue-700 underline" onClick={() => updateQuestion(question.id, { options: [...question.options, ''] })}>+ اختيار</button>
                  )}
                  <label className="block"><span className="label">الإجابة الصحيحة</span>
                    <input className="input text-sm" value={question.answer} onChange={(event) => updateQuestion(question.id, { answer: event.target.value })} />
                  </label>
                  <label className="block"><span className="label">التفسير (يظهر في نموذج الإجابة)</span>
                    <textarea className="input min-h-[60px] text-sm" value={question.explanation} onChange={(event) => updateQuestion(question.id, { explanation: event.target.value })} />
                  </label>
                  <label className="block w-32"><span className="label">الدرجة</span>
                    <input type="number" min={0.5} step={0.5} className="input text-sm" value={question.marks} onChange={(event) => updateQuestion(question.id, { marks: Number(event.target.value) || 0.5 })} />
                  </label>
                </div>
              ) : (
                <div>
                  <p className="text-base font-bold leading-8 text-navy">{question.prompt}</p>
                  {question.options.length > 0 && (
                    <ul className="mt-2 grid gap-1 text-sm text-slate-700 sm:grid-cols-2">
                      {question.options.map((option, optionIndex) => (
                        <li key={optionIndex} className={option === question.answer ? 'font-extrabold text-emerald-800' : ''}>
                          {['أ', 'ب', 'ج', 'د', 'هـ'][optionIndex]}) {option}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900"><b>الإجابة:</b> {question.answer}</p>
                  {question.sourceQuote ? (
                    <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-6 text-slate-700">
                      <b>من نص الدرس:</b> «{question.sourceQuote}»
                      {question.sourceLocation ? <span className="text-slate-500"> — {question.sourceLocation}</span> : null}
                    </p>
                  ) : (
                    <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">مفيش مقطع مصدر متسجل للسؤال ده.</p>
                  )}
                  {question.verification !== 'verified' && question.verificationNote && (
                    <p className="mt-2 text-xs font-bold text-amber-900">سبب المراجعة: {question.verificationNote}</p>
                  )}
                </div>
              )}
            </article>
          ))}

          <div className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm">
            <p className="mb-2 text-sm font-bold text-navy">إضافة سؤال</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(QUESTION_KINDS).map(([value, label]) => (
                <button key={value} type="button" disabled={regenerating === 'new'} className="rounded-xl border border-navy/20 px-3 py-1.5 text-xs font-bold text-navy" onClick={() => (aiOn ? void addQuestion(value as QuestionKind) : addBlankQuestion(value as QuestionKind))}>
                  + {label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
            <h3 className="mb-2 text-lg font-extrabold text-navy">٥) الحفظ في المكتبة التعليمية</h3>
            <p className="mb-3 text-sm text-slate-600">
              الطلاب يرون نسخة الأسئلة فقط. نموذج الإجابة يُحفظ في ملف منفصل لا يصل إليه الطالب.
              {savedId ? ` — محفوظة حاليًا (${savedStatus === 'published' ? 'منشورة' : 'مسودة'}).` : ''}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn" disabled={busy === 'saving'} onClick={() => void save('draft')}>{busy === 'saving' ? 'جاري الحفظ…' : savedId ? 'تحديث المسودة' : 'حفظ كمسودة'}</button>
              <button type="button" className="btn-gold" disabled={busy === 'saving'} onClick={() => void save('published')}>{savedId ? 'تحديث ونشر' : 'حفظ ونشر للطلاب'}</button>
              {savedId && <a className="btn-ghost" href={`/admin/worksheets/${savedId}`}>فتح الورقة المحفوظة</a>}
            </div>
          </div>
        </section>
      )}

      {worksheet && printVariant && typeof document !== 'undefined' && createPortal(
        <div className="wsp-print-root">
          <WorksheetPrint worksheet={worksheet} variant={printVariant} />
        </div>,
        document.body,
      )}
    </div>
  );
}
