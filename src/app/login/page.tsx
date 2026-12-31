import Link from 'next/link';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Err, Field } from '@/components';
import { isValidPhone, loginEmailFromInput } from '@/lib/phone-auth';

async function login(fd: FormData) {
  'use server';
  if (!hasEnv()) redirect('/login?error=' + encodeURIComponent('لم يتم ربط قاعدة البيانات بعد'));
  const identifier = String(fd.get('identifier') ?? '').trim();
  const password = String(fd.get('password') ?? '');
  if (!identifier || !password) redirect('/login?error=' + encodeURIComponent('اكتب رقم الفون (أو البريد) وكلمة السر.'));

  const { email, kind, phone } = loginEmailFromInput(identifier);
  if (kind === 'phone' && !isValidPhone(phone)) {
    redirect('/login?error=' + encodeURIComponent('رقم الفون لازم ١١ رقم ويبدأ بـ 01.'));
  }

  const { error } = await db().auth.signInWithPassword({ email, password });
  if (error) {
    console.error('Login failed:', error.code || error.message);
    const message = error.code === 'email_not_confirmed'
      ? 'الحساب محتاج تأكيد قبل الدخول. كلّم الإدارة.'
      : 'الرقم أو البريد أو كلمة السر غلط. راجع البيانات وجرّب تاني.';
    redirect('/login?error=' + encodeURIComponent(message));
  }
  revalidatePath('/', 'layout');
  redirect('/dashboard');
}

export default function Login({ searchParams }: { searchParams: { error?: string; message?: string } }) {
  return (
    <div className="mx-auto max-w-md">
      <Setup />
      <h1 className="mb-4 text-2xl font-extrabold">تسجيل الدخول</h1>
      <Err sp={searchParams} />
      {searchParams.message && <p className="mb-3 rounded-lg bg-green-50 p-3 text-sm text-green-800">{searchParams.message}</p>}
      <form action={login} className="card space-y-3">
        <Field label="رقم الفون أو البريد الإلكتروني">
          <input name="identifier" type="text" required autoComplete="username" className="input" dir="ltr" placeholder="01xxxxxxxxx" />
        </Field>
        <Field label="كلمة السر">
          <input name="password" type="password" required autoComplete="current-password" className="input" dir="ltr" />
        </Field>
        <button className="btn w-full">دخول</button>
      </form>
      <p className="mt-3 text-sm"><Link href="/forgot-password" className="font-bold underline">نسيت كلمة المرور؟</Link></p>
      <p className="mt-3 text-sm">ليس لديك حساب؟ <Link href="/register" className="font-bold underline">إنشاء حساب</Link></p>
    </div>
  );
}
