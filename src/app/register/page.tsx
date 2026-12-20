import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db, hasEnv } from '@/lib/supabase';
import { Err, Field } from '@/components';
import { GRADES } from '@/lib/ar';

async function register(fd: FormData) {
  'use server';
  if (!hasEnv()) redirect('/register?error=' + encodeURIComponent('خدمة الحسابات غير متاحة حاليًا. حاول لاحقًا.'));
  const fullName = String(fd.get('full_name') ?? '').trim();
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  const password = String(fd.get('password') ?? '');
  const grade = String(fd.get('grade') ?? '');
  const phone = String(fd.get('phone') ?? '').replace(/[\s-]/g, '');
  const guardianConsent = fd.get('guardian_consent') === 'on';

  if (fullName.length < 2 || fullName.length > 120) redirect('/register?error=' + encodeURIComponent('اكتب اسم الطالب بصورة صحيحة.'));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) redirect('/register?error=' + encodeURIComponent('اكتب بريد ولي الأمر بصورة صحيحة.'));
  if (!/^[0-9+]{8,15}$/.test(phone)) redirect('/register?error=' + encodeURIComponent('اكتب رقم هاتف الطالب بالأرقام فقط (من 8 إلى 15 رقمًا).'));
  if (password.length < 10 || password.length > 128) redirect('/register?error=' + encodeURIComponent('كلمة المرور يجب ألا تقل عن 10 أحرف.'));
  if (!GRADES.includes(grade as (typeof GRADES)[number])) redirect('/register?error=' + encodeURIComponent('اختر الصف الدراسي.'));
  if (!guardianConsent) redirect('/register?error=' + encodeURIComponent('يلزم موافقة ولي الأمر قبل إرسال طلب التسجيل.'));

  const h = headers();
  const host = h.get('x-forwarded-host') ?? h.get('host');
  const protocol = h.get('x-forwarded-proto')?.split(',')[0] ?? 'https';
  const origin = host ? `${protocol}://${host}` : 'https://abass-academy-iw8q.vercel.app';
  const client = db();
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, grade, phone },
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });

  if (error || !data.user) {
    const message = error?.message?.toLowerCase().includes('signup')
      ? 'التسجيل الذاتي غير مفعّل في إعدادات الحسابات حتى الآن. تواصل مع الإدارة.'
      : 'تعذر إرسال طلب التسجيل. راجع البريد وحاول مرة أخرى أو تواصل مع الإدارة.';
    redirect('/register?error=' + encodeURIComponent(message));
  }

  // Never leave a newly registered student signed in: the database keeps the
  // profile inactive until an administrator reviews the request.
  if (data.session) await client.auth.signOut();
  redirect('/login?message=' + encodeURIComponent(
    'تم استلام طلب التسجيل. إذا وصل رابط تأكيد إلى بريد ولي الأمر، يرجى تأكيده. سيظل الحساب بانتظار مراجعة الإدارة وتفعيله قبل الدخول.'
  ));
}

export default function Register({ searchParams }: { searchParams: { error?: string } }) {
  return <div dir="rtl" className="mx-auto max-w-xl space-y-4">
    <section className="card space-y-4">
      <div className="text-3xl" aria-hidden="true">🎓</div>
      <h1 className="text-2xl font-extrabold">طلب إنشاء حساب طالب</h1>
      <p className="leading-8 text-slate-700">يُستخدم بريد ولي الأمر أو المسؤول عن الطالب. بعد إرسال الطلب، يلزم تأكيد البريد عند طلب ذلك، ثم تراجع الإدارة الحساب وتفعّله قبل إتاحة الدخول.</p>
      <Err sp={searchParams} />
      <form action={register} className="space-y-3">
        <Field label="اسم الطالب"><input name="full_name" required minLength={2} maxLength={120} autoComplete="name" className="input" /></Field>
        <Field label="بريد ولي الأمر / المسؤول (سيُستخدم لتسجيل الدخول)"><input name="email" type="email" required autoComplete="email" dir="ltr" className="input" /></Field>
        <Field label="الصف الدراسي"><select name="grade" required defaultValue="" className="input"><option value="" disabled>اختر الصف</option>{GRADES.map(grade => <option key={grade} value={grade}>{grade}</option>)}</select></Field>
        <Field label="رقم هاتف الطالب / ولي الأمر"><input name="phone" type="tel" required minLength={8} maxLength={15} autoComplete="tel" inputMode="tel" dir="ltr" className="input" placeholder="01xxxxxxxxx" /></Field>
        <Field label="كلمة المرور (10 أحرف على الأقل)"><input name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" className="input" dir="ltr" /></Field>
        <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-7">
          <input type="checkbox" name="guardian_consent" required className="mt-2" />
          <span>أؤكد أن ولي الأمر أو المسؤول عن الطالب على علم بطلب التسجيل ويوافق عليه، وأن البريد الإلكتروني المُدخل تابع له.</span>
        </label>
        <button className="btn-gold w-full">إرسال طلب التسجيل</button>
      </form>
    </section>
  </div>;
}
