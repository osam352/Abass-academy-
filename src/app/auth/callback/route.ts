import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';

// Email-confirmation / PKCE return point. Exchanges the one-time code for a session cookie, then opens the dashboard.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  if (hasEnv() && code) {
    const { error } = await db().auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL('/dashboard', url.origin));
  }
  return NextResponse.redirect(new URL('/login?error=' + encodeURIComponent('تم تأكيد البريد. سجّل الدخول الآن.'), url.origin));
}
