import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Refreshes the Supabase session cookie. Without valid env vars the app still runs (public pages show a setup notice).
export async function middleware(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // روابط Supabase (تأكيد البريد/استعادة كلمة المرور) ممكن ترجع على جذر الموقع بكود لمرة واحدة.
  // نودّيه على /auth/callback بدل ما يضيع الكود في صفحة عادية.
  const code = req.nextUrl.searchParams.get('code');
  const path = req.nextUrl.pathname;
  // صفحات المعركة والألعاب بتستخدم ?code= لكود الغرفة، فمش رابط تأكيد بريد.
  const isGamePath = path === '/battle' || path.startsWith('/battle/') || path === '/games' || path.startsWith('/games/');
  if (code && !isGamePath && !path.startsWith('/auth/') && !path.startsWith('/api/')) {
    const target = new URL('/auth/callback', req.url);
    target.searchParams.set('code', code);
    const next = req.nextUrl.searchParams.get('next');
    if (next === '/update-password') target.searchParams.set('next', next);
    return NextResponse.redirect(target);
  }
  let res = NextResponse.next({ request: req });
  if (!url || !key) return res;
  try { const u = new URL(url); if (u.protocol !== 'https:' && u.protocol !== 'http:') return res; } catch { return res; }
  try {
    const s = createServerClient(url, key, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => { list.forEach(({ name, value }) => req.cookies.set(name, value)); res = NextResponse.next({ request: req }); list.forEach(({ name, value, options }) => res.cookies.set(name, value, options)); },
      },
    });
    const { data: { user } } = await s.auth.getUser();
    const p = path;
    if (!user && (p.startsWith('/dashboard') || p.startsWith('/admin'))) return NextResponse.redirect(new URL('/login', req.url));
  } catch (e) { console.error('middleware: Supabase session check skipped:', e); }
  return res;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
