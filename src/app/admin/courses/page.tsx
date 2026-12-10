import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { Err, Field } from '@/components';
import { GRADES } from '@/lib/ar';
import { done, str, num } from '@/lib/admin';

const SUBJECTS = ['اللغة العربية', 'الدراسات الاجتماعية'] as const;

async function create(fd: FormData) {
  'use server';
  const { user } = await requireStaff();
  const grade = str(fd, 'grade');
  const subject = str(fd, 'subject') || 'اللغة العربية';
  if (subject === 'الدراسات الاجتماعية' && !['الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي'].includes(grade)) {
    await done(Promise.resolve({ error: { message: 'الدراسات الاجتماعية متاحة هنا للصفوف الرابع والخامس والسادس الابتدائي فقط.' } }), '/admin/courses');
  }
  await done(db().from('courses').insert({ slug: str(fd, 'slug'), title: str(fd, 'title'), description: str(fd, 'description'), grade, subject, level: str(fd, 'level') || 'أساسي', is_free: fd.get('paid') !== 'on', price_egp: num(fd, 'price') ?? 0, teacher_id: user.id }), '/admin/courses', 'تم إنشاء الكورس (مسودة)');
}
export const dynamic = 'force-dynamic';
export default async function C({ searchParams }: { searchParams: { error?: string; ok?: string } }) {
  await requireStaff();
  const { data } = await db().from('courses').select('id,title,status,grade,subject').order('created_at', { ascending: false });
  return (<div className="space-y-4"><h1 className="text-2xl font-extrabold">الكورسات</h1><Err sp={searchParams} />
    <ul className="space-y-2">{(data ?? []).map((c: any) => <li key={c.id} className="card flex justify-between"><Link className="font-bold underline" href={`/admin/courses/${c.id}`}>{c.title}</Link><span>{c.grade} · {c.subject || 'اللغة العربية'} · {c.status === 'published' ? 'منشور' : 'مسودة'}</span></li>)}</ul>
    <form action={create} className="card grid gap-3 md:grid-cols-2"><h2 className="font-extrabold md:col-span-2">كورس جديد</h2>
      <Field label="العنوان"><input name="title" required className="input" /></Field><Field label="المعرف في الرابط (حروف إنجليزية وشرطات)"><input name="slug" required pattern="[a-z0-9-]{2,80}" className="input" dir="ltr" /></Field>
      <Field label="الصف"><select name="grade" className="input">{GRADES.map((g) => <option key={g}>{g}</option>)}</select></Field><Field label="المادة"><select name="subject" className="input" defaultValue="اللغة العربية">{SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}</select></Field><Field label="المستوى"><input name="level" defaultValue="أساسي" className="input" /></Field>
      <div className="md:col-span-2"><Field label="الوصف"><textarea name="description" className="input" /></Field></div>
      <label className="flex items-center gap-2"><input type="checkbox" name="paid" /> مدفوع</label><Field label="السعر (جنيه)"><input name="price" type="number" min="0" className="input" /></Field>
      <button className="btn md:col-span-2">إنشاء</button></form></div>);
}
