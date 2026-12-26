import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { Err, Field } from '@/components';
import { done, str, num } from '@/lib/admin';
import { RKIND } from '@/lib/ar';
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

const ATTACHMENT_EXT = new Set(['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xlsx', 'jpg', 'jpeg', 'png', 'webp']);

async function uploadAttachment(fd: FormData) {
  'use server';
  const { user } = await requireStaff();
  const s = db();
  const lessonId = str(fd, 'lesson');
  const back = '/admin/lessons/' + lessonId;
  const title = str(fd, 'title');
  const status = str(fd, 'status') === 'draft' ? 'draft' : 'published';
  const kind = Object.prototype.hasOwnProperty.call(RKIND, str(fd, 'kind')) ? str(fd, 'kind') : 'pdf';
  if (title.length < 2 || title.length > 160) redirect(back + '?error=' + encodeURIComponent('اكتب عنوانًا صحيحًا للمرفق'));
  const f = fd.get('file') as File | null;
  if (!f || f.size === 0) redirect(back + '?error=' + encodeURIComponent('اختر الملف أولًا'));
  if (f.size > 20 * 1024 * 1024) redirect(back + '?error=' + encodeURIComponent('الحد الأقصى 20 ميجا'));
  const ext = (f.name.split('.').pop() ?? '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  if (!ATTACHMENT_EXT.has(ext)) redirect(back + '?error=' + encodeURIComponent('نوع الملف غير مدعوم. ارفع PDF أو Word أو PowerPoint أو صورة'));
  const { data: lesson } = await s.from('lessons').select('id,course_id,unit_id').eq('id', lessonId).maybeSingle();
  if (!lesson) redirect(back + '?error=' + encodeURIComponent('الدرس غير موجود'));
  const { data: course } = await s.from('courses').select('grade').eq('id', lesson.course_id).maybeSingle();
  const path = `${crypto.randomUUID()}.${ext}`;
  const up = await s.storage.from('resources').upload(path, f, { contentType: f.type || undefined });
  if (up.error) redirect(back + '?error=' + encodeURIComponent('فشل رفع الملف: ' + up.error.message));
  await done(s.from('resources').insert({ title, description: str(fd, 'description'), kind, grade: course?.grade ?? null, file_path: path, status, course_id: lesson.course_id, unit_id: lesson.unit_id, lesson_id: lesson.id, uploaded_by: user.id }), back, 'تمت إضافة المرفق للدرس');
}

async function linkAttachment(fd: FormData) {
  'use server';
  await requireStaff();
  const s = db();
  const lessonId = str(fd, 'lesson');
  const resourceId = str(fd, 'resource');
  const back = '/admin/lessons/' + lessonId;
  if (!lessonId || !resourceId) redirect(back + '?error=' + encodeURIComponent('اختر ملفًا من المكتبة أولًا'));
  const [{ data: lesson }, { data: res }] = await Promise.all([
    s.from('lessons').select('id,course_id,unit_id').eq('id', lessonId).maybeSingle(),
    s.from('resources').select('id,title,description,kind,grade,file_path').eq('id', resourceId).maybeSingle()
  ]);
  if (!lesson) redirect(back + '?error=' + encodeURIComponent('الدرس غير موجود'));
  if (!res || !res.file_path) redirect(back + '?error=' + encodeURIComponent('الملف غير موجود أو ليس له نسخة مرفوعة'));
  const { data: already } = await s.from('resources').select('id').eq('lesson_id', lesson.id).eq('file_path', res.file_path).maybeSingle();
  if (already) redirect(back + '?ok=' + encodeURIComponent('هذا الملف مربوط بالدرس بالفعل'));
  await done(s.from('resources').insert({ title: res.title, description: res.description ?? '', kind: res.kind, grade: res.grade ?? null, file_path: res.file_path, status: 'published', course_id: lesson.course_id, unit_id: lesson.unit_id, lesson_id: lesson.id }), back, 'تم ربط الملف بالدرس');
}

async function setAttachmentStatus(fd: FormData) {
  'use server';
  await requireStaff();
  const s = db();
  const id = str(fd, 'id');
  const lessonId = str(fd, 'lesson');
  const status = str(fd, 'status') === 'draft' ? 'draft' : 'published';
  await done(s.from('resources').update({ status }).eq('id', id).eq('lesson_id', lessonId), '/admin/lessons/' + lessonId, status === 'published' ? 'المرفق ظاهر للطلاب الآن' : 'المرفق مخفي عن الطلاب الآن');
}

async function removeAttachment(fd: FormData) {
  'use server';
  await requireStaff();
  const s = db();
  const id = str(fd, 'id');
  const lessonId = str(fd, 'lesson');
  const back = '/admin/lessons/' + lessonId;
  const { data: row } = await s.from('resources').select('id,file_path').eq('id', id).eq('lesson_id', lessonId).maybeSingle();
  if (!row) redirect(back + '?error=' + encodeURIComponent('المرفق غير موجود في هذا الدرس'));
  const { error } = await s.from('resources').delete().eq('id', id).eq('lesson_id', lessonId);
  if (error) redirect(back + '?error=' + encodeURIComponent('تعذر إزالة المرفق: ' + error.message));
  if (row.file_path) {
    const { count } = await s.from('resources').select('id', { count: 'exact', head: true }).eq('file_path', row.file_path);
    if (!count) await s.storage.from('resources').remove([row.file_path]);
  }
  redirect(back + '?ok=' + encodeURIComponent('تمت إزالة المرفق من الدرس'));
}

export default async function EditLesson({ params, searchParams }: { params: { id: string }; searchParams: { error?: string; ok?: string } }) {
  await requireStaff();
  const s = db();
  const { data: lesson } = await s.from('lessons').select('*').eq('id', params.id).maybeSingle();
  if (!lesson) notFound();
  const { data: units } = await s.from('units').select('id,title').eq('course_id', lesson.course_id).order('position');
  const [{ data: attachments }, { data: libraryFiles }] = await Promise.all([
    s.from('resources').select('id,title,file_path,status,kind,created_at').eq('lesson_id', lesson.id).order('created_at', { ascending: true }),
    s.from('resources').select('id,title,file_path,created_at').is('lesson_id', null).not('file_path', 'is', null).order('created_at', { ascending: false }).limit(200)
  ]);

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
      <div className="md:col-span-2 rounded-xl border border-sky-200 bg-sky-50 p-3">
        <h2 className="mb-1 font-extrabold">📎 مرفقات الدرس</h2>
        <p className="mb-3 text-xs leading-6 text-slate-600">الملفات المرفقة تظهر للطالب داخل صفحة الدرس تحت الفيديو مباشرة، ويمكنه فتحها أو تحميلها من هناك.</p>
        {(attachments ?? []).length ? <div className="mb-3 space-y-2">{(attachments ?? []).map((a: any) => (
          <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3">
            <div className="min-w-0">
              <div className="font-bold">{a.title}</div>
              <p className="text-xs text-slate-500">{a.status === 'published' ? 'ظاهر للطلاب' : 'مخفي (مسودة)'}{a.file_path ? ' · ' + String(a.file_path).split('.').pop()?.toUpperCase() : ''}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <form action={setAttachmentStatus}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="lesson" value={lesson.id} /><input type="hidden" name="status" value={a.status === 'published' ? 'draft' : 'published'} /><button className="btn-ghost" type="submit">{a.status === 'published' ? 'إخفاء عن الطلاب' : 'إظهار للطلاب'}</button></form>
              <form action={removeAttachment}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="lesson" value={lesson.id} /><button className="btn-ghost text-red-700" type="submit">إزالة من الدرس</button></form>
            </div>
          </div>
        ))}</div> : <p className="mb-3 rounded-xl bg-white p-3 text-sm text-slate-600">لا توجد مرفقات لهذا الدرس بعد.</p>}
        <form action={uploadAttachment} className="grid gap-2 rounded-xl bg-white p-3 sm:grid-cols-2">
          <input type="hidden" name="lesson" value={lesson.id} />
          <Field label="عنوان المرفق"><input name="title" required className="input" placeholder="مثال: ورقة تحليل النص" /></Field>
          <Field label="النوع"><select name="kind" defaultValue="pdf" className="input">{Object.entries(RKIND).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
          <Field label="الملف (حتى 20 ميجا)"><input name="file" type="file" required accept=".pdf,.doc,.docx,.ppt,.pptx,.xlsx,.jpg,.jpeg,.png,.webp" className="input" /></Field>
          <Field label="ظهوره للطلاب"><select name="status" defaultValue="published" className="input"><option value="published">ظاهر للطلاب</option><option value="draft">مخفي (مسودة)</option></select></Field>
          <button className="btn sm:col-span-2">رفع وإضافة للدرس</button>
        </form>
        {(libraryFiles ?? []).length ? <form action={linkAttachment} className="mt-2 grid gap-2 rounded-xl bg-white p-3 sm:grid-cols-[1fr_auto]">
          <input type="hidden" name="lesson" value={lesson.id} />
          <Field label="أو اربط ملفًا موجودًا في المكتبة"><select name="resource" className="input">{(libraryFiles ?? []).map((f: any) => <option key={f.id} value={f.id}>{f.title}</option>)}</select></Field>
          <button className="btn self-end">ربط بالدرس</button>
        </form> : null}
      </div>
      <div className="md:col-span-2"><Field label="الشرح التفصيلي للدرس"><textarea name="body" rows={18} defaultValue={lesson.body ?? ''} className="input leading-8" placeholder={'🎯 أهداف الدرس\n📖 التمهيد\nأولًا: الشرح المبسط\n💡 أمثلة محلولة\n📝 تدريبات تطبيقية\n⭐ الخلاصة\n🏠 الواجب المنزلي'} /></Field><p className="mt-1 text-xs leading-6 text-slate-500">استخدم عناوين واضحة وأمثلة محلولة وتدريبات؛ ستظهر للطالب في أقسام ملونة ومنظمة.</p></div>
      <div className="md:col-span-2"><Field label="القاعدة أو أهم معلومة"><textarea name="rule" rows={4} defaultValue={lesson.rule_text ?? ''} className="input leading-8" /></Field></div>
      <Field label="ترتيب الدرس"><input name="position" type="number" defaultValue={lesson.position ?? 0} className="input" /></Field>
      <Field label="حالة الدرس"><select name="status" defaultValue={lesson.status ?? 'draft'} className="input"><option value="published">منشور</option><option value="draft">مسودة</option></select></Field>
      <div className="flex flex-wrap gap-3 md:col-span-2"><button className="btn">حفظ التعديلات</button><Link href={'/dashboard/lessons/' + lesson.id} className="btn-ghost">معاينة الدرس</Link></div>
    </form>
  </div>;
}
