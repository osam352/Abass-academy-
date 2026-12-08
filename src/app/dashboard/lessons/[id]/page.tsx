import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { LessonSectionsDisplay } from '@/components/lesson-content';

async function complete(fd: FormData) {
  'use server';
  const { user } = await requireUser();
  const id = String(fd.get('id'));
  await db().from('lesson_progress').upsert({ user_id: user.id, lesson_id: id, completed: true }, { onConflict: 'user_id,lesson_id' });
  redirect(`/dashboard/lessons/${id}?done=1`);
}
export const dynamic = 'force-dynamic';
export default async function Lesson({ params, searchParams }: { params: { id: string }; searchParams: { done?: string } }) {
  const { user } = await requireUser();
  const s = db();
  const { data: l } = await s.from('lessons').select('*').eq('id', params.id).maybeSingle();
  if (!l) notFound();
  const { data: p } = await s.from('lesson_progress').select('completed').eq('lesson_id', l.id).eq('user_id', user.id).maybeSingle();
  let video: string | null = l.video_url;
  if (!video && l.video_path) video = (await s.storage.from('lesson-media').createSignedUrl(l.video_path, 3600)).data?.signedUrl ?? null;
  const { data: quizzes } = await s.from('quizzes').select('id,title').eq('lesson_id', l.id);
  const hasStructuredSections = Array.isArray(l.content_sections) && l.content_sections.some(
    (section: any) => section && typeof section.title === 'string' && section.title.trim() && typeof section.content === 'string' && section.content.trim()
  );
  return (<div className="space-y-4">
    <div className="space-y-2"><h1 className="text-3xl font-extrabold">{l.title}</h1><p className="text-navy/70">{l.description}</p></div>
    {video ? <video src={video} controls playsInline preload="metadata" className="w-full rounded-2xl bg-black" /> : <div className="card">لا يوجد فيديو لهذا الدرس بعد.</div>}
    {hasStructuredSections
      ? <LessonSectionsDisplay sections={l.content_sections} />
      : <div className="card whitespace-pre-line leading-8">{l.body || 'سيتم إضافة شرح الدرس قريبًا.'}</div>}
    {l.rule_text && <div className="card border-gold bg-gold-50"><b>القاعدة:</b> {l.rule_text}</div>}
    {p?.completed || searchParams.done ? <div className="rounded-xl bg-green-50 p-3 text-green-800">تم إكمال الدرس ✓</div> : <form action={complete}><input type="hidden" name="id" value={l.id} /><button className="btn-gold">أكملت الدرس</button></form>}
    {(quizzes ?? []).map((q: any) => <Link key={q.id} href={`/dashboard/quizzes/${q.id}`} className="btn block text-center">اختبار: {q.title}</Link>)}
  </div>);
}
