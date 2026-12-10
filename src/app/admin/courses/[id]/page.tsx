import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { Err, Field } from '@/components';
import { done, str, num } from '@/lib/admin';
import VideoUploader from './video-uploader';
import { GRADES, ARABIC_BRANCHES } from '@/lib/ar';

const SUBJECTS = ['اللغة العربية', 'الدراسات الاجتماعية'] as const;

const back = (fd: FormData) => `/admin/courses/${str(fd, 'course')}`;
async function saveCourse(fd: FormData) {
  'use server';
  await requireStaff();
  const grade = str(fd, 'grade');
  const subject = str(fd, 'subject') || 'اللغة العربية';
  const branch = subject === 'اللغة العربية' && ARABIC_BRANCHES.includes(str(fd, 'branch') as any) ? str(fd, 'branch') : null;
  if (subject === 'الدراسات الاجتماعية' && !['الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي'].includes(grade)) {
    await done(Promise.resolve({ error: { message: 'الدراسات الاجتماعية متاحة هنا للصفوف الرابع والخامس والسادس الابتدائي فقط.' } }), back(fd));
  }
  await done(db().from('courses').update({ title: str(fd, 'title'), description: str(fd, 'description'), level: str(fd, 'level'), grade, subject, branch, status: str(fd, 'status'), is_free: fd.get('paid') !== 'on', price_egp: num(fd, 'price') ?? 0 }).eq('id', str(fd, 'course')), back(fd));
}
async function addUnit(fd: FormData) { 'use server'; await requireStaff(); await done(db().from('units').insert({ course_id: str(fd, 'course'), title: str(fd, 'title'), position: num(fd, 'position') ?? 0, status: 'published' }), back(fd), 'تمت إضافة الوحدة'); }
async function addLesson(fd: FormData) {
  'use server';
  await requireStaff();
  const courseId = str(fd, 'course');
  const unitId = str(fd, 'unit');
  const s = db();
  const { data: unit } = await s.from('units').select('id').eq('id', unitId).eq('course_id', courseId).maybeSingle();
  if (!unit) await done(Promise.resolve({ error: { message: 'الوحدة المحددة لا تتبع هذا الكورس' } }), back(fd));
  await done(s.from('lessons').insert({ course_id: courseId, unit_id: unitId, title: str(fd, 'title'), description: str(fd, 'description'), body: str(fd, 'body'), rule_text: str(fd, 'rule'), video_url: str(fd, 'video') || null, position: num(fd, 'position') ?? 0, is_free_preview: fd.get('preview') === 'on', status: str(fd, 'status') || 'published' }), back(fd), 'تمت إضافة الدرس');
}
async function addQuiz(fd: FormData) {
  'use server';
  await requireStaff();
  const courseId = str(fd, 'course');
  const lessonId = str(fd, 'lesson') || null;
  const s = db();
  if (lessonId) {
    const { data: lesson } = await s.from('lessons').select('id').eq('id', lessonId).eq('course_id', courseId).maybeSingle();
    if (!lesson) await done(Promise.resolve({ error: { message: 'الدرس المحدد لا يتبع هذا الكورس' } }), back(fd));
  }
  await done(s.from('quizzes').insert({ course_id: courseId, lesson_id: lessonId, title: str(fd, 'title'), time_limit_minutes: num(fd, 'minutes'), max_attempts: num(fd, 'attempts'), review_allowed: fd.get('noreview') !== 'on', status: 'draft' }), back(fd), 'تم إنشاء الاختبار (مسودة)');
}
const TABLES: Record<string, true> = { units: true, lessons: true, quizzes: true };
async function del(fd: FormData) {
  'use server';
  await requireStaff();
  const table = str(fd, 'table');
  if (!TABLES[table]) notFound();
  await done(db().from(table).delete().eq('id', str(fd, 'id')), back(fd), 'تم الحذف');
}
async function toggle(fd: FormData) {
  'use server';
  await requireStaff();
  const table = str(fd, 'table');
  const status = str(fd, 'to');
  if (!TABLES[table] || !['draft', 'published'].includes(status)) notFound();
  await done(db().from(table).update({ status }).eq('id', str(fd, 'id')), back(fd), 'تم التحديث');
}

