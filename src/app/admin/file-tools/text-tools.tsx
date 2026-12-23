'use client';

import { useMemo, useState } from 'react';
import { changeCase, dropEmptyLines, safeBaseName, textFileContent, textStats, tidySpaces, type CaseMode } from '@/lib/file-tools/common';
import { OkNote, ToolCard, downloadBlob } from './ui';

export default function TextTools() {
  const [text, setText] = useState('');
  const [copied, setCopied] = useState('');

  const stats = useMemo(() => textStats(text), [text]);

  function apply(transform: (value: string) => string, message: string) {
    setText((current) => transform(current));
    setCopied(message);
    window.setTimeout(() => setCopied(''), 3000);
  }

  const cases: { mode: CaseMode; label: string }[] = [
    { mode: 'upper', label: 'حروف كبيرة' },
    { mode: 'lower', label: 'حروف صغيرة' },
    { mode: 'title', label: 'أول كل كلمة كبيرة' },
    { mode: 'sentence', label: 'أول كل جملة كبيرة' },
  ];

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('تم نسخ النص.');
    } catch {
      setCopied('المتصفح منع النسخ التلقائي. حدّد النص وانسخه يدويًا.');
    }
    window.setTimeout(() => setCopied(''), 4000);
  }

  function download() {
    downloadBlob(`نص-${safeBaseName('ملف')}.txt`, new Blob([textFileContent(text)], { type: 'text/plain;charset=utf-8' }));
  }

  return (
    <ToolCard title="أدوات النصوص" hint="الصق النص وهتلاقي عدد الكلمات والحروف بيتحدّث فورًا، مع تحويل حالة الحروف وحذف المسافات الزائدة. كل الحساب على جهازك.">
      <label className="block">
        <span className="mb-1 block text-sm font-bold text-navy">النص</span>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={10}
          dir="auto"
          placeholder="الصق النص هنا…"
          className="input text-sm leading-7"
        />
      </label>

      <div className="grid grid-cols-2 gap-2 rounded-xl border border-navy/10 bg-navy-50 p-3 text-center sm:grid-cols-5">
        <div>
          <p className="text-lg font-extrabold text-navy">{stats.words}</p>
          <p className="text-xs font-bold text-slate-500">كلمة</p>
        </div>
        <div>
          <p className="text-lg font-extrabold text-navy">{stats.chars}</p>
          <p className="text-xs font-bold text-slate-500">حرف (بالمسافات)</p>
        </div>
        <div>
          <p className="text-lg font-extrabold text-navy">{stats.charsNoSpaces}</p>
          <p className="text-xs font-bold text-slate-500">حرف (بلا مسافات)</p>
        </div>
        <div>
          <p className="text-lg font-extrabold text-navy">{stats.lines}</p>
          <p className="text-xs font-bold text-slate-500">سطر</p>
        </div>
        <div>
          <p className="text-lg font-extrabold text-navy">{stats.paragraphs}</p>
          <p className="text-xs font-bold text-slate-500">فقرة</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {cases.map((item) => (
          <button
            key={item.mode}
            type="button"
            onClick={() => apply((value) => changeCase(value, item.mode), `تم التحويل: ${item.label}.`)}
            className="btn-ghost text-sm"
          >
            {item.label}
          </button>
        ))}
        <button type="button" onClick={() => apply(tidySpaces, 'تم حذف المسافات الزائدة.')} className="btn-ghost text-sm">
          حذف المسافات الزائدة
        </button>
        <button type="button" onClick={() => apply(dropEmptyLines, 'تم حذف السطور الفاضية.')} className="btn-ghost text-sm">
          حذف السطور الفاضية
        </button>
      </div>

      <OkNote message={copied} />

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy} disabled={!text} className="btn-ghost text-sm disabled:opacity-50">
          انسخ النص
        </button>
        <button type="button" onClick={download} disabled={!text} className="btn-ghost text-sm disabled:opacity-50">
          نزّل ملف نصي (.txt)
        </button>
        <button type="button" onClick={() => { setText(''); setCopied(''); }} disabled={!text} className="btn-ghost text-sm disabled:opacity-50">
          مسح
        </button>
      </div>

      <p className="text-xs leading-6 text-slate-500">
        ملاحظة: تحويل حالة الحروف بيأثر على الحروف الإنجليزية. الحروف العربية مفيهاش كبير وصغير.
      </p>
    </ToolCard>
  );
}
