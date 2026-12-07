import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import Link from 'next/link';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Err, Field } from '@/components';

async function sendReset(fd: FormData) {
  'use server';
  if (!hasEnv()) redirect('/forgot-password?error=' + encodeURIComponent('لم يتم ربط قاعدة البيانات بعد'));
  const email = String(fd.get('email') ?? '').trim();
  const origin = headers().get('origin') || 'https://abass-academy-iw8q.vercel.app';
  const { error } = await db().auth.resetPasswordForEmail(email, {
    redirectTo: origin + '/auth/callback?next=/update-password',
  });
  if (error) {
    console.error('Password reset request failed:', error.message);
    redirect('/forgot-password?error=' + encodeURIComponent('تعذر إرسال الرابط الآن. حاول مرة أخرى بعد قليل.'));
  }
  redirect('/forgot-password?sent=1');
}

export default function ForgotPassword({ searchParams }: { searchParams: { error?: string; sent?: string } }) {
  return <div className="mx-auto max-w-md"><Setup /><h1 className="mb-4 text-2xl font-extrabold">استعادة كلمة المرور</h1>
    <Err sp={searchParams} />
    {searchParams.sent ? <p className="card text-sm leading-7">إذا كان البريد مسجلًا لدينا، فستصلك رسالة تحتوي على رابط آمن لإعادة تعيين كلمة المرور. افحص صندوق الوارد والرسائل غير المرغوب فيها.</p> :
      <form action={sendReset} className="card space-y-3"><p className="text-sm leading-7">اكتب البريد الإلكتروني المسجل في الأكاديمية، وسنرسل لك رابطًا لإعادة تعيين كلمة المرور.</p>
        <Field label="البريد الإلكتروني"><input name="email" type="email" required autoComplete="email" className="input" dir="ltr" /></Field>
        <button className="btn w-full">إرسال رابط الاستعادة</button></form>}
    <p className="mt-3 text-sm"><Link href="/login" className="font-bold underline">العودة لتسجيل الدخول</Link></p></div>;
}