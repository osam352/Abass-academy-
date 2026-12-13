import { redirect } from 'next/navigation';
import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Err } from '@/components';

async function changePassword(fd: FormData) {
  'use server';
  const { user } = await requireUser({ allowPasswordChange: true });
  const password = String(fd.get('password') ?? '');
  const confirm = String(fd.get('confirm') ?? '');
  if (password.length < 10 || password.length > 128) redirect('/change-password?error=' + encodeURIComponent('كلمة المرور يجب ألا تقل عن 10 أحرف.'));
  if (password !== confirm) redirect('/change-password?error=' + encodeURIComponent('تأكيد كلمة المرور غير مطابق.'));
  const s = db();
  const { error } = await s.auth.updateUser({ password });
  if (error) {
    console.error('Password change failed:', error.message);
    redirect('/change-password?error=' + encodeURIComponent('تعذر تغيير كلمة المرور الآن.'));
  }
  const { error: flagError } = await s.rpc('complete_password_change');
  if (flagError) {
    console.error('Password change flag update failed:', flagError.message);
    redirect('/change-password?error=' + encodeURIComponent('تم تحديث كلمة المرور، لكن تعذر إكمال تفعيل الحساب. أعد المحاولة أو تواصل مع الإدارة.'));
  }
  redirect('/change-password?ok=' + encodeURIComponent('تم تغيير كلمة المرور بنجاح. يمكنك الآن متابعة دروسك.'));
}

export default async function ChangePassword({ searchParams }: { searchParams: { error?: string; ok?: string; required?: string } }) {
  const { profile } = await requireUser({ allowPasswordChange: true });
  const required = Boolean(profile.must_change_password || searchParams.required);
  return <div className="mx-auto max-w-md space-y-4" dir="rtl">
    <h1 className="text-2xl font-extrabold">تغيير كلمة المرور</h1>
    {required && <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm leading-7 text-amber-900">هذه كلمة مرور مؤقتة من إدارة الأكاديمية. يجب تعيين كلمة مرور جديدة قبل متابعة استخدام المنصة.</div>}
    <Err sp={searchParams} />
    <form action={changePassword} className="card space-y-3">
      <p className="text-sm leading-7">اختر كلمة مرور خاصة بك لا تشاركها مع أحد. يجب ألا تقل عن 10 أحرف.</p>
      <label className="grid gap-1 text-sm font-semibold">كلمة المرور الجديدة<input name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" className="input" dir="ltr" /></label>
      <label className="grid gap-1 text-sm font-semibold">تأكيد كلمة المرور<input name="confirm" type="password" required minLength={10} maxLength={128} autoComplete="new-password" className="input" dir="ltr" /></label>
      <button className="btn w-full">حفظ كلمة المرور الجديدة</button>
    </form>
    {!profile.must_change_password && <Link href="/dashboard" className="text-sm font-bold underline">العودة إلى لوحتي</Link>}
  </div>;
}
