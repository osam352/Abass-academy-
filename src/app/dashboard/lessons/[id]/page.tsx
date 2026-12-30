import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { downloadName, withDownload } from '@/lib/download';
import { requireUser } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';
import { LessonContent } from './lesson-content';
import { KidsLessonContent } from './kids-lesson-content';
import { InteractivePractice } from './interactive-practice';
import { MurabMabniSlides } from '@/components/murab-mabni-slides';
import { LessonAudioButton } from './lesson-audio-button';
import { embedUrl } from '@/lib/video-embed';
import { resolveAudioUrl } from '@/lib/lesson-audio';
import { shatterForPlatformLesson } from '@/lib/shatter/packs';

async function complete(fd: FormData) {
  'use server';
  const { user } = await requireUser();
  const id = String(fd.get('id'));
  await db().from('lesson_progress').upsert({ user_id: user.id, lesson_id: id, completed: true }, { onConflict: 'user_id,lesson_id' });
  redirect(`/dashboard/lessons/${id}?done=1`);
}
const STATIC_LESSON_PAGES: Record<string, string> = {
  'أغلى من الذهب': '/lessons/agla-min-althahab.html',
  'الصداقة': '/lessons/alsadaqa.html',
};

export const dynamic = 'force-dynamic';
export default async function Lesson({ params, searchParams }: { params: { id: string }; searchParams: { done?: string } }) {
  const { user, profile } = await requireUser();
  const s = db();
  const { data: l } = await s.from('lessons').select('*').eq('id', params.id).maybeSingle();
  if (!l) notFound();

  const { data: course } = await s.from('courses').select('id,slug,grade').eq('id', l.course_id).maybeSingle();
  if (!course) notFound();
  const staff = isStaffProfile(profile);
  if (!staff && profile.grade !== course.grade) notFound();

  const isFirstPrimary = String(course.grade ?? '').includes('الأول الابتدائي');
  const staticLesson = STATIC_LESSON_PAGES[String(l.title ?? '').trim()] ?? null;
  const { data: p } = await s.from('lesson_progress').select('completed').eq('lesson_id', l.id).eq('user_id', user.id).maybeSingle();
  let video: string | null = l.video_url;
  if (!video && l.video_path) video = (await s.storage.from('lesson-media').createSignedUrl(l.video_path, 3600)).data?.signedUrl ?? null;
  const audio = await resolveAudioUrl(l.audio_url);
  const shatter = shatterForPlatformLesson(l.id);
  const [{ data: quizzes }, { data: resources }] = await Promise.all([
    s.from('quizzes').select('id,title').eq('lesson_id', l.id),
    s.from('resources').select('id,title,description,kind,file_path').eq('lesson_id', l.id).eq('status', 'published').order('created_at', { ascending: true })
  ]);
  const attachments = await Promise.all((resources ?? []).map(async (resource: any) => {
    if (!resource.file_path) return { ...resource, fileUrl: null };
    const { data: signed } = await s.storage.from('resources').createSignedUrl(resource.file_path, 3600);
    return { ...resource, fileUrl: withDownload(signed?.signedUrl, downloadName(resource.title, resource.file_path)) };
  }));
  return (<div dir="rtl" className={`lesson-page space-y-5 ${isFirstPrimary ? 'first-primary-page' : ''}`}>
    <header className="lesson-hero">
      <div className="text-sm font-bold text-amber-700">عباس أكاديمي · رحلة التعلّم</div>
      <h1 className="mt-2 text-3xl font-extrabold text-slate-900">{l.title}</h1>
      {l.description && <p className="mt-3 leading-8 text-slate-700">{l.description}</p>}
      <div className="lesson-hero-art" aria-hidden="true"><span>✦</span><span>📚</span><span>✦</span></div>
    </header>
    <LessonAudioButton title={l.title ?? ''} text={[l.description, l.body, l.rule_text].filter(Boolean).join('. ')} audioUrl={audio} hasVideo={Boolean(video)} />
    {video ? <section id="lesson-video" className="lesson-video"><h2 className="mb-3 text-lg font-extrabold text-slate-800">🎬 شرح الدرس بالفيديو</h2>{embedUrl(video) ? <div className="relative w-full overflow-hidden rounded-2xl bg-black" style={{ aspectRatio: '16 / 9' }}><iframe src={embedUrl(video) as string} title={l.title ?? 'شرح الدرس'} className="absolute inset-0 h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /></div> : <video src={video} controls playsInline preload="metadata" poster="/lesson-cover.jpg" className="w-full rounded-2xl bg-black" />}</section> : <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sky-900">🎥 سيتم إضافة فيديو شرح هذا الدرس قريبًا.</div>}
    {String(l.title ?? '').trim() === 'المعرب والمبني من الأسماء والحروف' && <MurabMabniSlides />}
    {attachments.length > 0 && <section className="rounded-2xl border border-sky-200 bg-sky-50 p-4 space-y-3"><h2 className="text-lg font-extrabold text-sky-950">📎 مرفقات الدرس</h2>{attachments.map((item: any) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3"><div className="min-w-0"><div className="font-bold">{item.title}</div>{item.description && <p className="text-sm text-slate-600">{item.description}</p>}</div>{item.fileUrl ? <a href={item.fileUrl} download className="btn">تنزيل الملف</a> : <span className="text-sm text-amber-700">تعذر تجهيز رابط الملف</span>}</div>)}</section>}
    {isFirstPrimary ? <KidsLessonContent body={l.body ?? ''} title={l.title ?? ''} /> : <LessonContent body={l.body ?? ''} title={l.title ?? ''} />}
    {staticLesson && (
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <details>
          <summary className="cursor-pointer p-3 font-bold text-slate-800">الدرس التفاعلي الكامل (صفحة إضافية اختيارية)</summary>
          <div className="flex justify-end px-3 pb-2">
            <a href={staticLesson} target="_blank" rel="noopener noreferrer" className="btn">فتح في صفحة مستقلة</a>
          </div>
          <iframe title={`${l.title} — الدرس التفاعلي`} src={staticLesson} className="h-[82vh] min-h-[620px] w-full border-0" loading="lazy" />
        </details>
      </section>
    )}
    {l.title === 'نص الاستماع: سيدة المقاومة المصرية – آمنة دهشان' && <InteractivePractice topic={l.title} />}
    {l.rule_text && <section className="lesson-rule"><div className="text-sm font-bold text-amber-800">⭐ تذكّر القاعدة</div><p className="mt-2 text-lg font-bold leading-8 text-slate-900">{l.rule_text}</p></section>}
    {p?.completed || searchParams.done ? <div className="rounded-xl bg-green-50 p-4 font-bold text-green-800">✓ أحسنت! تم تسجيل إكمال الدرس.</div> : <form action={complete}><input type="hidden" name="id" value={l.id} /><button className="btn-gold">أكملت الدرس ✓</button></form>}
    {shatter && <Link href={`/dashboard/shatter/${shatter.id}`} className="sh-lesson-cta">⭐ ذاكر الدرس مع شاطر — مدرّسك الخصوصي</Link>}
    {(quizzes ?? []).map((q: any) => <Link key={q.id} href={`/dashboard/quizzes/${q.id}`} className="btn block text-center">📝 ابدأ الاختبار: {q.title}</Link>)}
  </div>);
}
