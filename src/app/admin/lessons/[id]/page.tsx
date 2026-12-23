import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { Err, Field } from '@/components';
import { done, str, num } from '@/lib/admin';
import VideoUploader from '@/app/admin/courses/[id]/video-uploader';
import AudioUploader from './audio-uploader';
import { narrationText } from '@/lib/narration';
import { resolveAudioUrl } from '@/lib/lesson-audio';

async function saveLesson(fd: FormData) {
  'use server';
  await requireStaff();
  const id = str(fd, 'lesson');
  const course = str(fd, 'course');
  await done(db().from('lessons').update({
    unit_id: str(fd, 'unit'),
    title: str(fd, 'title'),
    description: str(fd, 'description'),
    body: str(fd, 'body'),
    rule_text: str(fd, 'rule'),
    video_url: str(fd, 'video') || null,
    position: num(fd, 'position') ?? 0,
    status: str(fd, 'status') || 'draft',
  }).eq('id', id).eq('course_id', course), '/admin/lessons/' + id, 'تم حفظ تعديلات الدرس');
}

export const dynamic = 'force-dynamic';

export default async function EditLesson({ params, searchParams }: { params: { id: string }; searchParams: { error?: string; ok?: string } }) {
  await requireStaff();
  const s = db();
  const { data: lesson } = await s.from('lessons').select('*').eq('id', params.id).maybeSingle();
  if (!lesson) notFound();
  const { data: units } = await s.from('units').select('id,title').eq('course_id', lesson.course_id).order('position');

  return <div dir="rtl" className="mx-auto max-w-4xl space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm font-bold text-amber-700">إدارة المحتوى التعليمي</p><h1 className="mt-1 text-2xl font-extrabold">تعديل الدرس: {lesson.title}</h1></div>
      <Link href={'/admin/courses/' + lesson.course_id} className="btn-ghost">العودة إلى الكورس</Link>
    </div>
    <Err sp={searchParams} />
    <form action={saveLesson} className="card grid gap-4 md:grid-cols-2">
      <input type="hidden" name="lesson" value={lesson.id} />
      <input type="hidden" name="course" value={lesson.course_id} />
      <Field label="عنوان الدرس"><input name="title" required defaultValue={lesson.title} className="input" /></Field>
      <Field label="الوحدة"><select name="unit" required defaultValue={lesson.unit_id ?? ''} className="input">{(units ?? []).map((u: any) => <option key={u.id} value={u.id}>{u.title}</option>)}</select></Field>
      <Field label="وصف قصير"><input name="description" defaultValue={lesson.description ?? ''} className="input" /></Field>
      <Field label="رابط الفيديو (اختياري)"><input name="video" type="url" pattern="https://.*" defaultValue={lesson.video_url ?? ''} className="input" dir="ltr" /></Field>
      <div className="md:col-span-2 rounded-xl border border-sky-200 bg-sky-50 p-3">
        <h2 className="mb-2 font-extrabold">فيديو الدرس</h2>
        <VideoUploader lessonId={lesson.id} hasVideo={Boolean(lesson.video_path || lesson.video_url)} />
        <p className="mt-2 text-xs text-slate-600">يمكن رفع فيديو MP4 أو WebM أو MOV من الهاتف، أو وضع رابط فيديو آمن يبدأ بـ HTTPS ثم حفظ التعديلات.</p>
      </div>
      <div className="md:col-span-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
        <h2 className="mb-1 font-extrabold">🎧 استوديو الصوت</h2>
        <p className="mb-3 text-xs leading-6 text-slate-600">ارفع تسجيل شرح الدرس (MP3/WAV حتى 30 ميجابايت) أو استورد رابط HeyGen، واستمع للمعاينة قبل الحفظ. التسجيل يُحفظ في تخزين الأكاديمية الدائم ويظهر للطالب بمجرد الحفظ.</p>
        <AudioUploader
          lessonId={lesson.id}
          audioUrl={await resolveAudioUrl(lesson.audio_url)}
          narration={narrationText(lesson.title ?? '', [lesson.description, lesson.body, lesson.rule_text])}
        />
      </div>
      <div className="md:col-span-2"><Field label="الشرح التفصيلي للدرس"><textarea name="body" rows={18} defaultValue={lesson.body ?? ''} className="input leading-8" placeholder={'🎯 أهداف الدرس\n📖 التمهيد\nأولًا: الشرح المبسط\n💡 أمثلة محلولة\n📝 تدريبات تطبيقية\n⭐ الخلاصة\n🏠 الواجب المنزلي'} /></Field><p className="mt-1 text-xs leading-6 text-slate-500">استخدم عناوين واضحة وأمثلة محلولة وتدريبات؛ ستظهر للطالب في أقسام ملونة ومنظمة.</p></div>
      <div className="md:col-span-2"><Field label="القاعدة أو أهم معلومة"><textarea name="rule" rows={4} defaultValue={lesson.rule_text ?? ''} className="input leading-8" /></Field></div>
      <Field label="ترتيب الدرس"><input name="position" type="number" defaultValue={lesson.position ?? 0} className="input" /></Field>
      <Field label="حالة الدرس"><select name="status" defaultValue={lesson.status ?? 'draft'} className="input"><option value="published">منشور</option><option value="draft">مسودة</option></select></Field>
      <div className="flex flex-wrap gap-3 md:col-span-2"><button className="btn">حفظ التعديلات</button><Link href={'/dashboard/lessons/' + lesson.id} className="btn-ghost">معاينة الدرس</Link></div>
    </form>
  </div>;
}
