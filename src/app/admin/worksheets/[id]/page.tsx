import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/supabase';
import { loadWorksheet } from '@/lib/worksheets/store';
import WorksheetBuilder from '@/components/worksheet-builder';

export const dynamic = 'force-dynamic';

export default async function WorksheetPage({ params }: { params: { id: string } }) {
  await requireStaff();
  const supabase = db();
  const { worksheet, resource } = await loadWorksheet(supabase, params.id);
  if (!resource) notFound();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/admin/worksheets" className="text-sm font-bold text-blue-700 underline">→ رجوع لكل الأوراق</Link>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/worksheets/${params.id}/file?variant=student`} className="btn-ghost text-sm">تنزيل نسخة الطالب</a>
          <a href={`/api/worksheets/${params.id}/file?variant=key`} className="btn-ghost text-sm">تنزيل نموذج الإجابة</a>
        </div>
      </div>
      {worksheet ? (
        <WorksheetBuilder initial={worksheet} initialResource={{ id: String(resource.id), status: String(resource.status), title: String(resource.title) }} aiEnabled={process.env.WORKSHEET_AI_ENABLED === '1'} />
      ) : (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm font-bold text-amber-900">
          هذا الملف موجود في المكتبة لكن لا يحتوي بيانات ورقة محفوظة من «ورقتي جاهزة» (ممكن يكون ملفًا قديمًا أو مرفوعًا يدويًا).
          افتحه من <Link href="/admin/library" className="underline">المكتبة التعليمية</Link>.
        </div>
      )}
    </div>
  );
}
