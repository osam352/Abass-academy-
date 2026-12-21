import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { hasEnv } from '@/lib/supabase';
import { ipAllowed, isEmailish, noteIpAttempt, normalizeEmail, requestPasswordReset } from '@/lib/password-reset';
import { Setup, Err, Field } from '@/components';

// إرسال البريد ممكن ياخد كام ثانية (Gmail SMTP)، فبنوسّع مهلة الدالة.
export const maxDuration = 60;

function originFromHeaders() {
  const h = headers();
  const host = h.get('x-forwarded-host') ?? h.get('host');
  const protocol = h.get('x-forwarded-proto')?.split(',')[0] ?? 'https';
  return host ? `${protocol}://${host}` : 'https://abass-academy-iw8q.vercel.app';
}

async function submitRequest(fd: FormData) {
  'use server';
  if (!hasEnv()) redirect('/forgot-password?error=' + encodeURIComponent('خدمة الحسابات غير متاحة حاليًا.'));
  const email = normalizeEmail(fd.get('email'));
  if (!isEmailish(email)) {
    redirect('/forgot-password?error=' + encodeURIComponent('اكتب بريد ولي الأمر بصورة صحيحة.'));
  }

  const h = headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip');
  if (!ipAllowed(ip)) {
    redirect('/forgot-password?error=' + encodeURIComponent('وصلتنا محاولات كثيرة من نفس الجهاز في وقت قصير. استنى شوية وجرّب تاني.'));
  }
  noteIpAttempt(ip);

  const result = await requestPasswordReset(email, { origin: originFromHeaders(), ip });

  if (result.outcome === 'rate_limited') {
    redirect('/forgot-password?error=' + encodeURIComponent('طلبت الاستعادة كذا مرة في وقت قصير. استنى دقيقتين وجرّب تاني.'));
  }
  if (result.outcome === 'not_configured') {
    redirect('/forgot-password?error=' + encodeURIComponent('خدمة إرسال البريد غير مهيأة على السيرفر حاليًا. تواصل مع الإدارة.'));
  }

  // البريد مسجل أو غير مسجل: نفس الرد بالظبط.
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
