import Link from 'next/link';
import { db } from '@/lib/supabase';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { Err, fmt } from '@/components';
import { done, str } from '@/lib/admin';
import { GRADES } from '@/lib/ar';

async function createStudent(fd: FormData) {
  'use server';
  await requireAdmin();
  const fullName = str(fd, 'full_name');
  const email = str(fd, 'email').toLowerCase();
  const password = String(fd.get('password') ?? '');
  const grade = str(fd, 'grade');
  const phone = str(fd, 'phone');
  if (!/^\\+?[0-9]{8,15}$/.test(phone)) redirect('/admin/students?error=' + encodeURIComponent('اكتب رقم هاتف صحيحًا للطالب.'));
  if (fullName.length < 2 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || password.length < 10 || password.length > 128 || !GRADES.includes(grade as typeof GRADES[number])) {
    redirect('/admin/students?error=' + encodeURIComponent('راجع الاسم والبريد وكلمة المرور والصف الدراسي'));
  }
  const s = db();
  const { data: { session } } = await s.auth.getSession();
  if (!session?.access_token) redirect('/login?error=' + encodeURIComponent('انتهت جلسة الدخول، سجل الدخول مرة أخرى'));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) redirect('/admin/students?error=' + encodeURIComponent('إعدادات الاتصال غير مكتملة'));
  let response: Response;
  try {
    response = await fetch(url + '/functions/v1/admin-create-student', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + session.access_token },
      body: JSON.stringify({ full_name: fullName, email, password, grade, phone }),
      cache: 'no-store',
    });
  } catch {
    redirect('/admin/students?error=' + encodeURIComponent('تعذر الاتصال بخدمة إنشاء الحسابات'));
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) redirect('/admin/students?error=' + encodeURIComponent(result.error || 'تعذر إنشاء حساب الطالب'));
  revalidatePath('/admin/students');
  redirect('/admin/students?ok=' + encodeURIComponent('تم إنشاء حساب الطالب بنجاح'));
}

async function upd(fd: FormData) {
  'use server';
  const { user } = await requireAdmin();
  const id = str(fd, 'id');
  const role = str(fd, 'role');
  const grade = str(fd, 'grade');
  const phone = str(fd, 'phone');
  if (phone && !/^\\+?[0-9]{8,15}$/.test(phone)) redirect('/admin/students?error=' + encodeURIComponent('رقم الهاتف يجب أن يتكون من 8 إلى 15 رقمًا.'));
  if (!['student', 'teacher', 'admin'].includes(role) || (grade && !GRADES.includes(grade as typeof GRADES[number]))) redirect('/admin/students?error=' + encodeURIComponent('الدور أو الصف الدراسي غير صحيح'));
  if (id === user.id) await done(Promise.resolve({ error: { message: 'لا يمكنك تعديل حسابك' } }), '/admin/students');
  await done(db().from('profiles').update({ role, grade: grade || null, phone: phone || null, is_active: fd.get('active') === 'on' }).eq('id', id), '/admin/students');
}
export const dynamic = 'force-dynamic';
export default async function S({ searchParams }: { searchParams: { error?: string; ok?: string } }) {
  await requireAdmin();
  const { data } = await db().from('profiles').select('*').order('created_at', { ascending: false });
  return (<div className="space-y-3"><h1 className="text-2xl font-extrabold">المستخدمون ({(data ?? []).length})</h1><Err sp={searchParams} />
    <section className="card space-y-3">
      <h2 className="text-lg font-extrabold">إضافة حساب طالب جديد</h2>
      <p className="text-sm text-slate-600">يُنشأ الحساب مباشرة، ويُسند إليه دور طالب فقط. استخدم كلمة مرور مؤقتة قوية وسلّمها للطالب بطريقة خاصة.</p>
      <form action={createStudent} className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">اسم الطالب<input name="full_name" required minLength={2} maxLength={120} className="input" placeholder="الاسم بالكامل" /></label>
        <label className="grid gap-1 text-sm font-semibold">رقم الهاتف<input name="phone" type="tel" required inputMode="tel" maxLength={16} className="input" placeholder="01xxxxxxxxx" dir="ltr" /></label>
        <label className="grid gap-1 text-sm font-semibold">البريد الإلكتروني<input name="email" type="email" required maxLength={254} className="input" placeholder="student@example.com" dir="ltr" /></label>
        <label className="grid gap-1 text-sm font-semibold">كلمة مرور مؤقتة<input name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" className="input" placeholder="10 أحرف على الأقل" /></label>
        <label className="grid gap-1 text-sm font-semibold">الصف الدراسي<select name="grade" required defaultValue="" className="input"><option value="" disabled>اختر الصف</option>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></label>
        <button className="btn sm:col-span-2">إنشاء حساب الطالب</button>
      </form>
    </section>
    {(data ?? []).map((p: any) => <form key={p.id} action={upd} className="card flex flex-wrap items-center gap-3"><input type="hidden" name="id" value={p.id} />
      <span className="min-w-40 font-bold">{p.full_name || '(بدون اسم)'}</span><span className="text-sm">{fmt(p.created_at)}</span><label className="flex items-center gap-2">الهاتف<input name="phone" defaultValue={p.phone ?? ''} type="tel" inputMode="tel" className="input w-36" placeholder="رقم الطالب" dir="ltr" /></label><label className="flex items-center gap-2">الصف<select name="grade" defaultValue={p.grade ?? ''} className="input w-44"><option value="">غير محدد</option>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></label><span className="flex-1" />
      <select name="role" defaultValue={p.role} className="input w-32"><option value="student">طالب</option><option value="teacher">معلم</option><option value="admin">مدير</option></select>
      <label className="flex gap-1"><input type="checkbox" name="active" defaultChecked={p.is_active} /> نشط</label><button className="btn-ghost">حفظ</button><Link href={'/admin/students/' + p.id} className="text-sm font-bold text-blue-700 underline">متابعة الطالب</Link></form>)}</div>);
}
