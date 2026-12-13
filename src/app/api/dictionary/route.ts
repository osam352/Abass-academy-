import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  await requireUser();
  const url = new URL(request.url);
  const term = (url.searchParams.get('term') ?? '').trim().replace(/\s+/g, ' ');
  if (!term || term.length > 60 || !/[\u0600-\u06FF]/.test(term)) {
    return NextResponse.json({ error: 'اكتب كلمة أو عبارة عربية قصيرة للبحث.' }, { status: 400 });
  }
  try {
    const endpoint = new URL('https://ar.wiktionary.org/w/api.php');
    endpoint.searchParams.set('action', 'query');
    endpoint.searchParams.set('format', 'json');
    endpoint.searchParams.set('formatversion', '2');
    endpoint.searchParams.set('prop', 'extracts');
    endpoint.searchParams.set('explaintext', '1');
    endpoint.searchParams.set('redirects', '1');
    endpoint.searchParams.set('titles', term);
    const response = await fetch(endpoint, {
      headers: { 'User-Agent': 'ABASS-ACADEMY/1.0 (Arabic learning dictionary)' },
      signal: AbortSignal.timeout(12000),
      next: { revalidate: 3600 }
    });
    if (!response.ok) return NextResponse.json({ error: 'قاموس الكلمات غير متاح مؤقتًا. حاول مرة أخرى.' }, { status: 502 });
    const data = await response.json();
    const page = data?.query?.pages?.[0];
    const extract = typeof page?.extract === 'string' ? page.extract.trim() : '';
    if (page?.missing || !extract) return NextResponse.json({ error: 'لم نعثر على معنى واضح لهذه الكلمة. جرّب كتابتها دون تشكيل.' }, { status: 404 });
    return NextResponse.json({ term: page.title || term, definition: extract.slice(0, 3500) });
  } catch {
    return NextResponse.json({ error: 'تعذر الاتصال بالقاموس الآن. حاول مرة أخرى بعد قليل.' }, { status: 502 });
  }
}