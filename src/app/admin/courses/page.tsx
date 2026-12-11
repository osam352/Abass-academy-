import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { Err, Field } from '@/components';
import { GRADE_GROUPS, ARABIC_BRANCHES } from '@/lib/ar';
import { done, str, num } from '@/lib/admin';

const SUBJECTS = ['اللغة العربية', 'الدراسات الاجتماعية'] as const;
const PRIMARY_GRADES = ['الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي'];

async function create(fd: FormData) {
  'use server';
  const { user } = await requireStaff();
  const grade = str(fd, 'grade');
  const subject = str(fd, 'subject') || 'اللغة العربية';
  const branch = subject === 'اللغة العربية' && ARABIC_BRANCHES.includes(str(fd, 'branch') as any) ? str(fd, 'branch') : null;
  if (subject === 'الدراسات الاجتماعية' && !PRIMARY_GRADES.includes(grade)) {
    await done(Promise.resolve({ error: { message: 'الدراسات الاجتماعية متاحة هنا للصفوف الرابع والخامس والسادس الابتدائي فقط.' } }), '/admin/courses');
  }
  await done(db().from('courses').insert({ slug: str(fd, 'slug'), title: str(fd, 'title'), description: str(fd, 'description'), grade, subject, branch, level: str(fd, 'level') || 'أساسي', is_free: fd.get('paid') !== 'on', price_egp: num(fd, 'price') ?? 0, teacher_id: user.id }), '/admin/courses', 'تم إنشاء الكورس (مسودة)');
}
export const dynamic = 'force-dynamic';
export default async function C({ searchParams }: { searchParams: { error?: string; ok?: string } }) {
  await requireStaff();
  const { data } = await db().from('courses').select('id,title,status,grade,subject,branch').order('created_at', { ascending: false });
  return (<div className="space-y-5">
    <header><p className="text-sm font-bold text-gold-700">إدارة المحتوى التعليمي</p><h1 className="text-2xl font-extrabold">الكورسات حسب الصف الدراسي</h1></header>
    <Err sp={searchParams} />
    <div className="space-y-5">
      {GRADE_GROUPS.map((group) => {
        const items = (data ?? []).filter((course: any) => (group.grades as readonly string[]).some((grade: string) => grade === String(course.grade)));
        return <section key={group.label} className="space-y-2">
          <h2 className="border-b border-gold/40 pb-2 font-extrabold text-navy">{group.label}</h2>
          {group.grades.map((grade) => {
            const gradeCourses = items.filter((course: any) => course.grade === grade);
            return <div key={grade} className="rounded-xl border border-navy/10 p-3">
              <h3 className="mb-2 font-bold text-navy">{grade}</h3>
              {gradeCourses.length ? <ul className="space-y-2">{gradeCourses.map((course: any) => <li key={course.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <Link className="font-bold underline decoration-gold underline-offset-4" href={`/admin/courses/${course.id}`}>{course.title}</Link>
                <span className="text-navy/60">{course.subject || 'اللغة العربية'}{course.subject === 'اللغة العربية' ? ` · ${course.branch || 'غير مصنف'}` : ''} · {course.status === 'published' ? 'منشور' : 'مسودة'}</span>
              </li>)}</ul> : <p className="text-xs text-navy/50">لا توجد كورسات مسجلة لهذا الصف.</p>}
            </div>;
          })}
        </section>;
      })}
    </div>
    <form action={create} className="card grid gap-3 md:grid-cols-2">
      <h2 className="font-extrabold md:col-span-2">إضافة كورس جديد</h2>
      <Field label="عنوان الكورس"><input name="title" required className="input" /></Field>
      <Field label="المعرف في الرابط (حروف إنجليزية وشرطات)"><input name="slug" required pattern="[a-z0-9-]{2,80}" className="input" dir="ltr" /></Field>
      <Field label="المرحلة والصف"><select name="grade" className="input">{GRADE_GROUPS.map((group) => <optgroup key={group.label} label={group.label}>{group.grades.map((grade) => <option key={grade} value={grade}>{grade}</option>)}</optgroup>)}</select></Field>
      <Field label="المادة"><select name="subject" className="input" defaultValue="اللغة العربية">{SUBJECTS.map((subject) => <option key={subject} value={subject}>{subject}</option>)}</select></Field>
      <Field label="فرع اللغة العربية"><select name="branch" className="input" defaultValue=""><option value="">اختر الفرع</option>{ARABIC_BRANCHES.map((branch) => <option key={branch} value={branch}>{branch}</option>)}</select></Field>
      <Field label="المستوى"><input name="level" defaultValue="أساسي" className="input" /></Field>
      <div className="md:col-span-2"><Field label="الوصف"><textarea name="description" className="input" /></Field></div>
      <label className="flex items-center gap-2"><input type="checkbox" name="paid" /> مدفوع</label>
      <Field label="السعر (جنيه)"><input name="price" type="number" min="0" className="input" /></Field>
      <button className="btn md:col-span-2">إنشاء الكورس</button>
    </form>
  </div>);
}
