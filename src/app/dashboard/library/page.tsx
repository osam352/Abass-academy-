import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty } from '@/components';
import { RKIND, normAr } from '@/lib/ar';
import { downloadName, withDownload } from '@/lib/download';

export const dynamic = 'force-dynamic';

export default async function Lib() {
  const { profile } = await requireUser();
  const s = db();
  const { data, error } = await s
    .from('resources')
    .select('*')
    .eq('status', 'published')
    .is('lesson_id', null)
    .order('created_at', { ascending: false });

  const studentGrade = String(profile?.grade ?? '').trim();
  const visibleItems = (data ?? []).filter((r: any) => {
    if (!studentGrade || !r.grade) return true;
    return normAr(String(r.grade)) === normAr(studentGrade);
  });

  const items = await Promise.all(visibleItems.map(async (r: any) => {
    if (!r.file_path) return { ...r, url: null };
    const { data: signed, error: signedError } = await s.storage
      .from('resources')
      .createSignedUrl(r.file_path, 3600);
    return { ...r, url: signedError ? null : withDownload(signed?.signedUrl, downloadName(r.title, r.file_path)) };
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">المكتبة التعليمية</h1>
        {studentGrade ? <span className="rounded-full bg-gold-50 px-3 py-1 text-sm">{studentGrade}</span> : null}
      </div>

      {error ? (
        <div className="card border border-red-300 text-red-700">
          تعذر تحميل المكتبة حاليًا: {error.message}
        </div>
      ) : items.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((r: any) => (
            <article key={r.id} className="card flex min-w-0 flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-gold-50 px-2 py-1 text-xs font-bold">
                    {RKIND[r.kind] ?? 'ملف تعليمي'}
                  </span>
                  <span className="text-xs text-navy/60">{r.grade || 'متاح لكل الصفوف'}</span>
                </div>
                <h2 className="font-extrabold">{r.title}</h2>
                {r.description ? <p className="text-sm leading-6 text-navy/70">{r.description}</p> : null}
              </div>
              {r.file_path?.toLowerCase().endsWith('.md') ? (
                <Link href={`/dashboard/library/${r.id}`} className="btn w-full text-center">
                  عرض الورقة وطباعتها
                </Link>
              ) : r.url ? (
                <a href={r.url} className="btn w-full text-center" download>
                  تنزيل الملف
                </a>
              ) : (
                <span className="rounded-lg bg-amber-50 px-3 py-2 text-center text-sm text-amber-800">
                  تعذر تجهيز رابط الملف حاليًا
                </span>
              )}
            </article>
          ))}
        </div>
      ) : (
        <Empty>
          {studentGrade
            ? 'لا توجد ملفات منشورة لهذا الصف حتى الآن. ستظهر هنا ملفات صفك والملفات المتاحة لكل الصفوف.'
            : 'لا توجد ملفات منشورة في المكتبة حتى الآن.'}
        </Empty>
      )}
    </div>
  );
}
