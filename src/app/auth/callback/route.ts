import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';

// Exchange Supabase's one-time PKCE code and preserve the password-recovery destination.
// لو Supabase رجّع الرابط على جذر الموقع (لأن redirect_to مش مسموح في إعداداته)، بنفرّق
// بين تأكيد حساب جديد واستعادة كلمة مرور بحالة الحساب: الطالب الجديد لسه غير مفعّل.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const requestedNext = url.searchParams.get('next');

  if (hasEnv() && code) {
    const client = db();
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) {
      if (requestedNext === '/update-password') {
        return NextResponse.redirect(new URL('/update-password', url.origin));
      }
      const { data: { user } } = await client.auth.getUser();
      const { data: profile } = user
        ? await client.from('profiles').select('is_active').eq('id', user.id).maybeSingle()
        : { data: null as any };
      if (profile?.is_active) {
        // حساب مفعّل استلم الرابط: الأغلب إنه طالب نسي كلمة المرور.
        return NextResponse.redirect(new URL('/update-password', url.origin));
      }
      // Student signups are inactive pending administrator review; do not retain a session.
      await client.auth.signOut();
      return NextResponse.redirect(new URL(
        '/login?message=' + encodeURIComponent('تم تأكيد البريد الإلكتروني. الحساب الآن بانتظار مراجعة الإدارة وتفعيله.'),
        url.origin,
      ));
    }
    console.error('Auth callback code exchange failed:', error.message);
  }
  return NextResponse.redirect(new URL('/login?error=' + encodeURIComponent('تعذر تأكيد الرابط أو انتهت صلاحيته. اطلب رابطًا جديدًا وحاول مرة أخرى.'), url.origin));
}
