import { redirect } from 'next/navigation';
import Link from 'next/link';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Err, Field } from '@/components';

async function updatePassword(fd: FormData) {
  'use server';
  if (!hasEnv()) redirect('/update-password?error=' + encodeURIComponent('لم يتم ربط قاعدة البيانات بعد'));
  const password = String(fd.get('password') ?? '');
  const confirm = String(fd.get('confirm') ?? '');
  if (password.length < 8) redirect('/update-password?error=' + encodeURIComponent('كلمة المرور يجب ألا تقل عن 8 أحرف'));
  if (password !== confirm) redirect('/update-password?error=' + encodeURIComponent('كلمتا المرور غير متطابقتين'));
  const { error } = await db().auth.updateUser({ password });
  if (error) {
    console.error('Password update failed:', error.message);
    redirect('/update-password?error=' + encodeURIComponent('انتهت صلاحية رابط الاستعادة أو لم يعد صالحًا. اطلب رابطًا جديدًا.'));
  }
  await db().auth.signOut();
  redirect('/login?message=' + encodeURIComponent('تم تغيير كلمة المرور بنجاح. سجّل الدخول بكلمة المرور الجديدة.'));
}

export default function UpdatePassword({ searchParams }: { searchParams: { error?: string } }) {
  return <div className="mx-auto max-w-md"><Setup /><h1 className="mb-4 text-2xl font-extrabold">تعيين كلمة مرور جديدة</h1><Err sp={searchParams} />
    <form action={updatePassword} className="card space-y-3">
      <Field label="كلمة المرور الجديدة"><input name="password" type="password" required minLength={8} autoComplete="new-password" className="input" dir="ltr" /></Field>
      <Field label="تأكيد كلمة المرور"><input name="confirm" type="password" required minLength={8} autoComplete="new-password" className="input" dir="ltr" /></Field>
      <button className="btn w-full">حفظ كلمة المرور الجديدة</button>
    </form>
    <p className="mt-3 text-sm"><Link href="/login" className="font-bold underline">العودة لتسجيل الدخول</Link></p></div>;
}