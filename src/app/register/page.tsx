import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import Link from 'next/link';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Err, Field } from '@/components';
import { GRADES } from '@/lib/ar';

async function register(fd: FormData) {
  'use server';
  if (!hasEnv()) redirect('/register?error=' + encodeURIComponent('لم يتم ربط قاعدة البيانات بعد'));
  const pw = String(fd.get('password'));
  if (pw.length < 8) redirect('/register?error=' + encodeURIComponent('كلمة المرور 8 أحرف على الأقل'));
  const { data, error } = await db().auth.signUp({ email: String(fd.get('email')), password: pw, options: { emailRedirectTo: `${headers().get('origin') ?? ''}/auth/callback`, data: { full_name: String(fd.get('name')), grade: String(fd.get('grade')) } } });
  if (error) redirect('/register?error=' + encodeURIComponent('تعذر إنشاء الحساب: ' + error.message));
  if (!data.session) redirect('/login?error=' + encodeURIComponent('تم إنشاء الحساب. فعّل بريدك الإلكتروني ثم سجل الدخول.'));
  revalidatePath('/', 'layout');
  redirect('/dashboard');
}
export default function Register({ searchParams }: { searchParams: { error?: string } }) {
  return (<div className="mx-auto max-w-md"><Setup /><h1 className="mb-4 text-2xl font-extrabold">إنشاء حساب طالب</h1><Err sp={searchParams} />
    <form action={register} className="card space-y-3"><Field label="الاسم"><input name="name" required minLength={2} className="input" /></Field>
      <Field label="الصف"><select name="grade" className="input">{GRADES.map((g) => <option key={g}>{g}</option>)}</select></Field>
      <Field label="البريد الإلكتروني"><input name="email" type="email" required className="input" dir="ltr" /></Field>
      <Field label="كلمة المرور (8 أحرف على الأقل)"><input name="password" type="password" required minLength={8} className="input" dir="ltr" /></Field><button className="btn w-full">إنشاء الحساب</button></form>
    <p className="mt-3 text-sm">لديك حساب؟ <Link href="/login" className="font-bold underline">دخول</Link></p></div>);
}
