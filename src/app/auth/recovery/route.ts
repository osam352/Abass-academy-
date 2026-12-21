import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';

// نقطة وصول رابط الاستعادة اللي بيتبعت في البريد:
//   /auth/recovery?token_hash=...&type=recovery
// Supabase Auth هو اللي بيتحقق من الرمز (verifyOtp)، وبعد كده بنحوّل الطالب
// لصفحة تعيين كلمة المرور بجلسة مؤقتة صالحة لتغيير كلمة المرور فقط.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');

  const fail = (message: string) =>
    NextResponse.redirect(new URL('/forgot-password?error=' + encodeURIComponent(message), url.origin));

  if (!hasEnv()) return fail('خدمة الحسابات غير متاحة حاليًا. حاول بعد قليل.');
  if (!tokenHash || type !== 'recovery') return fail('رابط الاستعادة غير صحيح. اطلب رابطًا جديدًا.');

  const client = db();
  const { error } = await client.auth.verifyOtp({ type: 'recovery', token_hash: tokenHash });
  if (error) {
    console.error('Recovery token verification failed:', error.message);
    return fail('انتهت صلاحية رابط الاستعادة أو تم استخدامه من قبل. اطلب رابطًا جديدًا.');
  }

  return NextResponse.redirect(new URL('/update-password', url.origin));
}
