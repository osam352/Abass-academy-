import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db, hasEnv } from '@/lib/supabase';
import { Err, Field } from '@/components';
import { GRADES } from '@/lib/ar';
import { sendEmail, adminEmail, siteUrl } from '@/lib/email';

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
    const raw = String(error?.message ?? '').toLowerCase();
    const code = String((error as any)?.code ?? '');
    const message = raw.includes('already') || code === 'user_already_exists'
      ? 'البريد ده مسجل بالفعل في الأكاديمية. سجّل الدخول بيه، أو استخدم «نسيت كلمة المرور» لو مش فاكر كلمة السر.'
      : raw.includes('signup') || raw.includes('disabled')
        ? 'التسجيل الذاتي غير مفعّل في إعدادات الحسابات حتى الآن. تواصل مع الإدارة.'
        : 'تعذر إرسال طلب التسجيل. راجع البيانات وحاول مرة أخرى أو تواصل مع الإدارة.';
    redirect('/register?error=' + encodeURIComponent(message));
  }

  // وضع التفعيل: تلقائي (افتراضي) أو بموافقة الإدارة — من إعدادات اللوحة.
  const { data: modeRow } = await client.from('app_settings').select('value').eq('key', 'auto_activate_signups').maybeSingle();
  const autoActivate = String((modeRow as any)?.value ?? 'true') !== 'false';
  const loginLink = siteUrl() + '/login';

  // إشعار الإدارة على البريد: اسم الطالب وبريده وصفه ولينك مباشر لمراجعة الطلبات.
  const pendingLink = siteUrl() + '/admin/students?status=pending';
  await sendEmail({
    to: adminEmail(),
    subject: 'طلب تسجيل جديد — ' + fullName,
    text: 'وصلك طلب حساب جديد على ABASS ACADEMY.\n\n'
      + 'الاسم: ' + fullName + '\n'
      + 'بريد ولي الأمر: ' + email + '\n'
      + 'الصف: ' + grade + '\n'
      + 'هاتف الطالب: ' + phone + '\n\n'
      + 'الحساب مش هيدخل غير بعد تفعيلك. راجع الطلبات من هنا: ' + pendingLink + '\n',
    html: '<div dir="rtl" style="font-family:system-ui,Segoe UI,Tahoma,sans-serif;line-height:1.9">'
      + '<h2 style="color:#0d2856;margin:0 0 12px">طلب تسجيل جديد</h2>'
      + '<p><b>الاسم:</b> ' + fullName + '<br/><b>بريد ولي الأمر:</b> ' + email + '<br/><b>الصف:</b> ' + grade + '<br/><b>هاتف الطالب:</b> ' + phone + '</p>'
      + '<p>الحساب مش هيدخل غير بعد تفعيلك.</p>'
      + '<p><a href="' + pendingLink + '" style="background:#0d2856;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none">مراجعة طلبات التفعيل</a></p></div>',
  });

  // بريد ترحيب لولي الأمر: في الوضع التلقائي الحساب جاهز، وفي وضع الموافقة بنوضّح إنه مستني.
  await sendEmail({
    to: email,
    subject: autoActivate ? 'حساب الطالب جاهز — ABASS ACADEMY' : 'تم استلام طلب التسجيل — ABASS ACADEMY',
    text: autoActivate
      ? 'أهلاً ' + fullName + '،\n\nحساب الطالب في ABASS ACADEMY جاهز خلاص، ويقدر يدخل من هنا: ' + loginLink + '\n\n'
        + 'الدخول ببريد ولي الأمر ده وكلمة المرور اللي اخترتها وقت التسجيل. لو نسيتها، استخدم «نسيت كلمة المرور» في صفحة الدخول.\n'
      : 'أهلاً ' + fullName + '،\n\nوصلنا طلب تسجيل الطالب في ABASS ACADEMY وهو بانتظار تفعيل الإدارة.\n'
        + 'هنبعتلك رسالة تانية أول ما الحساب يتفعّل.\n',
    html: '<div dir="rtl" style="font-family:system-ui,Segoe UI,Tahoma,sans-serif;line-height:1.9">'
      + (autoActivate
        ? '<h2 style="color:#0d2856;margin:0 0 12px">حساب الطالب جاهز</h2><p>أهلاً ' + fullName + '، حساب الطالب في ABASS ACADEMY جاهز خلاص.</p>'
          + '<p><a href="' + loginLink + '" style="background:#0d2856;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none">الدخول إلى الأكاديمية</a></p>'
          + '<p style="color:#475569;font-size:14px">الدخول ببريد ولي الأمر ده وكلمة المرور اللي اخترتها وقت التسجيل. لو نسيتها، استخدم «نسيت كلمة المرور».</p>'
        : '<h2 style="color:#0d2856;margin:0 0 12px">تم استلام طلب التسجيل</h2><p>أهلاً ' + fullName + '، طلب التسجيل وصل وهو بانتظار تفعيل الإدارة.</p><p>هنبعتلك رسالة تانية أول ما الحساب يتفعّل.</p>')
      + '</div>',
  });

  if (data.session) {
    if (autoActivate) redirect('/dashboard');
    await client.auth.signOut();
  }
  redirect('/login?message=' + encodeURIComponent(
    autoActivate
      ? 'تم إنشاء حسابك وتفعيله. سجّل الدخول ببريد ولي الأمر وكلمة المرور اللي اخترتها.'
      : 'تم استلام طلب التسجيل. سيظل الحساب بانتظار مراجعة الإدارة وتفعيله قبل الدخول.'
  ));
}

export default function Register({ searchParams }: { searchParams: { error?: string } }) {
  return <div dir="rtl" className="mx-auto max-w-xl space-y-4">
    <section className="card space-y-4">
      <div className="text-3xl" aria-hidden="true">🎓</div>
      <h1 className="text-2xl font-extrabold">طلب إنشاء حساب طالب</h1>
      <p className="leading-8 text-slate-700">يُستخدم بريد ولي الأمر أو المسؤول عن الطالب لتسجيل الدخول. بعد إرسال الطلب، تراجع إدارة ABASS ACADEMY البيانات وتفعّل الحساب عند الموافقة، ولن يتمكن الطالب من الدخول قبل التفعيل. إذا نسي كلمة المرور، يرسل طلب مساعدة للإدارة، وتحدد له الإدارة كلمة مرور مؤقتة يغيّرها بعد أول دخول.</p>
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
