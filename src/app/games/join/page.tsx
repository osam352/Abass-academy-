import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/** مسار محجوز: صفحة الدخول بالكود. */
export default function JoinAlias({ searchParams }: { searchParams?: { code?: string } }) {
  const code = String(searchParams?.code ?? '').trim();
  redirect(code ? `/games?code=${encodeURIComponent(code)}` : '/games');
}
