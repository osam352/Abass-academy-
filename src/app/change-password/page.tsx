import { redirect } from 'next/navigation';
import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Err } from '@/components';

async function changePassword(fd: FormData) {
  'use server';
  await requireUser();
  const password = String(fd.get('password') ?? '');
  const confirm = String(fd.get('confirm') ?? '');
  if (password.length < 10 || password.length > 128) redirect('/change-password?error=' + encodeURIComponent('كلمة المرور يجب ألا تقل عن 10 أحرف.'));
  if (password !== confirm) redirect('/change-password?error=' + encodeURIComponent('تأكيد كلمة المرور غير مطابق.'));
  const { error } = await db().auth.updateUser({ password });
  if (error) {
    console.error('Password change failed:', error.message);
    redirect('/change-password?error=' + encodeURIComponent('تعذر تغيير كلمة المرور الآن.'));
  }
  redirect('/change-password?ok=' + encodeURIComponent('تم تغيير كلمة المرور بنجاح.'));
}

export default async function ChangePassword({ searchParams }: { searchParams: { error?: string; ok?: string } }) {
  await requireUser();
  return <div className="mx-auto max-w-md space-y-4" dir="rtl">
    <h1 className="text-2xl font-extrabold">تغيير كلمة المرور</h1>
    <Err sp={searchParams} />
    <form action={changePassword} className="card space-y-3">
      <p className="text-sm leading-7">إذا استلمت كلمة مرور مؤقتة من إدارة الأكاديمية، غيّرها هنا إلى كلمة مرور خاصة بك لا تشاركها مع أحد.</p>
      <label className="grid gap-1 text-sm font-semibold">كلمة المرور الجديدة<input name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" className="input" dir="ltr" /></label>
      <label className="grid gap-1 text-sm font-semibold">تأكيد كلمة المرور<input name="confirm" type="password" required minLength={10} maxLength={128} autoComplete="new-password" className="input" dir="ltr" /></label>
      <button className="btn w-full">حفظ كلمة المرور الجديدة</button>
    </form>
    <Link href="/dashboard" className="text-sm font-bold underline">العودة إلى لوحتي</Link>
  </div>;
}