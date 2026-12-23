'use client';

import { useState } from 'react';
import { arabicError, formatBytes, isImageName, safeBaseName, toBlobPart } from '@/lib/file-tools/common';
import { imagesToPdf, type PdfImage } from '@/lib/file-tools/pdf';
import { ErrorNote, Field, OkNote, RunButton, ToolCard, downloadBlob } from './ui';

type PageSize = 'a4' | 'a4-landscape' | 'fit';
type Margin = 'none' | 'small' | 'medium';

const MARGINS: Record<Margin, number> = { none: 0, small: 18, medium: 36 };

async function readImage(file: File): Promise<PdfImage> {
  const buffer = new Uint8Array(await file.arrayBuffer());
  const type = (file.type || '').toLowerCase();
  const isPng = type === 'image/png' || /\.png$/i.test(file.name);
  const isJpeg = type === 'image/jpeg' || /\.jpe?g$/i.test(file.name);
  if (isPng || isJpeg) {
    return { kind: isPng ? 'png' : 'jpeg', bytes: buffer };
  }
  // أي صيغة تانية (WEBP/GIF/BMP/HEIC اللي المتصفح يفهمها) → نحوّلها JPEG عبر canvas.
  const bitmap = await createImageBitmap(new Blob([toBlobPart(buffer)], { type: type || 'application/octet-stream' })).catch(() => null);
  if (!bitmap) throw new Error(`تعذّرت قراءة الصورة «${file.name}». جرّب صورة بصيغة JPG أو PNG.`);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('المتصفح مش قادر يقرأ الصورة. جرّب صورة بصيغة JPG أو PNG.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0);
  bitmap.close?.();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  if (!blob) throw new Error(`تعذّر تحويل الصورة «${file.name}».`);
  return { kind: 'jpeg', bytes: new Uint8Array(await blob.arrayBuffer()) };
}

export default function ImagesToPdf() {
  const [files, setFiles] = useState<File[]>([]);
  const [size, setSize] = useState<PageSize>('a4');
  const [margin, setMargin] = useState<Margin>('small');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  function add(picked: FileList | null) {
    setError('');
    setOk('');
    const list = Array.from(picked ?? []);
    if (!list.length) return;
    const bad = list.filter((file) => !isImageName(file.name, file.type));
    if (bad.length) {
      setError(`الملفات دي مش صور: ${bad.map((file) => file.name).join('، ')}. اختار صور JPG أو PNG أو WEBP.`);
      return;
    }
    setFiles((current) => [...current, ...list]);
  }

  function move(index: number, direction: -1 | 1) {
    setFiles((current) => {
      const next = current.slice();
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  }

  async function build() {
    if (!files.length) {
      setError('اختار صورة واحدة على الأقل.');
      return;
    }
    setBusy(true);
    setError('');
    setOk('');
    try {
      const items: PdfImage[] = [];
      for (const file of files) items.push(await readImage(file));
      const bytes = await imagesToPdf(items, { pageSize: size, margin: MARGINS[margin] });
      downloadBlob(`صور-${safeBaseName(files[0].name)}.pdf`, new Blob([toBlobPart(bytes)], { type: 'application/pdf' }));
      setOk(`تم تجميع ${files.length} صورة في ملف PDF واحد (${formatBytes(bytes.byteLength)})، ونزل على جهازك.`);
    } catch (buildError) {
      setError(arabicError(buildError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolCard title="صور إلى PDF" hint="حوّل صورك إلى ملف PDF واحد بالترتيب اللي تحبه. الصور بتتحوّل على جهازك، ومبتترفعش لأي مكان.">
      <label className="block">
        <span className="mb-1 block text-sm font-bold text-navy">الصور</span>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(event) => {
            add(event.target.files);
            event.target.value = '';
          }}
          className="w-full cursor-pointer rounded-xl border border-navy/20 bg-white px-3 py-2 text-sm"
        />
      </label>

      {files.length > 0 && (
        <ol className="space-y-2">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy/10 bg-navy-50 px-3 py-2">
              <span className="text-sm font-bold text-navy">
                {index + 1}. {file.name} <span className="font-normal text-slate-500">({formatBytes(file.size)})</span>
              </span>
              <span className="flex gap-1">
                <button type="button" onClick={() => move(index, -1)} className="btn-ghost px-2 py-1 text-xs" aria-label="تحريك لأعلى">▲</button>
                <button type="button" onClick={() => move(index, 1)} className="btn-ghost px-2 py-1 text-xs" aria-label="تحريك لأسفل">▼</button>
                <button
                  type="button"
                  onClick={() => setFiles((current) => current.filter((_item, position) => position !== index))}
                  className="btn-ghost px-2 py-1 text-xs"
                >
                  حذف
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="مقاس الصفحة">
          <select value={size} onChange={(event) => setSize(event.target.value as PageSize)} className="input">
            <option value="a4">A4 طولي</option>
            <option value="a4-landscape">A4 عرضي</option>
            <option value="fit">بمقاس الصورة</option>
          </select>
        </Field>
        <Field label="الهامش">
          <select value={margin} onChange={(event) => setMargin(event.target.value as Margin)} className="input">
            <option value="none">بدون هامش</option>
            <option value="small">هامش صغير</option>
            <option value="medium">هامش متوسط</option>
          </select>
        </Field>
      </div>

      <ErrorNote message={error} />
      <OkNote message={ok} />
      <div className="flex flex-wrap items-center gap-2">
        <RunButton onClick={build} busy={busy} idle="اعمل ملف PDF" busyLabel="جاري التجميع…" />
        {files.length > 0 && (
          <button type="button" onClick={() => { setFiles([]); setError(''); setOk(''); }} className="btn-ghost text-sm">
            مسح القائمة
          </button>
        )}
      </div>
    </ToolCard>
  );
}