export const dynamic = 'force-dynamic';
export default async function Manage({ params, searchParams }: { params: { id: string }; searchParams: { error?: string; ok?: string } }) {
  await requireStaff();
  const s = db();
  const { data: c } = await s.from('courses').select('*').eq('id', params.id).maybeSingle();
  if (!c) notFound();
  const [units, lessons, quizzes] = await Promise.all([s.from('units').select('*').eq('course_id', c.id).order('position'), s.from('lessons').select('*').eq('course_id', c.id).order('position'), s.from('quizzes').select('*').eq('course_id', c.id).order('created_at')]);
  const hid = <input type="hidden" name="course" value={c.id} />;
  const rowAct = (table: string, r: any) => (<span className="flex gap-2">
    <form action={toggle}>{hid}<input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={r.id} /><input type="hidden" name="to" value={r.status === 'published' ? 'draft' : 'published'} /><button className="btn-ghost">{r.status === 'published' ? 'إلغاء النشر' : 'نشر'}</button></form>
    <form action={del}>{hid}<input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={r.id} /><button className="btn-ghost text-red-700">حذف</button></form></span>);
  return (<div className="space-y-6"><h1 className="text-2xl font-extrabold">{c.title}</h1><Err sp={searchParams} />
    <form action={saveCourse} className="card grid gap-3 md:grid-cols-2">{hid}<Field label="العنوان"><input name="title" defaultValue={c.title} className="input" /></Field><Field label="المستوى"><input name="level" defaultValue={c.level} className="input" /></Field><Field label="الصف"><select name="grade" defaultValue={c.grade} className="input">{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></Field><Field label="المادة"><select name="subject" defaultValue={c.subject || 'اللغة العربية'} className="input">{SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}</select></Field><Field label="فرع اللغة العربية"><select name="branch" defaultValue={c.branch || ''} className="input"><option value="">غير مصنف</option>{ARABIC_BRANCHES.map((branch) => <option key={branch} value={branch}>{branch}</option>)}</select></Field>
      <div className="md:col-span-2"><Field label="الوصف"><textarea name="description" defaultValue={c.description} className="input" /></Field></div>
      <Field label="الحالة"><select name="status" defaultValue={c.status} className="input"><option value="draft">مسودة</option><option value="published">منشور</option></select></Field>
      <div className="flex items-end gap-3"><label className="flex gap-2"><input type="checkbox" name="paid" defaultChecked={!c.is_free} /> مدفوع</label><input name="price" type="number" min="0" defaultValue={c.price_egp} className="input w-28" /></div><button className="btn md:col-span-2">حفظ</button></form>

    <h2 className="text-xl font-extrabold">الوحدات</h2>
    <ul className="space-y-2">{(units.data ?? []).map((u: any) => <li key={u.id} className="card flex items-center justify-between"><span>{u.position}. {u.title} ({u.status === 'published' ? 'منشورة' : 'مسودة'})</span>{rowAct('units', u)}</li>)}</ul>
    <form action={addUnit} className="card flex gap-2">{hid}<input name="title" required placeholder="عنوان وحدة جديدة" className="input" /><input name="position" type="number" placeholder="الترتيب" className="input w-24" /><button className="btn">إضافة</button></form>

    <h2 className="text-xl font-extrabold">الدروس</h2>
    <ul className="space-y-2">{(lessons.data ?? []).map((l: any) => <li key={l.id} className="card flex flex-wrap items-center justify-between gap-3"><div className="space-y-2"><Link href={`/dashboard/lessons/${l.id}`} className="font-bold underline">{l.title} ({l.status === 'published' ? 'منشور' : 'مسودة'})</Link><div className="flex flex-wrap items-center gap-3"><Link href={`/admin/lessons/${l.id}`} className="text-sm font-bold text-sky-700 underline">تعديل الدرس</Link><VideoUploader lessonId={l.id} hasVideo={Boolean(l.video_path || l.video_url)} /></div></div>{rowAct('lessons', l)}</li>)}</ul>
    {(units.data ?? []).length > 0 ? <form action={addLesson} className="card grid gap-3 md:grid-cols-2">{hid}<h3 className="font-extrabold md:col-span-2">درس جديد</h3>
      <Field label="الوحدة"><select name="unit" className="input">{units.data!.map((u: any) => <option key={u.id} value={u.id}>{u.title}</option>)}</select></Field><Field label="العنوان"><input name="title" required className="input" /></Field>
      <Field label="وصف قصير"><input name="description" className="input" /></Field><Field label="رابط الفيديو (https)"><input name="video" type="url" pattern="https://.*" className="input" dir="ltr" /></Field>
      <div className="md:col-span-2"><Field label="الشرح التفصيلي للدرس"><textarea name="body" rows={12} className="input leading-8" placeholder={"اكتب الدرس بهذا الترتيب:\n🎯 أهداف الدرس\n📖 التمهيد\nأولًا: الشرح المبسط\n💡 مثال: ...\n🔎 أمثلة محلولة\n📝 تدريبات تطبيقية\n⭐ الخلاصة\n🏠 الواجب المنزلي"} /></Field><p className="mt-1 text-xs leading-6 text-navy/60">يمكنك تقسيم الشرح إلى عناوين، وأمثلة، وتدريبات. ستظهر للطالب في أقسام ملونة ومنظمة.</p></div><div className="md:col-span-2"><Field label="القاعدة أو أهم معلومة"><textarea name="rule" rows={3} className="input" placeholder="اكتب القاعدة المختصرة التي تريد إبرازها للطالب..." /></Field></div>
      <Field label="الترتيب"><input name="position" type="number" className="input" /></Field><Field label="الحالة"><select name="status" className="input"><option value="published">منشور</option><option value="draft">مسودة</option></select></Field>
      <label className="flex gap-2"><input type="checkbox" name="preview" /> معاينة مجانية</label><button className="btn md:col-span-2">إضافة الدرس</button></form> : <div className="card">أضف وحدة أولًا.</div>}

    <h2 className="text-xl font-extrabold">الاختبارات</h2>
    <ul className="space-y-2">{(quizzes.data ?? []).map((q: any) => <li key={q.id} className="card flex items-center justify-between"><Link href={`/admin/quizzes/${q.id}`} className="underline">{q.title} ({q.status === 'published' ? 'منشور' : 'مسودة'})</Link>{rowAct('quizzes', q)}</li>)}</ul>
    <form action={addQuiz} className="card grid gap-3 md:grid-cols-2">{hid}<h3 className="font-extrabold md:col-span-2">اختبار جديد</h3><Field label="العنوان"><input name="title" required className="input" /></Field>
      <Field label="مرتبط بدرس (اختياري)"><select name="lesson" className="input"><option value="">—</option>{(lessons.data ?? []).map((l: any) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></Field>
      <Field label="المدة بالدقائق (اختياري)"><input name="minutes" type="number" min="1" className="input" /></Field><Field label="أقصى عدد محاولات (اختياري)"><input name="attempts" type="number" min="1" className="input" /></Field>
      <label className="flex gap-2"><input type="checkbox" name="noreview" /> إخفاء مراجعة الإجابات</label><button className="btn md:col-span-2">إنشاء</button></form></div>);
}
