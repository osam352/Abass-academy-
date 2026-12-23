'use client';

import { useState } from 'react';
import { arabicError, formatBytes, isPdfName, safeBaseName, toBlobPart } from '@/lib/file-tools/common';
import { ErrorNote, Field, OkNote, RunButton, ToolCard, downloadBlob } from './ui';
import { loadPdf, renderPage } from './pdf-engine';

type Quality = 'high' | 'medium' | 'low';

const QUALITY: Record<Quality, { scale: number; label: string; hint: string }> = {
  high: { scale: 2.5, label: 'عالية', hint: 'أوضح صور، حجم أكبر' },
  medium: { scale: 1.6, label: 'متوسطة', hint: 'مناسبة للعرض والمشاركة' },
  low: { scale: 1, label: 'خفيفة', hint: 'أصغر حجم' },
};

export default function PdfToImages() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<'png' | 'jpeg'>('png');
  const [quality, setQuality] = useState<Quality>('medium');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  function pick(picked: FileList | null) {
    setError('');
    setOk('');
    const next = picked?.[0];
    if (!next) return;
    if (!isPdfName(next.name, next.type)) {
      setFile(null);
      setError('الملف المختار مش PDF. اختار ملف PDF.');
      return;
    }
    setFile(next);
  }

  async function convert() {
    if (!file) {
      setError('اختار ملف PDF الأول.');
      return;
    }
    setBusy(true);
    setError('');
    setOk('');
    setProgress('');
    try {
      const { doc, pages } = await loadPdf(file);
      if (!pages) throw new Error('الملف مفيهوش صفحات.');
      const base = safeBaseName(file.name);
      const extension = format === 'png' ? 'png' : 'jpg';
      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const outputs: { name: string; bytes: Uint8Array }[] = [];
      for (let page = 1; page <= pages; page += 1) {
        setProgress(`جاري تحويل الصفحة ${page} من ${pages}…`);
        const rendered = await renderPage(doc, page, { scale: QUALITY[quality].scale, type: mime, quality: 0.92 });
        const bytes = new Uint8Array(await rendered.blob.arrayBuffer());
        outputs.push({ name: `page-${String(page).padStart(2, '0')}.${extension}`, bytes });
      }
      setProgress('');
      if (outputs.length === 1) {
        downloadBlob(`${base}.${extension}`, new Blob([toBlobPart(outputs[0].bytes)], { type: mime }));
        setOk(`تم تحويل الصفحة الوحيدة إلى صورة ${extension.toUpperCase()} (${formatBytes(outputs[0].bytes.byteLength)}) ونزلت على جهازك.`);
        return;
      }
      const { zipSync } = await import('fflate');
      const entries: Record<string, Uint8Array> = {};
      for (const output of outputs) entries[output.name] = output.bytes;
      const zipped = zipSync(entries, { level: 0 });
      downloadBlob(`${base}-صور.zip`, new Blob([toBlobPart(zipped)], { type: 'application/zip' }));
      setOk(`تم تحويل ${outputs.length} صفحة إلى صور ${extension.toUpperCase()} ونزلوا في ملف ZIP واحد على جهازك.`);
    } catch (convertError) {
      setProgress('');
      setError(arabicError(convertError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolCard title="PDF إلى صور" hint="بيحوّل كل صفحة في ملف PDF إلى صورة. صفحة واحدة بتنزل صورة لوحدها، وأكتر من صفحة بتنزل في ملف ZIP.">
      <label className="block">
        <span className="mb-1 block text-sm font-bold text-navy">ملف PDF</span>
        <input
          type="file"
          accept="application/pdf,.pdf"
          onChange={(event) => {
            pick(event.target.files);
            event.target.value = '';
          }}
          className="w-full cursor-pointer rounded-xl border border-navy/20 bg-white px-3 py-2 text-sm"
        />
      </label>

      {file && <p className="text-sm font-bold text-slate-600">{file.name} · {formatBytes(file.size)}</p>}

      <Field label="صيغة الصور">
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm font-bold text-navy">
            <input type="radio" name="image-format" checked={format === 'png'} onChange={() => setFormat('png')} />
            PNG (أوضح للنص)
          </label>
          <label className="flex items-center gap-2 text-sm font-bold text-navy">
            <input type="radio" name="image-format" checked={format === 'jpeg'} onChange={() => setFormat('jpeg')} />
            JPG (أصغر حجمًا)
          </label>
        </div>
      </Field>

      <Field label="جودة الصور">
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(QUALITY) as Quality[]).map((key) => {
            const selected = key === quality;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setQuality(key)}
                className={
                  selected
                    ? 'rounded-xl border-2 border-gold bg-gold-50 px-3 py-2 text-right'
                    : 'rounded-xl border border-navy/15 px-3 py-2 text-right hover:bg-navy/5'
                }
              >
                <span className="block text-sm font-extrabold text-navy">{QUALITY[key].label}</span>
                <span className="block text-xs text-slate-600">{QUALITY[key].hint}</span>
              </button>
            );
          })}
        </div>
      </Field>

      {progress && <p className="text-sm font-bold text-slate-600">{progress}</p>}
      <ErrorNote message={error} />
      <OkNote message={ok} />
      <RunButton onClick={convert} busy={busy} idle="حوّل إلى صور" busyLabel="جاري التحويل…" />
    </ToolCard>
  );
}
