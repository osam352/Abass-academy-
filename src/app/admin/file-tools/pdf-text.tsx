'use client';

import { useState } from 'react';
import { arabicError, formatBytes, isPdfName, safeBaseName, textFileContent, textStats } from '@/lib/file-tools/common';
import { ErrorNote, OkNote, RunButton, ToolCard, downloadBlob } from './ui';
import { extractPageLines, loadPdf } from './pdf-engine';

export default function ExtractText() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [result, setResult] = useState('');
  const [pages, setPages] = useState(0);

  function pick(picked: FileList | null) {
    setError('');
    setOk('');
    setResult('');
    const next = picked?.[0];
    if (!next) return;
    if (!isPdfName(next.name, next.type)) {
      setFile(null);
      setError('الملف المختار مش PDF. اختار ملف PDF.');
      return;
    }
    setFile(next);
  }

  async function extract() {
    if (!file) {
      setError('اختار ملف PDF الأول.');
      return;
    }
    setBusy(true);
    setError('');
    setOk('');
    setResult('');
    setProgress('');
    try {
      const { doc, pages: total } = await loadPdf(file);
      setPages(total);
      const chunks: string[] = [];
      for (let page = 1; page <= total; page += 1) {
        setProgress(`جاري قراءة الصفحة ${page} من ${total}…`);
        const lines = await extractPageLines(doc, page);
        chunks.push(lines.join('\n'));
      }
      setProgress('');
      const text = chunks.join('\n\n').trim();
      if (!text) {
        setOk('');
        setError(
          'مفيش نص مقروء في الملف: غالبًا الصفحات صور ممسوحة ضوئيًا، والاستخراج بيقرأ النص الأصلي بس. استخدم أداة «PDF إلى صور» وحوّل الصفحات صورًا.',
        );
        return;
      }
      setResult(text);
      const stats = textStats(text);
      setOk(`تم استخراج ${stats.words} كلمة من ${total} صفحة. راجع النص تحت، وبعدها نزّله كملف نصي.`);
    } catch (extractError) {
      setProgress('');
      setError(arabicError(extractError));
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!result || !file) return;
    downloadBlob(`${safeBaseName(file.name)}.txt`, new Blob([textFileContent(result)], { type: 'text/plain;charset=utf-8' }));
  }

  const stats = result ? textStats(result) : null;

  return (
    <ToolCard title="استخراج النص من PDF" hint="بيقرأ النص الأصلي من صفحات PDF ويطلعلك نص نضيف تنزّله كملف نصي. الملفات الممسوحة ضوئيًا (صور) مفيهاش نص أصلي، فبتطلع فاضية.">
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

      {file && <p className="text-sm font-bold text-slate-600">{file.name} · {formatBytes(file.size)}{pages ? ` · ${pages} صفحة` : ''}</p>}

      {progress && <p className="text-sm font-bold text-slate-600">{progress}</p>}
      <ErrorNote message={error} />
      <OkNote message={ok} />

      <div className="flex flex-wrap gap-2">
        <RunButton onClick={extract} busy={busy} idle="استخرج النص" busyLabel="جاري الاستخراج…" />
        {result && (
          <button type="button" onClick={download} className="btn-ghost text-sm">
            نزّل ملف نصي (.txt)
          </button>
        )}
      </div>

      {stats && (
        <p className="text-xs font-bold text-slate-500">
          {stats.words} كلمة · {stats.chars} حرف · {stats.lines} سطر
        </p>
      )}

      {result && (
        <textarea
          readOnly
          value={result}
          rows={12}
          dir="auto"
          className="input font-mono text-sm leading-7"
          aria-label="النص المستخرج"
        />
      )}
    </ToolCard>
  );
}
