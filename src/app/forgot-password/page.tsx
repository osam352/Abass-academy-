import { redirect } from 'next/navigation';
import Link from 'next/link';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Err, Field } from '@/components';

async function submitRequest(fd: FormData) {
  'use server';
  if (!hasEnv()) redirect('/forgot-password?error=' + encodeURIComponent('خدمة الحسابات غير متاحة حاليًا.'));
  const full_name = String(fd.get('full_name') ?? '').trim().replace(/\\s+/g, ' ');
  const phone = String(fd.get('phone') ?? '').replace(/[\\s-]/g, '');
  if (full_name.length < 2 || full_name.length > 120 || !/^\\+?[0-9]{8,15}$/.test(phone)) {
    redirect('/forgot-password?error=' + encodeURIComponent('راجع الاسم ورقم الهاتف.'));
  }
  const { error } = await db().from('password_reset_requests').insert({ full_name, phone });
  if (error) {
    console.error('Password reset request failed:', error.message);
    redirect('/forgot-password?error=' + encodeURIComponent('تعذر تسجيل الطلب الآن. حاول مرة أخرى لاحقًا.'));
  }
  redirect('/forgot-password?sent=1');
}

export default function ForgotPassword({ searchParams }: { searchParams: { error?: string; sent?: string } }) {
  return <div className="mx-auto max-w-md" dir="rtl"><Setup /><h1 className="mb-4 text-2xl font-extrabold">استعادة كلمة المرور</h1><Err sp={searchParams} />
    {searchParams.sent ? <div className="card text-sm leading-8"><b className="text-navy">تم استلام طلبك.</b><p>ستراجع إدارة ABASS ACADEMY بياناتك، وتتواصل معك بالطريقة المسجلة لدى الأكاديمية بعد التحقق من هويتك.</p><p className="mt-2 text-slate-600">لا ترسل كلمة مرورك الحالية لأي شخص.</p></div> :
      <form action={submitRequest} className="card space-y-3"><p className="text-sm leading-7">اكتب اسمك كما هو مسجل في الأكاديمية ورقم الهاتف المسجل بحسابك. لا نرسل رسائل بريد إلكتروني.</p>
        <Field label="اسم الطالب بالكامل"><input name="full_name" required minLength={2} maxLength={120} autoComplete="name" className="input" /></Field>
        <Field label="رقم الهاتف المسجل"><input name="phone" type="tel" required minLength={8} maxLength={16} autoComplete="tel" inputMode="tel" className="input" dir="ltr" /></Field>
        <button className="btn w-full">إرسال طلب الاستعادة</button></form>}
    <p className="mt-3 text-sm"><Link href="/login" className="font-bold underline">العودة لتسجيل الدخول</Link></p></div>;
}