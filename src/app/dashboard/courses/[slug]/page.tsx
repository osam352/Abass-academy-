import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';
import { Empty, Err } from '@/components';

async function enroll(fd: FormData) {
  'use server';
  const slug = String(fd.get('slug'));
  const { error } = await db().rpc('enroll_in_course', { cid: String(fd.get('course')) });
  redirect(`/dashboard/courses/${slug}` + (error ? '?error=' + encodeURIComponent(error.message) : ''));
}
export const dynamic = 'force-dynamic';
export default async function C({ params, searchParams }: { params: { slug: string }; searchParams: { error?: string } }) {
  const { user, profile } = await requireUser();
  const s = db();
  const { data: c } = await s.from('courses').select('*').eq('slug', params.slug).maybeSingle();
  if (!c) notFound();

  const staff = isStaffProfile(profile);
  const { data: enrollment } = await s.from('course_enrollments')
    .select('course_id').eq('course_id', c.id).eq('user_id', user.id).maybeSingle();
  const hasAccess = staff || c.is_free === true || !!enrollment;

  // Do not request lesson or quiz records until course access is established.
  if (!hasAccess) {
    return <div dir="rtl" className="mx-auto max-w-2xl space-y-5">
      <Err sp={searchParams} />
      <section className="card space-y-3 border-amber-200 bg-amber-50">
        <div className="text-4xl" aria-hidden="true">🔒</div>
        <h1 className="text-2xl font-extrabold text-slate-900">{c.title}</h1>
        <p className="leading-8 text-slate-700">هذا الكورس مدفوع، ومحتوى الدروس والاختبارات مقفول حتى يتم تفعيل اشتراكك من إدارة عباس أكاديمي.</p>
        <div className="text-lg font-black text-amber-900">{Number(c.price_egp || 0).toLocaleString('ar-EG')} جنيه</div>
        <p className="text-sm leading-7 text-slate-600">الدفع الإلكتروني غير مفعّل حاليًا. لا ترسل أي مبلغ قبل التواصل مع الإدارة واستلام تعليمات معتمدة.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/contact" className="btn-gold">تواصل مع الإدارة</Link>
          <Link href="/courses" className="btn">العودة للكورسات</Link>
        </div>
      </section>
    </div>;
  }

  const [units, lessons, quizzes, prog] = await Promise.all([
    s.from('units').select('id,title').eq('course_id', c.id).order('position'),
    s.from('lessons').select('id,unit_id,title,duration_seconds,is_free_preview').eq('course_id', c.id).order('position'),
    s.from('quizzes').select('id,title,time_limit_minutes').eq('course_id', c.id).order('created_at'),
    s.from('lesson_progress').select('lesson_id,completed').eq('user_id', user.id),
  ]);
  const done = new Set((prog.data ?? []).filter((p: any) => p.completed).map((p: any) => p.lesson_id));
  return (<div dir="rtl" className="space-y-4"><Err sp={searchParams} /><h1 className="text-3xl font-extrabold">{c.title}</h1><p>{c.description}</p>
    {!enrollment && c.is_free && !staff && <form action={enroll}><input type="hidden" name="course" value={c.id} /><input type="hidden" name="slug" value={c.slug} /><button className="btn-gold">سجّل في الكورس المجاني</button></form>}
    {(units.data ?? []).length === 0 && <Empty>لا توجد وحدات منشورة.</Empty>}
    {(units.data ?? []).map((u: any) => (<div key={u.id} className="card"><h3 className="font-extrabold">{u.title}</h3><ul className="mt-2 space-y-1">
      {(lessons.data ?? []).filter((l: any) => l.unit_id === u.id).map((l: any) => <li key={l.id}><Link href={`/dashboard/lessons/${l.id}`} className="underline">{done.has(l.id) ? '✓ ' : ''}{l.title}</Link></li>)}</ul></div>))}
    <h2 className="text-xl font-extrabold">الاختبارات</h2>
    {(quizzes.data ?? []).length ? <ul className="card space-y-1">{quizzes.data!.map((q: any) => <li key={q.id}><Link href={`/dashboard/quizzes/${q.id}`} className="underline">{q.title}</Link>{q.time_limit_minutes ? ` (${q.time_limit_minutes} دقائق)` : ''}</li>)}</ul> : <Empty>لا توجد اختبارات.</Empty>}</div>);
}
