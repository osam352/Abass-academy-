'use client';

import { useState } from 'react';
import { arabicError, formatBytes, isPdfName, safeBaseName, toBlobPart } from '@/lib/file-tools/common';
import { ErrorNote, Field, OkNote, RunButton, ToolCard, downloadBlob } from './ui';
import { loadPdf, renderPage } from './pdf-engine';

type Level = 'light' | 'medium' | 'strong';

const PRESETS: Record<Level, { scale: number; quality: number; label: string; hint: string }> = {
  light: { scale: 1.8, quality: 0.82, label: 'خفيف', hint: 'جودة عالية وحجم أقل شوية' },
  medium: { scale: 1.4, quality: 0.65, label: 'متوسط', hint: 'توازن بين الجودة والحجم' },
  strong: { scale: 1.05, quality: 0.5, label: 'قوي', hint: 'أصغر حجم ممكن، الجودة أقل' },
};

export default function CompressPdf() {
  const [file, setFile] = useState<File | null>(null);
  const [level, setLevel] = useState<Level>('medium');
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

  async function compress() {
    if (!file) {
      setError('اختار ملف PDF الأول.');
      return;
    }
    setBusy(true);
    setError('');
    setOk('');
    setProgress('');
    try {
      const { PDFDocument } = await import('pdf-lib');
      const { doc, pages } = await loadPdf(file);
      if (!pages) throw new Error('الملف مفيهوش صفحات.');
      const preset = PRESETS[level];
      const out = await PDFDocument.create();
      for (let page = 1; page <= pages; page += 1) {
        setProgress(`جاري ضغط الصفحة ${page} من ${pages}…`);
        const rendered = await renderPage(doc, page, { scale: preset.scale, type: 'image/jpeg', quality: preset.quality });
        const bytes = new Uint8Array(await rendered.blob.arrayBuffer());
        const image = await out.embedJpg(bytes);
        const sheet = out.addPage([rendered.width, rendered.height]);
        sheet.drawImage(image, { x: 0, y: 0, width: rendered.width, height: rendered.height });
      }
      const compressed = await out.save();
      setProgress('');
      const before = file.size;
      const after = compressed.byteLength;
      if (after >= before) {
        setOk(
          `الملف الأصلي ${formatBytes(before)}، والناتج ${formatBytes(after)} — يعني الملف مضغوط أصلًا ومفيش توفير في الحجم بالمستوى ده. جرّب مستوى «قوي»، ولو برضه مفيش توفير يبقى الملف مش محتاج ضغط.`,
        );
        return;
      }
      const saved = Math.round(((before - after) / before) * 100);
      downloadBlob(`${safeBaseName(file.name)}-مضغوط.pdf`, new Blob([toBlobPart(compressed)], { type: 'application/pdf' }));
      setOk(`تم الضغط: من ${formatBytes(before)} إلى ${formatBytes(after)} (وفّرت ${saved}%)، والملف نزل على جهازك.`);
    } catch (compressError) {
      setProgress('');
      setError(arabicError(compressError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolCard
      title="ضغط PDF"
      hint="الضغط بيحوّل كل صفحة لصورة بجودة أقل، فبينفع مع الملفات الممسوحة ضوئيًا والصور الكبيرة. الملفات اللي نصها أصلي ومضغوطة أصلًا ممكن متوفرش فيها كتير."
    >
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

      <Field label="مستوى الضغط">
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(PRESETS) as Level[]).map((key) => {
            const selected = key === level;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setLevel(key)}
                className={
                  selected
                    ? 'rounded-xl border-2 border-gold bg-gold-50 px-3 py-2 text-right'
                    : 'rounded-xl border border-navy/15 px-3 py-2 text-right hover:bg-navy/5'
                }
              >
                <span className="block text-sm font-extrabold text-navy">{PRESETS[key].label}</span>
                <span className="block text-xs text-slate-600">{PRESETS[key].hint}</span>
              </button>
            );
          })}
        </div>
      </Field>

      {progress && <p className="text-sm font-bold text-slate-600">{progress}</p>}
      <ErrorNote message={error} />
      <OkNote message={ok} />
      <RunButton onClick={compress} busy={busy} idle="اضغط الملف" busyLabel="جاري الضغط…" />
    </ToolCard>
  );
}
