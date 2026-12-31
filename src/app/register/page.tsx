import { redirect } from 'next/navigation';
import Link from 'next/link';
import { db, hasEnv } from '@/lib/supabase';
import { Err, Field } from '@/components';
import { isValidPhone, normalizePhone, phoneToEmail } from '@/lib/phone-auth';
import { activatePhoneSignup, serviceClient } from '@/lib/phone-activation';

async function register(fd: FormData) {
  'use server';
  if (!hasEnv()) redirect('/register?error=' + encodeURIComponent('خدمة الحسابات غير متاحة حاليًا. حاول لاحقًا.'));

  const phone = normalizePhone(fd.get('phone'));
  const password = String(fd.get('password') ?? '');

  if (!isValidPhone(phone)) redirect('/register?error=' + encodeURIComponent('اكتب رقم فون مصري صح: ١١ رقم ويبدأ بـ 01.'));
  if (password.length < 6) redirect('/register?error=' + encodeURIComponent('كلمة السر لازم ٦ حروف على الأقل.'));
  if (password.length > 128) redirect('/register?error=' + encodeURIComponent('كلمة السر طويلة أوي — ١٢٨ حرف أقصى.'));

  const client = db();
  const { data, error } = await client.auth.signUp({
    email: phoneToEmail(phone),
    password,
    options: {
      data: { phone, phone_signup: 'true' }
    }
  });

  if (error || !data.user) {
    const raw = String(error?.message ?? '').toLowerCase();
    const code = String((error as any)?.code ?? '');
    const already = raw.includes('already') || raw.includes('registered') || code === 'user_already_exists';
    const message = already
      ? 'الرقم ده متسجل، سجّل دخول.'
      : raw.includes('signup') || raw.includes('disabled')
        ? 'التسجيل مقفول حاليًا في إعدادات المنصة. جرّب تاني بعد شوية أو كلّم الإدارة.'
        : 'تعذر إنشاء الحساب. راجع الرقم وكلمة السر وجرّب تاني.';
    redirect('/register?error=' + encodeURIComponent(message));
  }

  // تفعيل الحساب من السيرفر بمفتاح الخدمة: تسجيل الفون بيدخل على طول، والإيميل القديم زي ما هو.
  const service = serviceClient();
  if (service) {
    try { await activatePhoneSignup(service, data.user); } catch { /* لو فشل التفعيل بنكمّل ونقول الحالة الحقيقية */ }
  }

  // بنشوف حالة التفعيل الحقيقية بعد الإنشاء: لو مفعّل بندخّله على طول، ولو مستني موافقة بنقولها بصراحة.
  const { data: profileRow } = await client.from('profiles').select('is_active').eq('id', data.user.id).maybeSingle();
  const active = Boolean((profileRow as any)?.is_active);
  if (active && data.session) redirect('/dashboard');
  if (!active) {
    try { await client.auth.signOut(); } catch { /* تجاهل */ }
    redirect('/login?message=' + encodeURIComponent('تم إنشاء حسابك. الحساب بانتظار تفعيل الإدارة، وأول ما يتفعّل تقدر تدخل برقم الفون وكلمة السر.'));
  }
  redirect('/login?message=' + encodeURIComponent('تم إنشاء حسابك. سجّل الدخول برقم الفون وكلمة السر.'));
}

export default function Register({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <div dir="rtl" className="mx-auto max-w-md space-y-4">
      <section className="card space-y-4">
        <div className="text-3xl" aria-hidden="true">🎓</div>
        <h1 className="text-2xl font-extrabold">إنشاء حساب طالب</h1>
        <p className="leading-8 text-slate-700">رقم الفون وكلمة السر بس. بعد كده تقدر تدخل بحسابك على طول وتفتح دروسك.</p>
        <Err sp={searchParams} />
        <form action={register} className="space-y-3">
          <Field label="رقم الفون">
            <input
              name="phone"
              type="tel"
              required
              autoComplete="tel"
              inputMode="numeric"
              dir="ltr"
              placeholder="01xxxxxxxxx"
              pattern="01[0-9]{9}"
              minLength={11}
              maxLength={11}
              title="١١ رقم ويبدأ بـ 01"
              className="input"
            />
          </Field>
          <Field label="كلمة السر (٦ حروف على الأقل)">
            <input name="password" type="password" required minLength={6} maxLength={128} autoComplete="new-password" className="input" dir="ltr" />
          </Field>
          <button className="btn-gold w-full">إنشاء الحساب</button>
        </form>
        <p className="text-sm">عندك حساب بالفعل؟ <Link href="/login" className="font-bold underline">سجّل دخول</Link></p>
      </section>
    </div>
  );
}
