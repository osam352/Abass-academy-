'use client';

import { useState } from 'react';
import MergePdf from './pdf-merge';
import SplitPdf from './pdf-split';
import CompressPdf from './pdf-compress';
import ExtractText from './pdf-text';
import PdfToImages from './pdf-images';
import ImagesToPdf from './images-pdf';
import TextTools from './text-tools';
import Book3d from './book-3d';

const TOOLS = [
  { id: 'merge', label: 'دمج PDF' },
  { id: 'split', label: 'تقسيم PDF' },
  { id: 'compress', label: 'ضغط PDF' },
  { id: 'text', label: 'استخراج النص' },
  { id: 'images-pdf', label: 'صور إلى PDF' },
  { id: 'pdf-images', label: 'PDF إلى صور' },
  { id: 'text-tools', label: 'أدوات النصوص' },
  { id: 'book-3d', label: 'الكتاب التفاعلي 3D' },
] as const;

type ToolId = (typeof TOOLS)[number]['id'];

export default function FileTools() {
  const [active, setActive] = useState<ToolId>('merge');

  return (
    <div className="space-y-4">
      <nav aria-label="أدوات الملفات" className="rounded-2xl border border-navy/10 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {TOOLS.map((tool) => {
            const selected = tool.id === active;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActive(tool.id)}
                aria-current={selected ? 'page' : undefined}
                className={
                  selected
                    ? 'rounded-xl bg-navy px-4 py-2 text-sm font-extrabold text-white shadow-sm'
                    : 'rounded-xl border border-navy/15 px-4 py-2 text-sm font-bold text-navy transition hover:bg-navy/5'
                }
              >
                {tool.label}
              </button>
            );
          })}
        </div>
      </nav>

      {active === 'merge' && <MergePdf />}
      {active === 'split' && <SplitPdf />}
      {active === 'compress' && <CompressPdf />}
      {active === 'text' && <ExtractText />}
      {active === 'images-pdf' && <ImagesToPdf />}
      {active === 'pdf-images' && <PdfToImages />}
      {active === 'text-tools' && <TextTools />}
      {active === 'book-3d' && <Book3d />}
    </div>
  );
}
