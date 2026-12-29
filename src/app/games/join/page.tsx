import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/** مسار محجوز: صفحة الدخول بالكود. */
export default function JoinAlias() {
  redirect('/games');
}
