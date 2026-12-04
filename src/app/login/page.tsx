import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import Link from 'next/link';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Err, Field } from '@/components';

async function login(fd: FormData) {
  'use server';
  if (!hasEnv()) redirect('/login?error=' + encodeURIComponent('لم يتم ربط قاعدة البيانات بعد'));
  const { error } = await db().auth.signInWithPassword({ email: String(fd.get('email')), password: String(fd.get('password')) });
  if (error) redirect('/login?error=' + encodeURIComponent('البريد أو كلمة المرور غير صحيحة'));
  revalidatePath('/', 'layout');
  redirect('/dashboard');
}
export default function Login({ searchParams }: { searchParams: { error?: string } }) {
  return (<div className="mx-auto max-w-md"><Setup /><h1 className="mb-4 text-2xl font-extrabold">تسجيل الدخول</h1><Err sp={searchParams} />
    <form action={login} className="card space-y-3"><Field label="البريد الإلكتروني"><input name="email" type="email" required className="input" dir="ltr" /></Field>
      <Field label="كلمة المرور"><input name="password" type="password" required className="input" dir="ltr" /></Field><button className="btn w-full">دخول</button></form>
    <p className="mt-3 text-sm">ليس لديك حساب؟ <Link href="/register" className="font-bold underline">إنشاء حساب</Link></p></div>);
}
