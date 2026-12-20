import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Err, Field } from '@/components';

async function submitRequest(fd: FormData) {
  'use server';
  if (!hasEnv()) redirect('/forgot-password?error=' + encodeURIComponent('خدمة الحسابات غير متاحة حاليًا.'));
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    redirect('/forgot-password?error=' + encodeURIComponent('اكتب بريد ولي الأمر بصورة صحيحة.'));
  }

  const h = headers();
  const host = h.get('x-forwarded-host') ?? h.get('host');
  const protocol = h.get('x-forwarded-proto')?.split(',')[0] ?? 'https';
  const origin = host ? `${protocol}://${host}` : 'https://abass-academy-iw8q.vercel.app';
  const client = db();

  // ١) رابط استعادة من Supabase Auth: صالح لمدة محدودة ولمرة واحدة فقط.
  const { error: mailError } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/update-password`,
  });
  if (mailError) console.error('Password recovery email failed:', mailError.message);

  // ٢) نسجّل الطلب للإدارة كخطة بديلة لو البريد ما وصلش للطالب.
  const { error: logError } = await client.from('password_reset_requests').insert({ email, status: 'pending' });
  if (logError) console.error('Password reset request log failed:', logError.message);

  redirect('/forgot-password?sent=1');
}

export default function ForgotPassword({ searchParams }: { searchParams: { error?: string; sent?: string } }) {
  return <div className="mx-auto max-w-md" dir="rtl"><Setup /><h1 className="mb-4 text-2xl font-extrabold">استعادة كلمة المرور</h1><Err sp={searchParams} />
    {searchParams.sent ? <div className="card text-sm leading-8">
        <b className="text-navy">راجع بريد ولي الأمر.</b>
        <p>لو البريد مسجل عندنا، هيوصلك خلال دقائق رابط لتعيين كلمة مرور جديدة. الرابط صالح لمدة ساعة واحدة ولمرة واحدة فقط.</p>
        <p className="mt-2 text-slate-600">لو مش لاقيه، بص في مجلد الرسائل غير المرغوبة (Spam). ولو ما وصلش خالص، طلبك مسجل عند الإدارة وهتتواصل معاك.</p>
      </div> :
      <form action={submitRequest} className="card space-y-3">
        <p className="text-sm leading-7">اكتب بريد ولي الأمر المسجل به حساب الطالب. هنبعت عليه رابط لتعيين كلمة مرور جديدة.</p>
        <Field label="بريد ولي الأمر / المسؤول"><input name="email" type="email" required maxLength={254} autoComplete="email" className="input" dir="ltr" /></Field>
        <button className="btn w-full">إرسال رابط الاستعادة</button>
      </form>}
    <p className="mt-3 text-sm"><Link href="/login" className="font-bold underline">العودة لتسجيل الدخول</Link></p></div>;
}
