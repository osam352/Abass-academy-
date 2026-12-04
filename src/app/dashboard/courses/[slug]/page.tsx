import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty, Err } from '@/components';

async function enroll(fd: FormData) {
  'use server';
  const slug = String(fd.get('slug'));
  const { error } = await db().rpc('enroll_in_course', { cid: String(fd.get('course')) });
  redirect(`/dashboard/courses/${slug}` + (error ? '?error=' + encodeURIComponent(error.message) : ''));
}
export const dynamic = 'force-dynamic';
export default async function C({ params, searchParams }: { params: { slug: string }; searchParams: { error?: string } }) {
  const { user } = await requireUser();
  const s = db();
  const { data: c } = await s.from('courses').select('*').eq('slug', params.slug).maybeSingle();
  if (!c) notFound();
  const [enr, units, lessons, quizzes, prog] = await Promise.all([
    s.from('course_enrollments').select('course_id').eq('course_id', c.id).eq('user_id', user.id).maybeSingle(),
    s.from('units').select('id,title').eq('course_id', c.id).order('position'),
    s.from('lessons').select('id,unit_id,title,duration_seconds,is_free_preview').eq('course_id', c.id).order('position'),
    s.from('quizzes').select('id,title,time_limit_minutes').eq('course_id', c.id).order('created_at'),
    s.from('lesson_progress').select('lesson_id,completed').eq('user_id', user.id),
  ]);
  const done = new Set((prog.data ?? []).filter((p: any) => p.completed).map((p: any) => p.lesson_id));
  return (<div className="space-y-4"><Err sp={searchParams} /><h1 className="text-3xl font-extrabold">{c.title}</h1><p>{c.description}</p>
    {!enr.data && c.is_free && <form action={enroll}><input type="hidden" name="course" value={c.id} /><input type="hidden" name="slug" value={c.slug} /><button className="btn-gold">سجّل في الكورس</button></form>}
    {!enr.data && !c.is_free && <div className="card">هذا الكورس مدفوع. الدفع الإلكتروني غير مفعّل بعد.</div>}
    {(units.data ?? []).length === 0 && <Empty>لا توجد وحدات منشورة.</Empty>}
    {(units.data ?? []).map((u: any) => (<div key={u.id} className="card"><h3 className="font-extrabold">{u.title}</h3><ul className="mt-2 space-y-1">
      {(lessons.data ?? []).filter((l: any) => l.unit_id === u.id).map((l: any) => <li key={l.id}><Link href={`/dashboard/lessons/${l.id}`} className="underline">{done.has(l.id) ? '✓ ' : ''}{l.title}</Link></li>)}</ul></div>))}
    <h2 className="text-xl font-extrabold">الاختبارات</h2>
    {(quizzes.data ?? []).length ? <ul className="card space-y-1">{quizzes.data!.map((q: any) => <li key={q.id}><Link href={`/dashboard/quizzes/${q.id}`} className="underline">{q.title}</Link>{q.time_limit_minutes ? ` (${q.time_limit_minutes} دقائق)` : ''}</li>)}</ul> : <Empty>لا توجد اختبارات.</Empty>}</div>);
}
