import Link from 'next/link';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { Err, Field } from '@/components';
import { done, str } from '@/lib/admin';
import { GRADES, RKIND } from '@/lib/ar';

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ALLOWED_FILES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};

async function upload(fd: FormData) {
  'use server';
  const { user } = await requireStaff();
  const s = db();
  const title = str(fd, 'title');
  const description = str(fd, 'description');
  const kind = str(fd, 'kind');
  const grade = str(fd, 'grade');
  const courseId = str(fd, 'course_id') || null;
  const status = str(fd, 'status') || 'draft';
  if (title.length < 2 || title.length > 160) redirect('/admin/library?error=' + encodeURIComponent('اكتب عنوانًا من حرفين إلى 160 حرفًا.'));
  if (description.length > 1200) redirect('/admin/library?error=' + encodeURIComponent('الوصف طويل جدًا.'));
  if (!Object.prototype.hasOwnProperty.call(RKIND, kind)) redirect('/admin/library?error=' + encodeURIComponent('نوع الملف غير صالح.'));
  if (grade && !GRADES.includes(grade as (typeof GRADES)[number])) redirect('/admin/library?error=' + encodeURIComponent('الصف الدراسي غير صالح.'));
  if (status !== 'draft' && status !== 'published') redirect('/admin/library?error=' + encodeURIComponent('حالة النشر غير صالحة.'));
  if (courseId) {
    const { data: course, error } = await s.from('courses').select('id').eq('id', courseId).maybeSingle();
    if (error || !course) redirect('/admin/library?error=' + encodeURIComponent('لا تملك صلاحية ربط الملف بهذا الكورس.'));
  }
  const f = fd.get('file') as File | null;
  let path: string | null = null;
  if (f && f.size > 0) {
    const ext = ALLOWED_FILES[f.type];
    if (!ext) redirect('/admin/library?error=' + encodeURIComponent('الصيغ المسموح بها: PDF وWord وPowerPoint وExcel وصور PNG/JPG/WEBP.'));
    if (f.size > MAX_FILE_BYTES) redirect('/admin/library?error=' + encodeURIComponent('الحد الأقصى لحجم الملف 20 ميجابايت.'));
    path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const up = await s.storage.from('resources').upload(path, f, { contentType: f.type, upsert: false });
    if (up.error) redirect('/admin/library?error=' + encodeURIComponent('فشل رفع الملف: ' + up.error.message));
  }
  const { error } = await s.from('resources').insert({
    title, description, kind, grade: grade || null, course_id: courseId,
    file_path: path, status, uploaded_by: user.id,
  });
  if (error) {
    if (path) await s.storage.from('resources').remove([path]);
    redirect('/admin/library?error=' + encodeURIComponent('تعذر حفظ بيانات الملف: ' + error.message));
  }
  revalidatePath('/admin/library');
  revalidatePath('/dashboard/library');
  redirect('/admin/library?ok=' + encodeURIComponent('تمت إضافة المورد إلى المكتبة.'));
}

async function setStatus(fd: FormData) {
  'use server';
  await requireStaff();
  const id = str(fd, 'id');
  const status = str(fd, 'status');
  if (!id || !['draft', 'published'].includes(status)) redirect('/admin/library?error=' + encodeURIComponent('طلب غير صالح.'));
  await done(db().from('resources').update({ status }).eq('id', id), '/admin/library', status === 'published' ? 'تم نشر المورد' : 'تم تحويل المورد إلى مسودة');
  revalidatePath('/dashboard/library');
}

async function del(fd: FormData) {
  'use server';
  await requireStaff();
  const s = db();
  const id = str(fd, 'id');
  const { data: resource, error: readError } = await s.from('resources').select('id,file_path').eq('id', id).maybeSingle();
  if (readError || !resource) redirect('/admin/library?error=' + encodeURIComponent('لم يتم العثور على المورد أو لا تملك صلاحية حذفه.'));
  const { error } = await s.from('resources').delete().eq('id', id);
  if (error) redirect('/admin/library?error=' + encodeURIComponent('تعذر حذف المورد: ' + error.message));
  if (resource.file_path) {
    const { error: storageError } = await s.storage.from('resources').remove([resource.file_path]);
    if (storageError) redirect('/admin/library?error=' + encodeURIComponent('حُذفت بيانات المورد لكن تعذر حذف الملف من التخزين.'));
  }
  revalidatePath('/admin/library');
  revalidatePath('/dashboard/library');
  redirect('/admin/library?ok=' + encodeURIComponent('تم حذف المورد.'));
}

