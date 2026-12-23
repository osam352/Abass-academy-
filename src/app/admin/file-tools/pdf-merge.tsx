'use client';

import { useState } from 'react';
import { arabicError, formatBytes, isPdfName, safeBaseName, toBlobPart } from '@/lib/file-tools/common';
import { mergePdfs } from '@/lib/file-tools/pdf';
import { ErrorNote, OkNote, RunButton, ToolCard, downloadBlob } from './ui';

export default function MergePdf() {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  function addFiles(picked: FileList | null) {
    setError('');
    setOk('');
    const list = Array.from(picked ?? []);
    if (!list.length) return;
    const rejected = list.filter((file) => !isPdfName(file.name, file.type));
    if (rejected.length) {
      setError(`الملفات دي مش PDF: ${rejected.map((file) => file.name).join('، ')}. اختار ملفات PDF بس.`);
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

  async function merge() {
    if (files.length < 2) {
      setError('اختار ملفين PDF على الأقل علشان الدمج ينفع.');
      return;
    }
    setBusy(true);
    setError('');
    setOk('');
    try {
      const payload = await Promise.all(
        files.map(async (file) => ({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) })),
      );
      const merged = await mergePdfs(payload);
      downloadBlob(`مدموج-${safeBaseName(files[0].name)}.pdf`, new Blob([toBlobPart(merged.bytes)], { type: 'application/pdf' }));
      setOk(`تم دمج ${files.length} ملفات في ملف واحد فيه ${merged.pages} صفحة (${formatBytes(merged.bytes.byteLength)})، ونزل على جهازك.`);
    } catch (mergeError) {
      setError(arabicError(mergeError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolCard title="دمج PDF" hint="اختار ملفين أو أكتر، رتّبهم زي ما تحب، وطلع ملف PDF واحد. الترتيب اللي تحت هو ترتيب الصفحات في الملف الناتج.">
      <label className="block">
        <span className="mb-1 block text-sm font-bold text-navy">ملفات PDF</span>
        <input
          type="file"
          accept="application/pdf,.pdf"
          multiple
          onChange={(event) => {
            addFiles(event.target.files);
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

      <ErrorNote message={error} />
      <OkNote message={ok} />
      <div className="flex flex-wrap items-center gap-2">
        <RunButton onClick={merge} busy={busy} idle="ادمج الملفات" busyLabel="جاري الدمج…" />
        {files.length > 0 && (
          <button type="button" onClick={() => { setFiles([]); setError(''); setOk(''); }} className="btn-ghost text-sm">
            مسح القائمة
          </button>
        )}
      </div>
    </ToolCard>
  );
}
