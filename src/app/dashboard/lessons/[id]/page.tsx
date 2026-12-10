import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';
import { LessonContent } from './lesson-content';

async function complete(fd: FormData) {
  'use server';
  const { user } = await requireUser();
  const id = String(fd.get('id'));
  await db().from('lesson_progress').upsert({ user_id: user.id, lesson_id: id, completed: true }, { onConflict: 'user_id,lesson_id' });
  redirect(`/dashboard/lessons/${id}?done=1`);
}
export const dynamic = 'force-dynamic';
export default async function Lesson({ params, searchParams }: { params: { id: string }; searchParams: { done?: string } }) {
  const { user, profile } = await requireUser();
  const s = db();
  const { data: l } = await s.from('lessons').select('*').eq('id', params.id).maybeSingle();
  if (!l) notFound();

  // Check course enrollment before loading lesson materials or quiz links.
  const { data: course } = await s.from('courses').select('id,slug,is_free').eq('id', l.course_id).maybeSingle();
  if (!course) notFound();
  const staff = isStaffProfile(profile);
  const { data: enrollment } = await s.from('course_enrollments')
    .select('course_id').eq('course_id', course.id).eq('user_id', user.id).maybeSingle();
  const hasAccess = staff || course.is_free === true || !!enrollment || l.is_free_preview === true;
  if (!hasAccess) redirect(`/dashboard/courses/${course.slug}`);

  const { data: p } = await s.from('lesson_progress').select('completed').eq('lesson_id', l.id).eq('user_id', user.id).maybeSingle();
  let video: string | null = l.video_url;
  if (!video && l.video_path) video = (await s.storage.from('lesson-media').createSignedUrl(l.video_path, 3600)).data?.signedUrl ?? null;
  const { data: quizzes } = await s.from('quizzes').select('id,title').eq('lesson_id', l.id);
  return (<div dir="rtl" className="lesson-page space-y-5">
    <header className="lesson-hero">
      <div className="text-sm font-bold text-amber-700">عباس أكاديمي · رحلة التعلّم</div>
      <h1 className="mt-2 text-3xl font-extrabold text-slate-900">{l.title}</h1>
      {l.description && <p className="mt-3 leading-8 text-slate-700">{l.description}</p>}
      <div className="lesson-hero-art" aria-hidden="true"><span>✦</span><span>📚</span><span>✦</span></div>
    </header>
    {video ? <section className="lesson-video"><h2 className="mb-3 text-lg font-extrabold text-slate-800">🎬 شرح الدرس بالفيديو</h2><video src={video} controls playsInline className="w-full rounded-2xl bg-black" /></section> : <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sky-900">🎥 سيتم إضافة فيديو شرح هذا الدرس قريبًا.</div>}
    <LessonContent body={l.body ?? ''} title={l.title ?? ''} />
    {l.rule_text && <section className="lesson-rule"><div className="text-sm font-bold text-amber-800">⭐ تذكّر القاعدة</div><p className="mt-2 text-lg font-bold leading-8 text-slate-900">{l.rule_text}</p></section>}
    {p?.completed || searchParams.done ? <div className="rounded-xl bg-green-50 p-4 font-bold text-green-800">✓ أحسنت! تم تسجيل إكمال الدرس.</div> : <form action={complete}><input type="hidden" name="id" value={l.id} /><button className="btn-gold">أكملت الدرس ✓</button></form>}
    {(quizzes ?? []).map((q: any) => <Link key={q.id} href={`/dashboard/quizzes/${q.id}`} className="btn block text-center">📝 ابدأ الاختبار: {q.title}</Link>)}
  </div>);
}