export const dynamic = 'force-dynamic';
export default async function L({ searchParams }: { searchParams: { error?: string; ok?: string } }) {
  await requireStaff();
  const s = db();
  const [{ data }, { data: courses }] = await Promise.all([
    s.from('resources').select('id,title,description,kind,grade,course_id,file_path,status,created_at').order('created_at', { ascending: false }),
    s.from('courses').select('id,title,grade').order('title'),
  ]);
  const items = data ?? [];
  const courseNames = new Map((courses ?? []).map((c: any) => [c.id, c.title]));
  return (<div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-extrabold">المكتبة التعليمية</h1><span className="rounded-full bg-slate-100 px-3 py-1 text-sm">إجمالي الموارد: {items.length}</span></div>
    <Err sp={searchParams} />
    <div className="card space-y-2">
      <p>أضف المذكرات والملخصات والامتحانات والخرائط الذهنية واربط كل مورد بالصف أو الكورس المناسب. الملفات خاصة، ولا تظهر للطلاب إلا بعد النشر ووفق صلاحية الوصول للكورس.</p>
      <Link href="/admin/courses" className="btn inline-flex">إدارة الكورسات وفيديوهات الدروس</Link>
    </div>
    {items.length ? <div className="grid gap-3">{items.map((r: any) => <article key={r.id} className="card space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0"><h2 className="font-extrabold">{r.title}</h2><p className="mt-1 text-sm text-navy/70">{RKIND[r.kind] ?? r.kind} · {r.grade || 'كل الصفوف'}{r.course_id ? ` · ${courseNames.get(r.course_id) ?? 'كورس مرتبط'}` : ''}</p>{r.description && <p className="mt-2 text-sm">{r.description}</p>}<p className="mt-1 text-xs text-navy/60">{r.file_path ? 'ملف مرفق' : 'بدون ملف مرفق'} · {r.status === 'published' ? 'منشور' : 'مسودة'}</p></div>
        <span className={r.status === 'published' ? 'rounded-full bg-green-50 px-3 py-1 text-xs text-green-800' : 'rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-800'}>{r.status === 'published' ? 'منشور للطلاب' : 'مسودة'}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <form action={setStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={r.status === 'published' ? 'draft' : 'published'} /><button className="btn-ghost">{r.status === 'published' ? 'إلغاء النشر' : 'نشر للطلاب'}</button></form>
        <form action={del}><input type="hidden" name="id" value={r.id} /><button className="btn-ghost text-red-700" formAction={del}>حذف المورد</button></form>
      </div>
    </article>)}</div> : <div className="card space-y-2 border-dashed"><h2 className="font-extrabold">المكتبة فارغة حاليًا</h2><p className="text-sm text-slate-600">أضف أول مورد تعليمي من النموذج التالي، ثم انشره ليظهر للطلاب.</p></div>}
    <form action={upload} encType="multipart/form-data" className="card grid gap-3 md:grid-cols-2">
      <h2 className="font-extrabold md:col-span-2">إضافة مورد تعليمي جديد</h2>
      <Field label="عنوان المورد"><input name="title" required minLength={2} maxLength={160} className="input" placeholder="مثال: مذكرة النحو – الصف الثالث الإعدادي" /></Field>
      <Field label="نوع المورد"><select name="kind" className="input">{Object.entries(RKIND).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
      <Field label="الصف الدراسي"><select name="grade" className="input"><option value="">كل الصفوف</option>{GRADES.map(g => <option key={g} value={g}>{g}</option>)}</select></Field>
      <Field label="الكورس المرتبط (اختياري)"><select name="course_id" className="input"><option value="">مورد عام</option>{(courses ?? []).map((c: any) => <option key={c.id} value={c.id}>{c.title} – {c.grade}</option>)}</select></Field>
      <div className="md:col-span-2"><Field label="وصف مختصر"><textarea name="description" maxLength={1200} rows={3} className="input" placeholder="محتوى المورد وما الذي سيتعلمه الطالب..." /></Field></div>
      <Field label="حالة المورد"><select name="status" className="input"><option value="draft">حفظ كمسودة</option><option value="published">نشر مباشرة</option></select></Field>
      <Field label="الملف (حتى 20 ميجابايت)"><input name="file" type="file" accept=".pdf,.docx,.pptx,.xlsx,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp" className="input" /></Field>
      <p className="text-xs text-navy/60 md:col-span-2">الصيغ المدعومة: PDF وWord وPowerPoint وExcel وصور PNG وJPG وWEBP. يمكن إضافة المورد كرابط/وصف بدون ملف مرفق.</p>
      <button className="btn md:col-span-2">حفظ المورد في المكتبة</button>
    </form>
  </div>);
}
