import Link from 'next/link';
import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { Err, Field } from '@/components';
import { done, str } from '@/lib/admin';
import { RKIND, GRADES } from '@/lib/ar';

async function upload(fd: FormData) {
  'use server';
  const { user } = await requireStaff();
  const s = db();
  const title = str(fd, 'title');
  const kind = str(fd, 'kind');
  const grade = str(fd, 'grade');
  const status = str(fd, 'status') || 'published';
  if (title.length < 2 || title.length > 160 || !Object.prototype.hasOwnProperty.call(RKIND, kind)) redirect('/admin/library?error=' + encodeURIComponent('أدخل عنوانًا ونوع ملف صحيحين'));
  if (grade && !GRADES.includes(grade as typeof GRADES[number])) redirect('/admin/library?error=' + encodeURIComponent('الصف الدراسي غير صحيح'));
  if (status !== 'draft' && status !== 'published') redirect('/admin/library?error=' + encodeURIComponent('حالة النشر غير صحيحة'));
  const f = fd.get('file') as File | null;
  if (!f || f.size === 0) redirect('/admin/library?error=' + encodeURIComponent('اختر الملف التعليمي أولاً'));
  if (f.size > 20 * 1024 * 1024) redirect('/admin/library?error=' + encodeURIComponent('الحد الأقصى 20 ميجا'));
  const ext = (f.name.split('.').pop() ?? '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const allowed = new Set(['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xlsx', 'jpg', 'jpeg', 'png', 'webp']);
  if (!allowed.has(ext)) redirect('/admin/library?error=' + encodeURIComponent('نوع الملف غير مدعوم. ارفع PDF أو Word أو PowerPoint أو صورة'));
  const path = `${crypto.randomUUID()}.${ext}`;
  const up = await s.storage.from('resources').upload(path, f, { contentType: f.type || undefined });
  if (up.error) redirect('/admin/library?error=' + encodeURIComponent('فشل رفع الملف: ' + up.error.message));
  await done(s.from('resources').insert({ title, description: str(fd, 'description'), kind, grade: grade || null, file_path: path, status, uploaded_by: user.id }), '/admin/library', 'تمت إضافة الملف');
}
async function uploadMany(fd: FormData) {
  'use server';
  const { user } = await requireStaff();
  const s = db();
  const prefix = str(fd, 'titlePrefix').trim().slice(0, 120) || 'ملف تعليمي';
  const kind = str(fd, 'kind');
  const grade = str(fd, 'grade');
  const status = str(fd, 'status') || 'published';
  const description = str(fd, 'description').slice(0, 1000);
  const files = fd.getAll('files').filter((value): value is File => value instanceof File && value.size > 0);
  if (!files.length || files.length > 9) redirect('/admin/library?error=' + encodeURIComponent('اختر من ملف واحد إلى 9 ملفات في المرة الواحدة'));
  if (!Object.prototype.hasOwnProperty.call(RKIND, kind)) redirect('/admin/library?error=' + encodeURIComponent('نوع الملفات غير صحيح'));
  if (grade && !GRADES.includes(grade as typeof GRADES[number])) redirect('/admin/library?error=' + encodeURIComponent('الصف الدراسي غير صحيح'));
  if (status !== 'draft' && status !== 'published') redirect('/admin/library?error=' + encodeURIComponent('حالة النشر غير صحيحة'));
  const allowed = new Set(['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xlsx', 'jpg', 'jpeg', 'png', 'webp']);
  const uploadedPaths: string[] = [];
  const rows: Array<{ title: string; description: string | null; kind: string; grade: string | null; file_path: string; status: string; uploaded_by: string }> = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const ext = (file.name.split('.').pop() ?? '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    if (file.size > 20 * 1024 * 1024 || !allowed.has(ext)) {
      if (uploadedPaths.length) await s.storage.from('resources').remove(uploadedPaths);
      redirect('/admin/library?error=' + encodeURIComponent('كل ملف يجب ألا يتجاوز 20 ميجا وأن يكون PDF أو Word أو PowerPoint أو صورة'));
    }
    const path = `${crypto.randomUUID()}.${ext}`;
    const result = await s.storage.from('resources').upload(path, file, { contentType: file.type || undefined });
    if (result.error) {
      if (uploadedPaths.length) await s.storage.from('resources').remove(uploadedPaths);
      redirect('/admin/library?error=' + encodeURIComponent('توقف الرفع عند الملف ' + (i + 1) + ': ' + result.error.message));
    }
    uploadedPaths.push(path);
    rows.push({
      title: `${prefix} ${i + 1}`,
      description: description || null,
      kind,
      grade: grade || null,
      file_path: path,
      status,
      uploaded_by: user.id
    });
  }
  const { error } = await s.from('resources').insert(rows);
  if (error) {
    await s.storage.from('resources').remove(uploadedPaths);
    redirect('/admin/library?error=' + encodeURIComponent('تم إلغاء العملية لأن تسجيل الملفات في المكتبة فشل: ' + error.message));
  }
  redirect('/admin/library?ok=' + encodeURIComponent('تم رفع وإضافة ' + files.length + ' ملفات إلى المكتبة بنجاح'));
}
async function updateResource(fd: FormData) {
  'use server';
  await requireStaff();
  const s = db();
  const id = str(fd, 'id');
  const title = str(fd, 'title').trim();
  const description = str(fd, 'description').trim();
  const grade = str(fd, 'grade');
  const kind = str(fd, 'kind');
  const status = str(fd, 'status');
  if (!id || title.length < 2) redirect('/admin/library?error=' + encodeURIComponent('أدخل عنوانًا صحيحًا للملف'));
  if (!Object.prototype.hasOwnProperty.call(RKIND, kind)) redirect('/admin/library?error=' + encodeURIComponent('نوع الملف غير صحيح'));
  if (status !== 'draft' && status !== 'published') redirect('/admin/library?error=' + encodeURIComponent('حالة النشر غير صحيحة'));
  if (grade && !GRADES.includes(grade as typeof GRADES[number])) redirect('/admin/library?error=' + encodeURIComponent('الصف المحدد غير صحيح'));
  const { error } = await s.from('resources').update({ title, description: description || null, grade: grade || null, kind, status }).eq('id', id);
  if (error) redirect('/admin/library?error=' + encodeURIComponent('تعذر حفظ التعديلات: ' + error.message));
  redirect('/admin/library?ok=' + encodeURIComponent('تم حفظ تعديلات الملف'));
}
async function assignResourceToLesson(fd: FormData) {
  'use server';
  const { user, profile } = await requireStaff();
  const s = db();
  const id = str(fd, 'id');
  const lessonId = str(fd, 'lesson');
  if (!id) redirect('/admin/library?error=' + encodeURIComponent('رقم الملف غير صحيح'));
  const { data: resource, error: resourceError } = await s.from('resources').select('id,course_id').eq('id', id).maybeSingle();
  if (resourceError || !resource) redirect('/admin/library?error=' + encodeURIComponent('الملف غير موجود'));
  if (profile.role !== 'admin' && resource.course_id) {
    const { data: ownedResourceCourse } = await s.from('courses').select('id').eq('id', resource.course_id).eq('teacher_id', user.id).maybeSingle();
    if (!ownedResourceCourse) redirect('/admin/library?error=' + encodeURIComponent('لا يمكنك تعديل ملف تابع لكورس معلم آخر'));
  }
  if (!lessonId) {
    const { error } = await s.from('resources').update({ course_id: null, unit_id: null, lesson_id: null }).eq('id', id);
    if (error) redirect('/admin/library?error=' + encodeURIComponent('تعذر إلغاء ربط الملف: ' + error.message));
  } else {
    const { data: lesson, error: lessonError } = await s.from('lessons').select('id,course_id,unit_id').eq('id', lessonId).maybeSingle();
    if (lessonError || !lesson) redirect('/admin/library?error=' + encodeURIComponent('الدرس المحدد غير موجود'));
    if (profile.role !== 'admin') {
      const { data: ownedCourse } = await s.from('courses').select('id').eq('id', lesson.course_id).eq('teacher_id', user.id).maybeSingle();
      if (!ownedCourse) redirect('/admin/library?error=' + encodeURIComponent('يمكنك ربط الملفات بدروس كورساتك فقط'));
    }
    const { error } = await s.from('resources').update({ course_id: lesson.course_id, unit_id: lesson.unit_id, lesson_id: lesson.id }).eq('id', id);
    if (error) redirect('/admin/library?error=' + encodeURIComponent('تعذر ربط الملف بالدرس: ' + error.message));
  }
  redirect('/admin/library?ok=' + encodeURIComponent(lessonId ? 'تم ربط الملف بالدرس بنجاح' : 'تم إلغاء ربط الملف وأصبح عامًا'));
}
async function setResourceStatus(fd: FormData) {
  'use server';
  await requireStaff();
  const s = db();
  const id = str(fd, 'id');
  const status = str(fd, 'status');
  if (!id || (status !== 'draft' && status !== 'published')) redirect('/admin/library?error=' + encodeURIComponent('بيانات الاعتماد غير صحيحة'));
  const { data: resource, error: readError } = await s.from('resources').select('id').eq('id', id).maybeSingle();
  if (readError || !resource) redirect('/admin/library?error=' + encodeURIComponent('الملف غير موجود'));
  const { error } = await s.from('resources').update({ status }).eq('id', id);
  if (error) redirect('/admin/library?error=' + encodeURIComponent('تعذر تغيير حالة النشر: ' + error.message));
  redirect('/admin/library?ok=' + encodeURIComponent(status === 'published' ? 'تم اعتماد الملف ونشره للطلاب' : 'تم إرجاع الملف إلى المسودات'));
}
async function del(fd: FormData) {
  'use server';
  await requireStaff();
  const s = db();
  const id = str(fd, 'id');
  const path = str(fd, 'path');
  if (!id) redirect('/admin/library?error=' + encodeURIComponent('تعذر الحذف: رقم الملف غير موجود'));
  const { data: removed, error } = await s.from('resources').delete().eq('id', id).select('id').maybeSingle();
  if (error) redirect('/admin/library?error=' + encodeURIComponent('تعذر حذف سجل الملف: ' + error.message));
  if (!removed) redirect('/admin/library?error=' + encodeURIComponent('لم يتم حذف الملف. تحقق من صلاحية حساب الإدارة ثم أعد المحاولة.'));
  if (path) {
    const { error: storageError } = await s.storage.from('resources').remove([path]);
    if (storageError) redirect('/admin/library?error=' + encodeURIComponent('تم حذف السجل، لكن تعذر حذف نسخة الملف من التخزين: ' + storageError.message));
  }
  redirect('/admin/library?ok=' + encodeURIComponent('تم حذف الملف بنجاح'));
}
export const dynamic = 'force-dynamic';
export default async function L({ searchParams }: { searchParams: { error?: string; ok?: string } }) {
  await requireStaff();
  const s = db();
  const { data, error: listError } = await s.from('resources').select('*').order('created_at', { ascending: false });
  const [{ data: lessonOptions }, { data: courseOptions }] = await Promise.all([
    s.from('lessons').select('id,title,course_id,unit_id').order('position'),
    s.from('courses').select('id,title').order('title')
  ]);
  const courseNames = new Map((courseOptions ?? []).map((course: any) => [course.id, course.title]));
  const items = await Promise.all((data ?? []).map(async (r: any) => {
    if (!r.file_path) return { ...r, fileUrl: null };
    const { data: signed } = await s.storage.from('resources').createSignedUrl(r.file_path, 60 * 60);
    return { ...r, fileUrl: signed?.signedUrl ?? null };
  }));
  return (<div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-extrabold">المكتبة التعليمية</h1><span className="rounded-full bg-slate-100 px-3 py-1 text-sm">عدد الملفات: {items.length}</span></div><Err sp={searchParams} />
    {listError ? <div className="card border border-red-300 text-red-700">تعذر تحميل ملفات المكتبة من قاعدة البيانات: {listError.message}</div> : null}
    <div className="card space-y-2">
      <p>المكتبة مخصصة للملخصات وملفات PDF وأوراق العمل. أمّا فيديوهات الشرح فتُرفع من داخل إدارة الكورس بجوار الدرس المطلوب.</p>
      <Link href="/admin/courses" className="btn inline-flex">إدارة الكورسات ورفع فيديوهات الدروس</Link>
    </div>
    {listError ? null : items.length ? items.map((r: any) => <div key={r.id} className="card flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <div><b>{r.title}</b> · {RKIND[r.kind] ?? 'ملف تعليمي'} · {r.status === 'published' ? 'منشور' : 'مسودة'}</div>
        {r.description ? <p className="text-sm text-slate-600">{r.description}</p> : null}
        <p className="text-xs text-slate-500">الصف: {r.grade || 'كل الصفوف'}</p>
        <p className="text-xs text-slate-500">{r.file_path ? (r.file_path.toLowerCase().endsWith('.pdf') ? 'ملف PDF مرفق' : 'ملف مرفق') : 'لا يوجد ملف مرفق'}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <form action={setResourceStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={r.status === 'published' ? 'draft' : 'published'} /><button className="btn" type="submit">{r.status === 'published' ? 'إرجاع لمسودة' : 'اعتماد ونشر للطلاب'}</button></form>
        {r.file_path?.toLowerCase().endsWith('.md') ? <Link href={`/dashboard/library/${r.id}`} className="btn">معاينة / طباعة</Link> : r.fileUrl ? <a href={r.fileUrl} target="_blank" rel="noopener noreferrer" className="btn">فتح الملف</a> : r.file_path ? <span className="text-sm text-amber-700">تعذر تجهيز رابط الملف</span> : null}
        <details className="w-full rounded-xl border border-sky-200 p-3">
          <summary className="cursor-pointer text-sm font-bold text-sky-900">ربط الملف بدرس</summary>
          <form action={assignResourceToLesson} className="mt-3 grid gap-2">
            <input type="hidden" name="id" value={r.id} />
            <label className="text-sm font-semibold">اختر الدرس الذي سيظهر الملف بداخله</label>
            <select name="lesson" defaultValue={r.lesson_id ?? ''} className="input">
              <option value="">ملف عام — إلغاء ربطه بأي درس</option>
              {(lessonOptions ?? []).map((lesson: any) => <option key={lesson.id} value={lesson.id}>{courseNames.get(lesson.course_id) ?? 'كورس'} — {lesson.title}</option>)}
            </select>
            <button className="btn">حفظ الربط</button>
          </form>
        </details>
        <details className="w-full rounded-xl border border-slate-200 p-3">
          <summary className="cursor-pointer text-sm font-bold text-blue-900">تعديل بيانات الملف والنشر</summary>
          <form action={updateResource} className="mt-3 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={r.id} />
            <Field label="عنوان الملف"><input name="title" required defaultValue={r.title} className="input" /></Field>
            <Field label="النوع"><select name="kind" defaultValue={r.kind} className="input">{Object.entries(RKIND).map(([v,t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
            <Field label="الوصف"><input name="description" defaultValue={r.description ?? ''} className="input" /></Field>
            <Field label="الصف"><select name="grade" defaultValue={r.grade ?? ''} className="input"><option value="">كل الصفوف</option>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></Field>
            <Field label="حالة الملف"><select name="status" defaultValue={r.status} className="input"><option value="draft">مسودة — للمعلم فقط</option><option value="published">منشور — يظهر للطلاب</option></select></Field>
            <button className="btn sm:col-span-2">حفظ التعديلات</button>
          </form>
        </details>
        <form action={del}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="path" value={r.file_path ?? ''} /><button className="btn-ghost text-red-700">حذف</button></form>
      </div>
    </div>) : <div className="card space-y-2 border-dashed"><h2 className="font-extrabold">المكتبة فارغة حاليًا</h2><p className="text-sm text-slate-600">لم تُضَف ملفات تعليمية بعد. استخدم النموذج التالي لإضافة أول ملخص أو ورقة عمل، وسيظهر الملف للطلاب بعد نشره.</p></div>}
    <form action={uploadMany} className="card grid gap-3 md:grid-cols-2">
      <div className="md:col-span-2 space-y-1"><h2 className="text-lg font-extrabold">رفع مجموعة ملفات دفعة واحدة</h2><p className="text-sm text-slate-600">يمكنك اختيار حتى 9 ملفات. اخترها بالترتيب المطلوب؛ سيُنشأ لكل ملف سجل مستقل في المكتبة. الحد الأقصى 20 ميجا لكل ملف.</p></div>
      <Field label="اسم الملفات"><input name="titlePrefix" defaultValue="النموذج الاسترشادي للغة العربية" maxLength={120} required className="input" /></Field>
      <Field label="نوع الملفات"><select name="kind" defaultValue="exam" className="input">{Object.entries(RKIND).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
      <Field label="الصف الدراسي"><select name="grade" defaultValue="الصف الثالث الإعدادي" className="input"><option value="">كل الصفوف</option>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></Field>
      <Field label="حالة النشر"><select name="status" defaultValue="published" className="input"><option value="published">منشور</option><option value="draft">مسودة</option></select></Field>
      <div className="md:col-span-2"><Field label="وصف موحد"><input name="description" defaultValue="نماذج استرشادية في اللغة العربية – الترم الأول" maxLength={1000} className="input" /></Field></div>
      <div className="md:col-span-2"><Field label="اختر الملفات (من 1 إلى 9)"><input name="files" type="file" required multiple accept=".pdf,.doc,.docx,.ppt,.pptx,.xlsx,.jpg,.jpeg,.png,.webp" className="input" /></Field></div>
      <button className="btn md:col-span-2">رفع المجموعة إلى المكتبة</button>
    </form>
    <form action={upload} className="card grid gap-3 md:grid-cols-2"><h2 className="font-extrabold md:col-span-2">إضافة ملف تعليمي جديد</h2>
      <Field label="العنوان"><input name="title" required placeholder="مثال: مراجعة النحو – الصف الثالث الإعدادي" className="input" /></Field><Field label="النوع"><select name="kind" className="input">{Object.entries(RKIND).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
      <Field label="الوصف"><input name="description" placeholder="وصف مختصر للملف" className="input" /></Field><Field label="الصف"><select name="grade" className="input"><option value="">كل الصفوف</option>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></Field><Field label="الحالة"><select name="status" className="input"><option value="published">منشور</option><option value="draft">مسودة</option></select></Field>
      <div className="md:col-span-2"><Field label="الملف (إجباري – حتى 20 ميجا)"><input name="file" type="file" required accept=".pdf,.doc,.docx,.ppt,.pptx,.xlsx,.jpg,.jpeg,.png,.webp" className="input" /></Field></div><button className="btn md:col-span-2">إضافة إلى المكتبة</button></form></div>);
}
