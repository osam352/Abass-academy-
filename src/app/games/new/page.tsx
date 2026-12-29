import Link from 'next/link';
import { redirect } from 'next/navigation';
import { session } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';

export const dynamic = 'force-dynamic';

/** صفحة إنشاء لعبة: المعلم بيفتحها من هنا، والزائر بيعرف إنها للمعلمين. */
export default async function NewGamePage() {
  const { profile } = await session();
  if (isStaffProfile(profile)) redirect('/admin/games');

  return (
    <div className="mx-auto max-w-md">
      <div className="card space-y-3 text-center">
        <p className="text-3xl">🎮</p>
        <h1 className="text-xl font-extrabold">صانع الألعاب للمعلمين</h1>
        <p className="text-sm leading-7 text-navy/70">
          إنشاء الألعاب متاح من حساب المعلم أو الإدارة. لو انت طالب، ادخل بكود اللعبة اللي على السبورة.
        </p>
        <Link href="/games" className="btn-gold w-full">عندي كود — ادخل اللعبة</Link>
        <Link href="/login" className="btn-ghost w-full">دخول المعلم</Link>
      </div>
    </div>
  );
}
