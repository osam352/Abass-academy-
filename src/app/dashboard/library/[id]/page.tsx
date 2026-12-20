import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';
import { normAr } from '@/lib/ar';
import PrintButton from './print-button';

export const dynamic = 'force-dynamic';

function inlineText(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\`[^\`]+\`)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*')) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index} className="rounded bg-slate-100 px-1">{part.slice(1, -1)}</code>;
    return part;
  });
}

function MarkdownContent({ source }: { source: string }) {
  const lines = source.replace(/\r/g, '').split('\n');
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let ordered = false;
  let tableRows: string[][] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(<p key={`p-${blocks.length}`} className="my-3 leading-8">{inlineText(paragraph.join(' '))}</p>);
      paragraph = [];
    }
  };
  const flushTable = () => {
    if (!tableRows.length) return;
    const rows = tableRows.filter((row) => !row.every((cell) => /^:?-{3,}:?$/.test(cell.trim())));
    const [header, ...body] = rows;
    blocks.push(<div key={`t-${blocks.length}`} className="my-5 overflow-x-auto"><table className="worksheet-table"><thead><tr>{(header ?? []).map((cell, index) => <th key={index}>{inlineText(cell)}</th>)}</tr></thead><tbody>{body.map((row, rowIndex) => <tr key={rowIndex}>{(header ?? []).map((_, cellIndex) => <td key={cellIndex}>{inlineText(row[cellIndex] ?? '')}</td>)}</tr>)}</tbody></table></div>);
    tableRows = [];
  };
  const flushList = () => {
    if (list.length) {
      const Tag = ordered ? 'ol' : 'ul';
      blocks.push(<Tag key={`l-${blocks.length}`} className={ordered ? 'my-3 list-decimal space-y-2 pr-7 leading-8' : 'my-3 list-disc space-y-2 pr-7 leading-8'}>{list.map((item, index) => <li key={index}>{inlineText(item)}</li>)}</Tag>);
      list = [];
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushParagraph(); flushList(); flushTable(); continue; }
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    const bullet = /^[-*+]\s+(.+)$/.exec(line);
    const number = /^\d+[.)]\s+(.+)$/.exec(line);
    const cells = line.startsWith('|') && line.endsWith('|') ? line.slice(1, -1).split('|').map((cell) => cell.trim()) : null;
    if (tableRows.length && !cells) flushTable();
    if (cells) {
      flushParagraph(); flushList();
      tableRows.push(cells);
    } else if (heading) {
      flushParagraph(); flushList();
      const level = heading[1].length;
      const className = level === 1 ? 'mb-4 mt-7 text-2xl font-black text-slate-900' : level === 2 ? 'mb-3 mt-6 text-xl font-extrabold text-blue-950' : 'mb-2 mt-5 text-lg font-bold text-blue-900';
      blocks.push(level === 1
        ? <h1 key={blocks.length} className={className}>{inlineText(heading[2])}</h1>
        : level === 2
          ? <h2 key={blocks.length} className={className}>{inlineText(heading[2])}</h2>
          : <h3 key={blocks.length} className={className}>{inlineText(heading[2])}</h3>);
    } else if (bullet || number) {
      flushParagraph();
      const isOrdered = Boolean(number);
      if (list.length && ordered !== isOrdered) flushList();
      ordered = isOrdered;
      list.push((bullet || number)![1]);
    } else if (/^---+$/.test(line)) {
      flushParagraph(); flushList();
      blocks.push(<hr key={blocks.length} className="my-5 border-slate-200" />);
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph(); flushList(); flushTable();
  return <div className="text-[15px] text-slate-800 sm:text-base">{blocks}</div>;
}

export default async function LibraryResourcePage({ params }: { params: { id: string } }) {
  const { profile } = await requireUser();
  const staff = isStaffProfile(profile);
  const supabase = db();
  const { data: resource } = await supabase.from('resources').select('*').eq('id', params.id).maybeSingle();
  if (!resource || (!staff && resource.status !== 'published')) notFound();

  const studentGrade = String(profile?.grade ?? '').trim();
  if (!staff && studentGrade && resource.grade && normAr(studentGrade) !== normAr(String(resource.grade))) notFound();
  if (!resource.file_path || !resource.file_path.toLowerCase().endsWith('.md')) notFound();

  const { data: file, error } = await supabase.storage.from('resources').download(resource.file_path);
  if (error || !file) notFound();
  const content = await file.text();

  return (
    <main dir="rtl" className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <p className="text-sm font-bold text-blue-800">مكتبة عباس أكاديمي · {resource.grade || 'كل الصفوف'}</p>
          <h1 className="mt-1 text-2xl font-black text-slate-950">{resource.title}</h1>
          {resource.description ? <p className="mt-2 text-sm text-slate-600">{resource.description}</p> : null}
          {resource.status === 'draft' ? <p className="mt-2 text-xs font-bold text-amber-700">نسخة خاصة بالمعلم — غير منشورة للطلاب</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {staff ? <a href={`/admin/library/${resource.id}`} className="btn">تعديل الملف</a> : null}
          <PrintButton />
        </div>
      </div>
      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 print:border-0 print:p-0 print:shadow-none">
        <div className="mb-6 hidden border-b-2 border-slate-800 pb-4 text-center print:block">
          <p className="font-bold">ABASS ACADEMY · الأستاذ أسامة عباس</p>
          <h1 className="mt-2 text-xl font-black">{resource.title}</h1>
          <p className="mt-1 text-sm">{resource.grade || 'كل الصفوف'} · اللغة العربية</p>
        </div>
        <MarkdownContent source={content} />
        <div className="mt-8 border-t border-slate-200 pt-3 text-center text-xs text-slate-500 print:block">
          إعداد الأستاذ أسامة عباس · عباس أكاديمي
          <span className="mt-1 block font-bold text-slate-600">© عباس أكاديمي — ممنوع إعادة النشر</span>
        </div>
      </article>
    </main>
  );
}
