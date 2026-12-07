import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';

// Exchange Supabase's one-time PKCE code and preserve the password-recovery destination.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const requestedNext = url.searchParams.get('next');
  const safeNext = requestedNext === '/update-password' ? '/update-password' : '/dashboard';

  if (hasEnv() && code) {
    const { error } = await db().auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext, url.origin));
    console.error('Auth callback code exchange failed:', error.message);
  }
  return NextResponse.redirect(new URL('/login?error=' + encodeURIComponent('تعذر تأكيد الرابط أو انتهت صلاحيته. اطلب رابطًا جديدًا وحاول مرة أخرى.'), url.origin));
}