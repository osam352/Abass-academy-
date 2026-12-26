'use client';

import { useState } from 'react';
import { arabicError, formatBytes, isPdfName, parsePageRanges, safeBaseName, toBlobPart } from '@/lib/file-tools/common';
import { extractPages, pageCountOf, splitEveryPage } from '@/lib/file-tools/pdf';
import { ErrorNote, Field, OkNote, RunButton, ToolCard, downloadBlob } from './ui';

type Mode = 'each' | 'range' | 'chunks';

export default function SplitPdf() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<Mode>('range');
  const [ranges, setRanges] = useState('1-3');
  const [chunkSize, setChunkSize] = useState('10');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  async function pick(picked: FileList | null) {
    setError('');
    setOk('');
    setPageCount(0);
    const next = picked?.[0];
    if (!next) return;
    if (!isPdfName(next.name, next.type)) {
      setFile(null);
      setError('الملف المختار مش PDF. اختار ملف PDF.');
      return;
    }
    setFile(next);
    try {
      setPageCount(await pageCountOf(new Uint8Array(await next.arrayBuffer()), next.name));
    } catch (loadError) {
      setFile(null);
      setError(arabicError(loadError));
    }
  }

  async function split() {
    if (!file) {
      setError('اختار ملف PDF الأول.');
      return;
    }
    setBusy(true);
    setError('');
    setOk('');
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const total = await pageCountOf(bytes, file.name);
      if (!total) throw new Error('الملف مفيهوش صفحات.');
      setPageCount(total);
      const base = safeBaseName(file.name);

      if (mode === 'each') {
        const parts = await splitEveryPage(bytes, file.name);
        const { zipSync } = await import('fflate');
        const entries: Record<string, Uint8Array> = {};
        for (const part of parts) entries[part.name] = part.bytes;
        const zipped = zipSync(entries, { level: 0 });
        downloadBlob(`${base}-صفحات-منفصلة.zip`, new Blob([toBlobPart(zipped)], { type: 'application/zip' }));
        setOk(`تم تقسيم الملف إلى ${parts.length} ملف PDF، كل صفحة في ملف لوحدها، ونزلوا في ملف ZIP واحد على جهازك.`);
        return;
      }

      if (mode === 'chunks') {
        const size = Number.parseInt(chunkSize, 10);
        if (!Number.isFinite(size) || size < 1) throw new Error('اكتب عدد صفحات صحيح في الملف الواحد، 1 أو أكتر.');
        if (size >= total) throw new Error(`الملف فيه ${total} صفحة، فلو خليت كل ${size} صفحة في ملف مش هيحصل تقسيم. قلّل العدد.`);
        const chunks: { name: string; bytes: Uint8Array }[] = [];
        for (let start = 1; start <= total; start += size) {
          const end = Math.min(start + size - 1, total);
          const pagesInChunk: number[] = [];
          for (let page = start; page <= end; page += 1) pagesInChunk.push(page);
          const part = await extractPages(bytes, pagesInChunk, file.name);
          chunks.push({ name: `${base}-صفحات-${start}-${end}.pdf`, bytes: part });
        }
        if (chunks.length === 1) {
          downloadBlob(chunks[0].name, new Blob([toBlobPart(chunks[0].bytes)], { type: 'application/pdf' }));
          setOk(`تم تجهيز ملف واحد فيه ${total} صفحة، ونزل على جهازك.`);
          return;
        }
        const { zipSync } = await import('fflate');
        const entries: Record<string, Uint8Array> = {};
        for (const part of chunks) entries[part.name] = part.bytes;
        const zipped = zipSync(entries, { level: 0 });
        downloadBlob(`${base}-مقسم-${size}-صفحات.zip`, new Blob([toBlobPart(zipped)], { type: 'application/zip' }));
        setOk(`تم تقسيم الملف إلى ${chunks.length} ملف، كل واحد فيهم ${size} صفحة (آخر ملف ممكن يكون أقل)، ونزلوا في ملف ZIP واحد على جهازك.`);
        return;
      }

      const pages = parsePageRanges(ranges, total);
      const extracted = await extractPages(bytes, pages, file.name);
      downloadBlob(`${base}-صفحات-${pages[0]}-${pages[pages.length - 1]}.pdf`, new Blob([toBlobPart(extracted)], { type: 'application/pdf' }));
      setOk(`تم استخراج ${pages.length} صفحة (${pages.join('، ')}) في ملف PDF واحد (${formatBytes(extracted.byteLength)}).`);
    } catch (splitError) {
      setError(arabicError(splitError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolCard title="تقسيم PDF" hint="اختار ملف، وبعدها إما تفصل كل صفحة في ملف لوحدها (بتنزل في ZIP)، أو تستخرج نطاق صفحات معيّن في ملف واحد، أو تقسّمه لملفات متساوية كل واحد فيها عدد صفحات تحدده.">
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

      {file && (
        <p className="text-sm font-bold text-slate-600">
          {file.name} · {formatBytes(file.size)}
          {pageCount > 0 ? ` · ${pageCount} صفحة` : ''}
        </p>
      )}

      <Field label="طريقة التقسيم">
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm font-bold text-navy">
            <input type="radio" name="split-mode" checked={mode === 'range'} onChange={() => setMode('range')} />
            نطاق صفحات في ملف واحد
          </label>
          <label className="flex items-center gap-2 text-sm font-bold text-navy">
            <input type="radio" name="split-mode" checked={mode === 'each'} onChange={() => setMode('each')} />
            كل صفحة في ملف لوحدها (ZIP)
          </label>
          <label className="flex items-center gap-2 text-sm font-bold text-navy">
            <input type="radio" name="split-mode" checked={mode === 'chunks'} onChange={() => setMode('chunks')} />
            ملفات متساوية (كل عدد صفحات في ملف)
          </label>
        </div>
      </Field>

      {mode === 'range' && (
        <Field label="الصفحات المطلوبة">
          <input
            type="text"
            value={ranges}
            onChange={(event) => setRanges(event.target.value)}
            placeholder="مثال: 1-3 أو 5 أو 2,4,6"
            className="input"
            dir="ltr"
          />
        </Field>
      )}

      {mode === 'chunks' && (
        <Field label="عدد الصفحات في الملف الواحد">
          <input
            type="number"
            min={1}
            value={chunkSize}
            onChange={(event) => {
              setChunkSize(event.target.value);
              setError('');
            }}
            placeholder="مثال: 10"
            className="input"
            dir="ltr"
          />
        </Field>
      )}

      <ErrorNote message={error} />
      <OkNote message={ok} />
      <RunButton onClick={split} busy={busy} idle="اقسم الملف" busyLabel="جاري التقسيم…" />
    </ToolCard>
  );
}
